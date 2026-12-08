/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import {
  isReservedCategoryName,
  MAX_CATEGORY_NAME_LENGTH,
  MAX_PRODUCT_CATEGORIES,
  sanitizeCategoryName,
  toPublicBoutiqueSettings,
} from "@/lib/store-service";
import type { BoutiqueSettings } from "@/lib/store-service";
import { isAdminRequest } from "@/lib/admin-request";
import { findInvalidCouponSettings } from "@/lib/payment-service";
import { isSafeExternalUrl, isSafeImageUrl } from "@/lib/security";
import {
  loadSettingsWithMeta,
  resetBoutiqueSettings,
  saveBoutiqueSettings,
} from "@/lib/order-store";

export async function GET(request: NextRequest) {
  try {
    const { settings, customized } = await loadSettingsWithMeta();
    // Coupon codes and the return agreement are admin data. Storefront visitors get the rest of the settings.
    if (!(await isAdminRequest(request))) {
      return NextResponse.json({
        settings: toPublicBoutiqueSettings(settings),
        customized,
      });
    }
    return NextResponse.json(
      { settings, customized },
      { headers: { "Cache-Control": "no-store, private" } }
    );
  } catch (err: unknown) {
    console.error("[settings] read failed", err);
    return NextResponse.json({ error: "Ayarlar okunamadı" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const rawText = await req.text();
    if (Buffer.byteLength(rawText, "utf8") > 256 * 1024) {
      return NextResponse.json({ error: "Ayar verisi izin verilen boyutu aşıyor." }, { status: 413 });
    }
    const body = JSON.parse(rawText);
    if (!body || typeof body.settings !== "object" || body.settings === null) {
      return NextResponse.json({ error: "Geçersiz mağaza ayarları verisi" }, { status: 400 });
    }

    if (Array.isArray(body.settings.coupons) && body.settings.coupons.length > 50) {
      return NextResponse.json({ error: "En fazla 50 kupon tanımlanabilir." }, { status: 400 });
    }
    const couponError = findInvalidCouponSettings(body.settings.coupons);
    if (couponError) {
      return NextResponse.json({ error: couponError }, { status: 400 });
    }

    const s = body.settings as Partial<BoutiqueSettings>;
    if (s.categories !== undefined) {
      if (!Array.isArray(s.categories) || s.categories.length === 0) {
        return NextResponse.json(
          { error: "En az 1 ürün kategorisi tanımlanmalıdır." },
          { status: 400 }
        );
      }
      if (s.categories.length > MAX_PRODUCT_CATEGORIES) {
        return NextResponse.json(
          { error: `En fazla ${MAX_PRODUCT_CATEGORIES} ürün kategorisi tanımlanabilir.` },
          { status: 400 }
        );
      }
      const seen = new Set<string>();
      const cleanedCategories: string[] = [];
      for (const rawCat of s.categories) {
        if (typeof rawCat !== "string") {
          return NextResponse.json({ error: "Kategori adları metin olmalıdır." }, { status: 400 });
        }
        const trimmed = rawCat.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
        if (!trimmed) {
          return NextResponse.json({ error: "Kategori adı boş bırakılamaz." }, { status: 400 });
        }
        if (trimmed.length > MAX_CATEGORY_NAME_LENGTH) {
          return NextResponse.json(
            { error: `Kategori adı en fazla ${MAX_CATEGORY_NAME_LENGTH} karakter olabilir.` },
            { status: 400 }
          );
        }
        const clean = sanitizeCategoryName(trimmed);
        if (isReservedCategoryName(clean)) {
          return NextResponse.json(
            { error: `"${clean}" sistem filtresi için ayrılmıştır, başka bir kategori adı girin.` },
            { status: 400 }
          );
        }
        const key = clean.toLocaleLowerCase("tr-TR");
        if (seen.has(key)) {
          return NextResponse.json(
            { error: `"${clean}" kategorisi birden fazla kez eklenemez.` },
            { status: 400 }
          );
        }
        seen.add(key);
        cleanedCategories.push(clean);
      }
      body.settings.categories = cleanedCategories;
    }
    if (s.returnAgreement?.policyDays !== undefined) {
      const days = Number(s.returnAgreement.policyDays);
      if (!Number.isInteger(days) || days < 1 || days > 365) {
        return NextResponse.json({ error: "İade süresi 1 ile 365 gün arasında olmalıdır." }, { status: 400 });
      }
    }
    if (s.freeShippingThreshold !== undefined) {
      if (
        typeof s.freeShippingThreshold !== "number" ||
        !Number.isFinite(s.freeShippingThreshold) ||
        s.freeShippingThreshold < 0 ||
        s.freeShippingThreshold > 1_000_000
      ) {
        return NextResponse.json(
          { error: "Ücretsiz kargo alt limiti 0 ile 1.000.000 TL arasında geçerli bir sayı olmalıdır." },
          { status: 400 }
        );
      }
    }
    if (s.shippingFee !== undefined) {
      if (
        typeof s.shippingFee !== "number" ||
        !Number.isFinite(s.shippingFee) ||
        s.shippingFee < 0 ||
        s.shippingFee > 100_000
      ) {
        return NextResponse.json(
          { error: "Standart kargo ücreti 0 ile 100.000 TL arasında geçerli bir sayı olmalıdır." },
          { status: 400 }
        );
      }
    }
    if (s.heroBanner?.imageUrl && !isSafeImageUrl(s.heroBanner.imageUrl)) {
      return NextResponse.json({ error: "Ana banner görsel adresi geçersiz." }, { status: 400 });
    }
    if (Array.isArray(s.showcases)) {
      for (const sc of s.showcases) {
        if (sc?.imageUrl && !isSafeImageUrl(sc.imageUrl)) {
          return NextResponse.json({ error: "Vitrin kartı görsel adresi geçersiz." }, { status: 400 });
        }
      }
    }
    if (s.googleMapsUrl && !isSafeExternalUrl(s.googleMapsUrl)) {
      return NextResponse.json({ error: "Google Haritalar bağlantısı geçersiz (yalnızca http/https)." }, { status: 400 });
    }
    if (s.announcement?.linkUrl && !isSafeExternalUrl(s.announcement.linkUrl)) {
      return NextResponse.json({ error: "Duyuru bağlantısı geçersiz (yalnızca http/https veya /yol)." }, { status: 400 });
    }
    if (s.heroBanner?.shopierLinkUrl && !isSafeExternalUrl(s.heroBanner.shopierLinkUrl)) {
      return NextResponse.json({ error: "Banner bağlantısı geçersiz." }, { status: 400 });
    }
    if (s.instagramHandle && !/^[a-zA-Z0-9._]{1,64}$/.test(String(s.instagramHandle).replace(/^@/, "").trim())) {
      return NextResponse.json({ error: "Instagram kullanıcı adı yalnızca harf, rakam, nokta ve alt çizgi içerebilir." }, { status: 400 });
    }

    const saved = await saveBoutiqueSettings(body.settings as BoutiqueSettings, true);
    return NextResponse.json({
      success: true,
      message: "Mağaza ayarları sunucuda başarıyla kaydedildi",
      settings: saved,
    });
  } catch (err: unknown) {
    console.error("[settings] save failed", err);
    return NextResponse.json({ error: "Ayarlar kaydedilemedi." }, { status: 500 });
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
    console.error("[settings] reset failed", err);
    return NextResponse.json({ error: "Ayarlar sıfırlanamadı." }, { status: 500 });
  }
}
