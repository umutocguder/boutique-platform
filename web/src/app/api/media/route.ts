/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { isValidMediaKey, readMediaObject, sniffImageMime } from "@/lib/media-store";

export async function GET(request: NextRequest) {
  try {
    const key = new URL(request.url).searchParams.get("key") || "";
    if (!isValidMediaKey(key)) {
      return NextResponse.json({ error: "Invalid media key" }, { status: 400 });
    }

    const obj = await readMediaObject(key);
    // Served only as the image type its bytes really are. Anything else (HTML, SVG, scripts) is not served.
    const imageType = obj ? sniffImageMime(obj.bytes) : null;
    if (!obj || !imageType) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const bodyBuffer = obj.bytes.buffer.slice(
      obj.bytes.byteOffset,
      obj.bytes.byteOffset + obj.bytes.byteLength
    ) as ArrayBuffer;

    const headers: Record<string, string> = {
      "Content-Type": imageType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Disposition": "inline",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    };
    if (obj.etag) {
      headers.ETag = obj.etag;
    }

    return new Response(bodyBuffer, { status: 200, headers });
  } catch (err: unknown) {
    console.error("[media] read failed", err);
    return NextResponse.json({ error: "Görsel okunamadı." }, { status: 500 });
  }
}
