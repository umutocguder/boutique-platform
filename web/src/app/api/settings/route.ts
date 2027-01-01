/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { NextRequest, NextResponse } from "next/server";
import {
  COMMON_BOUTIQUE_COLORS,
  COMMON_BOUTIQUE_SIZES,
  isReservedCategoryName,
  MAX_CATEGORY_NAME_LENGTH,
  MAX_COMMON_PRESETS,
  MAX_PRESET_SIZES,
  MAX_PRODUCT_CATEGORIES,
  MAX_SHOWCASE_PRODUCTS,
  MAX_SIZE_PRESETS,
  normalizeFeaturedProductIds,
  normalizePresetTokens,
  sanitizeCategoryName,
  sanitizePresetToken,
  toPublicBoutiqueSettings,
} from "@/lib/store-service";
import type { BoutiqueSettings, SizePresetConfig } from "@/lib/store-service";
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
      return NextResponse.json(
        {
          settings: toPublicBoutiqueSettings(settings),
          customized,
        },
        { headers: { "Cache-Control": "no-store, must-revalidate" } }
      );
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
    if (s.sizePresets !== undefined) {
      if (!Array.isArray(s.sizePresets) || s.sizePresets.length === 0) {
        return NextResponse.json({ error: "En az 1 beden ön tanım paketi bulunmalıdır." }, { status: 400 });
      }
      if (s.sizePresets.length > MAX_SIZE_PRESETS) {
        return NextResponse.json(
          { error: `En fazla ${MAX_SIZE_PRESETS} beden ön tanım paketi tanımlanabilir.` },
          { status: 400 }
        );
      }
      const seenLabels = new Set<string>();
      const cleanedPresets: SizePresetConfig[] = [];
      for (const preset of s.sizePresets) {
        if (!preset || typeof preset !== "object") {
          return NextResponse.json({ error: "Geçersiz beden ön tanım paketi." }, { status: 400 });
        }
        const label = sanitizePresetToken(preset.label, 50);
        if (!label) {
          return NextResponse.json({ error: "Ön tanım paketi adı boş olamaz." }, { status: 400 });
        }
        const key = label.toLocaleLowerCase("tr-TR");
        if (seenLabels.has(key)) {
          return NextResponse.json(
            { error: `"${label}" beden ön tanımı birden fazla kez eklenemez.` },
            { status: 400 }
          );
        }
        const sizes = normalizePresetTokens(preset.sizes, [], MAX_PRESET_SIZES, 24);
        if (sizes.length === 0) {
          return NextResponse.json(
            { error: `"${label}" paketi için en az 1 beden girin.` },
            { status: 400 }
          );
        }
        seenLabels.add(key);
        cleanedPresets.push({ label, sizes });
      }
      body.settings.sizePresets = cleanedPresets;
    }
    if (s.commonSizes !== undefined) {
      if (!Array.isArray(s.commonSizes) || s.commonSizes.length === 0) {
        return NextResponse.json({ error: "En az 1 hızlı beden seçeneği bulunmalıdır." }, { status: 400 });
      }
      if (s.commonSizes.length > MAX_COMMON_PRESETS) {
        return NextResponse.json(
          { error: `En fazla ${MAX_COMMON_PRESETS} hızlı beden seçeneği tanımlanabilir.` },
          { status: 400 }
        );
      }
      body.settings.commonSizes = normalizePresetTokens(s.commonSizes, COMMON_BOUTIQUE_SIZES, MAX_COMMON_PRESETS, 24);
    }
    if (s.commonColors !== undefined) {
      if (!Array.isArray(s.commonColors) || s.commonColors.length === 0) {
        return NextResponse.json({ error: "En az 1 hızlı renk seçeneği bulunmalıdır." }, { status: 400 });
      }
      if (s.commonColors.length > MAX_COMMON_PRESETS) {
        return NextResponse.json(
          { error: `En fazla ${MAX_COMMON_PRESETS} hızlı renk seçeneği tanımlanabilir.` },
          { status: 400 }
        );
      }
      body.settings.commonColors = normalizePresetTokens(s.commonColors, COMMON_BOUTIQUE_COLORS, MAX_COMMON_PRESETS, 30);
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
    if (s.featuredProductIds !== undefined) {
      if (!Array.isArray(s.featuredProductIds)) {
        return NextResponse.json({ error: "Vitrin ürün listesi geçersiz." }, { status: 400 });
      }
      if (s.featuredProductIds.length > MAX_SHOWCASE_PRODUCTS) {
        return NextResponse.json(
          { error: `Vitrinde en fazla ${MAX_SHOWCASE_PRODUCTS} ürün seçilebilir.` },
          { status: 400 }
        );
      }
      if (!s.featuredProductIds.every((id) => typeof id === "string" && id.trim().length > 0 && id.trim().length <= 100)) {
        return NextResponse.json({ error: "Vitrin ürün kimlikleri geçersiz." }, { status: 400 });
      }
      body.settings.featuredProductIds = normalizeFeaturedProductIds(s.featuredProductIds);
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
