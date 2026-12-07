/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-request";
import {
  MAX_MEDIA_BYTES,
  MAX_MEDIA_REQUEST_BYTES,
  normalizeMediaFolder,
  parseDataUrlImage,
  resolveAllowedImageMime,
  storeMediaObject,
} from "@/lib/media-store";

const SIZE_MESSAGE = "Görsel boyutu 0 ile 5 MB arasında olmalıdır.";

export async function POST(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Oversized bodies are refused from the declared length, before the body is read into memory.
  if (Number(request.headers.get("content-length") || 0) > MAX_MEDIA_REQUEST_BYTES) {
    return NextResponse.json({ success: false, error: SIZE_MESSAGE }, { status: 413 });
  }

  try {
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const folder = normalizeMediaFolder(formData.get("folder"));

      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Görsel dosyası gereklidir." }, { status: 400 });
      }
      if (file.size > MAX_MEDIA_BYTES) {
        return NextResponse.json({ success: false, error: SIZE_MESSAGE }, { status: 400 });
      }

      const { contentType: mime, extension } = resolveAllowedImageMime(file.type);
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (bytes.byteLength === 0 || bytes.byteLength > MAX_MEDIA_BYTES) {
        return NextResponse.json({ success: false, error: SIZE_MESSAGE }, { status: 400 });
      }
      const stored = await storeMediaObject({ folder, bytes, contentType: mime, extension });

      return NextResponse.json({ success: true, ...stored });
    }

    const rawText = await request.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_MEDIA_REQUEST_BYTES) {
      return NextResponse.json({ success: false, error: SIZE_MESSAGE }, { status: 413 });
    }
    const body = JSON.parse(rawText);
    const folder = normalizeMediaFolder(body?.folder);
    const parsed = parseDataUrlImage(String(body?.dataUrl || ""));
    const stored = await storeMediaObject({
      folder,
      bytes: parsed.bytes,
      contentType: parsed.contentType,
      extension: parsed.extension,
    });

    return NextResponse.json({ success: true, ...stored });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Görsel yüklenemedi.";
    const clientMessages: Record<string, string> = {
      INVALID_IMAGE_DATA_URL: "Geçersiz görsel verisi.",
      UNSUPPORTED_IMAGE_TYPE: "Desteklenmeyen dosya türü. Yalnızca JPEG, PNG, WebP veya GIF yüklenebilir.",
      IMAGE_SIZE_OUT_OF_RANGE: SIZE_MESSAGE,
    };

    if (clientMessages[message]) {
      return NextResponse.json({ success: false, error: clientMessages[message] }, { status: 400 });
    }
    // Storage and configuration errors are logged here and not shown to the caller.
    console.error("[upload] image upload failed", err);
    return NextResponse.json({ success: false, error: "Görsel yüklenemedi." }, { status: 500 });
  }
}
