/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import { BoutiqueSettings, DEFAULT_BOUTIQUE_SETTINGS } from "@/lib/store-service";
import { isAdminRequest } from "@/lib/crypto-auth";
import {
  firestoreDeleteDoc,
  firestoreGetDoc,
  firestoreSetDoc,
  isFirestoreConfigured,
} from "@/lib/firestore-rest";
import fs from "fs";
import path from "path";
import os from "os";

const SETTINGS_COLLECTION = "misbetyy_settings";
const SETTINGS_DOC_ID = "main";

let inMemorySettings: BoutiqueSettings | null = null;
let hasCustomizedSettings = false;

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "settings.json");
const TMP_DATA_FILE = path.join(os.tmpdir(), "misbetyy_settings.json");

interface StoredSettingsDoc {
  settings: BoutiqueSettings;
  customized: boolean;
  updatedAt: string;
}

function readStoredSettingsFromFile(): { settings: BoutiqueSettings; customized: boolean } | null {
  for (const filePath of [DATA_FILE, TMP_DATA_FILE]) {
    try {
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, "utf-8");
        const parsed = JSON.parse(content);
        if (parsed && typeof parsed.settings === "object" && parsed.settings !== null) {
          return { settings: parsed.settings, customized: parsed.customized ?? true };
        }
      }
    } catch {}
  }
  return null;
}

function writeStoredSettingsToFile(settings: BoutiqueSettings, customized: boolean): void {
  const payload = JSON.stringify({ settings, customized, updatedAt: new Date().toISOString() }, null, 2);

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, payload, "utf-8");
  } catch {}

  try {
    fs.writeFileSync(TMP_DATA_FILE, payload, "utf-8");
  } catch {}
}

async function resolveSettings(): Promise<{ settings: BoutiqueSettings; customized: boolean }> {
  if (isFirestoreConfigured()) {
    try {
      const cloudDoc = await firestoreGetDoc<StoredSettingsDoc>(SETTINGS_COLLECTION, SETTINGS_DOC_ID);
      if (cloudDoc && cloudDoc.settings) {
        inMemorySettings = cloudDoc.settings;
        hasCustomizedSettings = cloudDoc.customized ?? true;
        return { settings: inMemorySettings, customized: hasCustomizedSettings };
      }
    } catch {}
  }

  if (inMemorySettings === null) {
    const fileData = readStoredSettingsFromFile();
    if (fileData) {
      inMemorySettings = fileData.settings;
      hasCustomizedSettings = fileData.customized;
    } else {
      inMemorySettings = DEFAULT_BOUTIQUE_SETTINGS;
      hasCustomizedSettings = false;
    }
  }

  return { settings: inMemorySettings, customized: hasCustomizedSettings };
}

export async function GET() {
  const { settings, customized } = await resolveSettings();

  return NextResponse.json({
    settings,
    customized,
  });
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

    const settings = body.settings as BoutiqueSettings;
    inMemorySettings = settings;
    hasCustomizedSettings = true;
    writeStoredSettingsToFile(settings, true);

    if (isFirestoreConfigured()) {
      try {
        const record: StoredSettingsDoc = {
          settings,
          customized: true,
          updatedAt: new Date().toISOString(),
        };
        await firestoreSetDoc(SETTINGS_COLLECTION, SETTINGS_DOC_ID, record, {
          customized: true,
          updatedAt: record.updatedAt,
        });
      } catch {}
    }

    return NextResponse.json({
      success: true,
      message: "Mağaza ayarları sunucuda başarıyla kaydedildi",
      settings: inMemorySettings,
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
      inMemorySettings = DEFAULT_BOUTIQUE_SETTINGS;
      hasCustomizedSettings = false;
      try {
        if (fs.existsSync(DATA_FILE)) {
          fs.unlinkSync(DATA_FILE);
        }
      } catch {}
      try {
        if (fs.existsSync(TMP_DATA_FILE)) {
          fs.unlinkSync(TMP_DATA_FILE);
        }
      } catch {}
      if (isFirestoreConfigured()) {
        try {
          await firestoreDeleteDoc(SETTINGS_COLLECTION, SETTINGS_DOC_ID);
        } catch {}
      }
      return NextResponse.json({
        success: true,
        message: "Mağaza ayarları varsayılana sıfırlandı",
        settings: inMemorySettings,
      });
    }

    return NextResponse.json({ error: "Geçersiz işlem parametresi" }, { status: 400 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Sunucu hatası";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
