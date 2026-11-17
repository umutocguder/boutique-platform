/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { isValidMediaKey, readMediaObject } from "@/lib/media-store";

export async function GET(request: NextRequest) {
  try {
    const key = new URL(request.url).searchParams.get("key") || "";
    if (!isValidMediaKey(key)) {
      return NextResponse.json({ error: "Invalid media key" }, { status: 400 });
    }

    const obj = await readMediaObject(key);
    if (!obj) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const bodyBuffer = obj.bytes.buffer.slice(
      obj.bytes.byteOffset,
      obj.bytes.byteOffset + obj.bytes.byteLength
    ) as ArrayBuffer;

    const headers: Record<string, string> = {
      "Content-Type": obj.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    };
    if (obj.etag) {
      headers.ETag = obj.etag;
    }

    return new Response(bodyBuffer, { status: 200, headers });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Media read failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
