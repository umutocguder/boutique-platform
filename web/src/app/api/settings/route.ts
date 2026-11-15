/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import type { BoutiqueSettings } from "@/lib/store-service";
import { isAdminRequest } from "@/lib/admin-request";
import {
  loadSettingsWithMeta,
  resetBoutiqueSettings,
  saveBoutiqueSettings,
} from "@/lib/order-store";

export async function GET() {
  try {
    const { settings, customized } = await loadSettingsWithMeta();
    return NextResponse.json({
      settings,
      customized,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Ayarlar okunamadı";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    if (!body || typeof body.settings !== "object" || body.settings === null) {
      return NextResponse.json({ error: "Geçersiz mağaza ayarları verisi" }, { status: 400 });
    }

    const saved = await saveBoutiqueSettings(body.settings as BoutiqueSettings, true);
    return NextResponse.json({
      success: true,
      message: "Mağaza ayarları sunucuda başarıyla kaydedildi",
      settings: saved,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Sunucu hatası";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const reset = searchParams.get("reset");

    if (reset === "true") {
      const settings = await resetBoutiqueSettings();
      return NextResponse.json({
        success: true,
        message: "Mağaza ayarları varsayılana sıfırlandı",
        settings,
      });
    }

    return NextResponse.json({ error: "Geçersiz işlem parametresi" }, { status: 400 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Sunucu hatası";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
