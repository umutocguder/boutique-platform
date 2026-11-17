/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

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

console.log("[CF Build] Step 4: Bundling Cloudflare Pages Advanced Worker (out/_worker.js)...");
const esbuildBin = fs.existsSync("/opt/homebrew/lib/node_modules/wrangler/node_modules/esbuild/bin/esbuild")
  ? "/opt/homebrew/lib/node_modules/wrangler/node_modules/esbuild/bin/esbuild"
  : "npx esbuild";

const cmd = [
  esbuildBin,
  "scripts/cf-worker/entry.ts",
  "--bundle",
  "--format=esm",
  "--platform=node",
  "--target=es2022",
  `--alias:next/server=${path.join(webDir, "scripts/cf-worker/next-server-shim.ts")}`,
  `--alias:@=${path.join(webDir, "src")}`,
  "--external:node:*",
  "--external:cloudflare:sockets",
  `--outfile=${path.join(outDir, "_worker.js")}`,
].join(" ");

execSync(cmd, { cwd: webDir, stdio: "inherit" });
console.log("[CF Build] Completed! Static pages + _worker.js ready in web/out/");
