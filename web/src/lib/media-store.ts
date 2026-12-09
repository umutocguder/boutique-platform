/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from "node:crypto";
import { getEnv, getMediaBucket, isCloudflareWorkerRuntime, isProductionEnvironment } from "./runtime-env.ts";

export const MAX_MEDIA_BYTES = 5 * 1024 * 1024; // 5 MB
// Largest request body an upload may send: a base64 data URL is a third larger than the image itself.
export const MAX_MEDIA_REQUEST_BYTES = MAX_MEDIA_BYTES * 2;

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

const VALID_KEY_PATTERN = /^(products|banners)\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/;

export function isValidMediaKey(key: string): boolean {
  return VALID_KEY_PATTERN.test(key);
}

export function normalizeMediaFolder(folder?: unknown): "products" | "banners" {
  return folder === "banners" ? "banners" : "products";
}

function startsWith(bytes: Uint8Array, signature: string, offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  for (let i = 0; i < signature.length; i++) {
    if (bytes[offset + i] !== signature.charCodeAt(i)) return false;
  }
  return true;
}

// The image type from the file's leading bytes. Declared MIME types and extensions are not trusted.
export function sniffImageMime(bytes: Uint8Array): string | null {
  if (startsWith(bytes, "\xff\xd8\xff")) return "image/jpeg";
  if (startsWith(bytes, "\x89PNG\r\n\x1a\n")) return "image/png";
  if (startsWith(bytes, "GIF87a") || startsWith(bytes, "GIF89a")) return "image/gif";
  if (startsWith(bytes, "RIFF") && startsWith(bytes, "WEBP", 8)) return "image/webp";
  return null;
}

export function parseDataUrlImage(dataUrl: string): {
  bytes: Uint8Array;
  contentType: string;
  extension: string;
} {
  const raw = String(dataUrl || "").trim();
  // Checked before the base64 is decoded, so an oversized payload is never expanded in memory.
  if (raw.length > Math.ceil(MAX_MEDIA_BYTES / 3) * 4 + 128) {
    throw new Error("IMAGE_SIZE_OUT_OF_RANGE");
  }
  const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(raw);
  if (!match) {
    throw new Error("INVALID_IMAGE_DATA_URL");
  }

  const rawMime = match[1].toLowerCase();
  const ext = ALLOWED_MIME_TO_EXT[rawMime];
  if (!ext) {
    throw new Error("UNSUPPORTED_IMAGE_TYPE");
  }

  const normalizedMime = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
  const buf = Buffer.from(match[2], "base64");
  if (buf.byteLength === 0 || buf.byteLength > MAX_MEDIA_BYTES) {
    throw new Error("IMAGE_SIZE_OUT_OF_RANGE");
  }

  return {
    bytes: new Uint8Array(buf),
    contentType: normalizedMime,
    extension: ext,
  };
}

export function resolveAllowedImageMime(mimeType: string): { contentType: string; extension: string } {
  const raw = String(mimeType || "").trim().toLowerCase();
  const ext = ALLOWED_MIME_TO_EXT[raw];
  if (!ext) {
    throw new Error("UNSUPPORTED_IMAGE_TYPE");
  }
  return {
    contentType: raw === "image/jpg" ? "image/jpeg" : raw,
    extension: ext,
  };
}

async function resolveLocalMediaTarget(key: string): Promise<string> {
  if (isCloudflareWorkerRuntime()) {
    throw new Error("R2_BINDING_MISSING");
  }
  const configuredDir = getEnv("MEDIA_STORAGE_DIR");
  const selfHostedEnabled = getEnv("SELF_HOSTED_STORAGE") === "1" || Boolean(configuredDir);
  if (isProductionEnvironment() && !selfHostedEnabled) {
    throw new Error("R2_BINDING_MISSING");
  }
  const path = await import("node:path");
  const baseDir = path.resolve(configuredDir || path.join(process.cwd(), ".data", "media"));
  const resolved = path.resolve(baseDir, key);
  if (!resolved.startsWith(`${baseDir}${path.sep}`)) {
    throw new Error("INVALID_MEDIA_KEY");
  }
  return resolved;
}

export async function storeMediaObject(params: {
  folder: "products" | "banners";
  bytes: Uint8Array;
  contentType: string;
  extension: string;
}): Promise<{ key: string; url: string; storage: "r2" | "local" }> {
  if (params.bytes.byteLength === 0 || params.bytes.byteLength > MAX_MEDIA_BYTES) {
    throw new Error("IMAGE_SIZE_OUT_OF_RANGE");
  }
  // Only bytes that really are the declared image type are stored, so the served type always matches the file.
  if (sniffImageMime(params.bytes) !== params.contentType) {
    throw new Error("UNSUPPORTED_IMAGE_TYPE");
  }

  const rand = crypto.randomBytes(8).toString("hex");
  const key = `${params.folder}/${Date.now()}-${rand}.${params.extension}`;

  const bucket = getMediaBucket();
  if (bucket) {
    await bucket.put(key, params.bytes, {
      httpMetadata: {
        contentType: params.contentType,
        cacheControl: "public, max-age=31536000, immutable",
      },
    });
    return {
      key,
      url: `/api/media?key=${encodeURIComponent(key)}`,
      storage: "r2",
    };
  }

  const targetPath = await resolveLocalMediaTarget(key);
  const fs = await import("node:fs");
  const path = await import("node:path");
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, params.bytes);

  return {
    key,
    url: `/api/media?key=${encodeURIComponent(key)}`,
    storage: "local",
  };
}

export async function readMediaObject(key: string): Promise<{
  bytes: Uint8Array;
  contentType: string;
  etag?: string;
} | null> {
  if (!isValidMediaKey(key)) {
    return null;
  }

  const ext = key.split(".").pop()?.toLowerCase() || "jpg";
  const fallbackMime = EXT_TO_MIME[ext] || "image/jpeg";

  const bucket = getMediaBucket();
  if (bucket) {
    const obj = await bucket.get(key);
    if (!obj) return null;
    const ab = await obj.arrayBuffer();
    return {
      bytes: new Uint8Array(ab),
      contentType: obj.httpMetadata?.contentType || fallbackMime,
      etag: obj.httpEtag,
    };
  }

  const targetPath = await resolveLocalMediaTarget(key);
  const fs = await import("node:fs");
  if (!fs.existsSync(targetPath)) return null;
  const buf = fs.readFileSync(targetPath);
  return {
    bytes: new Uint8Array(buf),
    contentType: fallbackMime,
  };
}
