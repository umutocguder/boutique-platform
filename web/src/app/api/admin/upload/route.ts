/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-request";
import {
  normalizeMediaFolder,
  parseDataUrlImage,
  resolveAllowedImageMime,
  storeMediaObject,
} from "@/lib/media-store";

export async function POST(request: NextRequest) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

      const { contentType: mime, extension } = resolveAllowedImageMime(file.type);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const stored = await storeMediaObject({ folder, bytes, contentType: mime, extension });

      return NextResponse.json({ success: true, ...stored });
    }

    const body = await request.json();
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
    const isClientError =
      message === "INVALID_IMAGE_DATA_URL" ||
      message === "UNSUPPORTED_IMAGE_TYPE" ||
      message === "IMAGE_SIZE_OUT_OF_RANGE";

    const friendlyMessage =
      message === "UNSUPPORTED_IMAGE_TYPE"
        ? "Desteklenmeyen dosya türü. Yalnızca JPEG, PNG, WebP veya GIF yüklenebilir."
        : message === "IMAGE_SIZE_OUT_OF_RANGE"
          ? "Görsel boyutu 0 ile 5 MB arasında olmalıdır."
          : message;

    return NextResponse.json(
      { success: false, error: friendlyMessage },
      { status: isClientError ? 400 : 500 }
    );
  }
}
