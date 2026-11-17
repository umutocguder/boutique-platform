/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from "node:crypto";
import { getMediaBucket, isCloudflareWorkerRuntime, isProductionEnvironment } from "./runtime-env.ts";

export const MAX_MEDIA_BYTES = 5 * 1024 * 1024; // 5 MB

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

export function parseDataUrlImage(dataUrl: string): {
  bytes: Uint8Array;
  contentType: string;
  extension: string;
} {
  const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(
    String(dataUrl || "").trim()
  );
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

export async function storeMediaObject(params: {
  folder: "products" | "banners";
  bytes: Uint8Array;
  contentType: string;
  extension: string;
}): Promise<{ key: string; url: string; storage: "r2" | "local" }> {
  if (params.bytes.byteLength === 0 || params.bytes.byteLength > MAX_MEDIA_BYTES) {
    throw new Error("IMAGE_SIZE_OUT_OF_RANGE");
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

  if (isCloudflareWorkerRuntime() || isProductionEnvironment()) {
    throw new Error("R2_BINDING_MISSING");
  }

  const fs = await import("node:fs");
  const path = await import("node:path");
  const targetPath = path.resolve(process.cwd(), ".data", "media", key);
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

  if (isCloudflareWorkerRuntime() || isProductionEnvironment()) {
    throw new Error("R2_BINDING_MISSING");
  }

  const fs = await import("node:fs");
  const path = await import("node:path");
  const targetPath = path.resolve(process.cwd(), ".data", "media", key);
  if (!fs.existsSync(targetPath)) return null;
  const buf = fs.readFileSync(targetPath);
  return {
    bytes: new Uint8Array(buf),
    contentType: fallbackMime,
  };
}
