/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, execSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, "..");
const apiDir = path.join(webDir, "src/app/api");
const cfWorkerDir = path.join(webDir, "src/cf-worker");
const middlewareFile = path.join(webDir, "src/middleware.ts");
const tempDir = path.join(webDir, ".cf-temp");
const tempApiDir = path.join(tempDir, "api");
const tempCfWorkerDir = path.join(tempDir, "cf-worker");
const tempMiddlewareFile = path.join(tempDir, "middleware.ts");
const outDir = path.join(webDir, "out");
const cspHashesFile = path.join(webDir, "scripts/cf-worker/csp-hashes.json");

function readTurnstileSiteKey() {
  const fromEnv =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY?.trim();
  if (fromEnv) return fromEnv;
  const envLocalPath = path.join(webDir, ".env.local");
  if (!fs.existsSync(envLocalPath)) return "";
  const content = fs.readFileSync(envLocalPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const match = /^NEXT_PUBLIC_(?:CLOUDFLARE_)?TURNSTILE_SITE_KEY\s*=\s*(.+)$/.exec(line.trim());
    if (match) {
      return match[1].replace(/^['"]|['"]$/g, "").trim();
    }
  }
  return "";
}

function collectHtmlFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectHtmlFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".html")) {
      results.push(full);
    }
  }
  return results;
}

function extractInlineScriptHashes(html) {
  const hashes = [];
  const scriptRe = /<script([^>]*)>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRe.exec(html)) !== null) {
    const attrs = match[1] || "";
    const body = match[2] || "";
    if (/\bsrc\s*=/.test(attrs)) continue;
    if (/type\s*=\s*["']application\/(ld\+json|json|speculationrules)["']/i.test(attrs)) continue;
    if (!body) continue;
    const digest = crypto.createHash("sha256").update(body, "utf8").digest("base64");
    hashes.push(`'sha256-${digest}'`);
  }
  return [...new Set(hashes)];
}

function generateCspHashesManifest() {
  const routes = {};
  const allHashes = new Set();
  for (const file of collectHtmlFiles(outDir)) {
    const rel = "/" + path.relative(outDir, file).split(path.sep).join("/");
    const html = fs.readFileSync(file, "utf8");
    const hashes = extractInlineScriptHashes(html);
    for (const h of hashes) allHashes.add(h);
    const routeKey = rel === "/index.html" ? "/" : rel.replace(/\.html$/, "");
    routes[routeKey] = hashes;
    routes[rel] = hashes;
  }
  fs.writeFileSync(
    cspHashesFile,
    JSON.stringify({ default: [...allHashes], routes }, null, 2) + "\n",
    "utf8"
  );
  console.log(`[CF Build] Generated strict CSP hashes for ${Object.keys(routes).length} route keys (${allHashes.size} unique inline script hashes).`);
}

function moveIfExists(src, dest) {
  if (fs.existsSync(src)) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.renameSync(src, dest);
  }
}

try {
  console.log("[CF Build] Step 1: Temporarily stashing server routes for Next.js static export...");
  fs.rmSync(tempDir, { recursive: true, force: true });
  fs.mkdirSync(tempDir, { recursive: true });

  moveIfExists(apiDir, tempApiDir);
  moveIfExists(cfWorkerDir, tempCfWorkerDir);
  moveIfExists(middlewareFile, tempMiddlewareFile);

  console.log("[CF Build] Step 2: Running Next.js static export into out/...");
  execSync("CF_PAGES_EXPORT=1 npx next build", {
    cwd: webDir,
    stdio: "inherit",
  });
} finally {
  console.log("[CF Build] Step 3: Restoring server routes and middleware...");
  moveIfExists(tempApiDir, apiDir);
  moveIfExists(tempCfWorkerDir, cfWorkerDir);
  moveIfExists(tempMiddlewareFile, middlewareFile);
  fs.rmSync(tempDir, { recursive: true, force: true });
}

generateCspHashesManifest();

console.log("[CF Build] Step 4: Bundling Cloudflare Pages Advanced Worker (out/_worker.js)...");
// Pinned devDependency, so local and CI builds bundle with the same esbuild.
const esbuildBin = path.join(webDir, "node_modules/.bin/esbuild");
const turnstileSiteKey = readTurnstileSiteKey();

const esbuildArgs = [
  "scripts/cf-worker/entry.ts",
  "--bundle",
  "--format=esm",
  "--platform=node",
  "--target=es2022",
  `--define:process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY=${JSON.stringify(turnstileSiteKey)}`,
  `--alias:next/server=${path.join(webDir, "scripts/cf-worker/next-server-shim.ts")}`,
  `--alias:@=${path.join(webDir, "src")}`,
  "--external:node:*",
  "--external:cloudflare:sockets",
  `--outfile=${path.join(outDir, "_worker.js")}`,
];

execFileSync(esbuildBin, esbuildArgs, { cwd: webDir, stdio: "inherit" });
console.log("[CF Build] Completed! Static pages + _worker.js ready in web/out/");
