/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

"use client";

import React from "react";
import { X, ShieldCheck, FileText } from "lucide-react";

export type LegalModalType = "distance_selling" | "pre_information" | "returns" | "privacy" | null;

interface LegalModalProps {
  type: LegalModalType;
  onClose: () => void;
  orderSummary?: {
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string;
    shippingAddress?: string;
    totalAmount?: number;
    shippingFee?: number;
    itemsCount?: number;
  };
}

export default function LegalModal({ type, onClose, orderSummary }: LegalModalProps) {
  if (!type) return null;
  const shippingLabel =
    typeof orderSummary?.shippingFee === "number"
      ? orderSummary.shippingFee === 0
        ? "Ücretsiz"
        : `${orderSummary.shippingFee} TL`
      : "Sepette belirtilen kargo ücreti";

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-5 border-b border-stone-200/80 flex items-center justify-between bg-stone-50/80">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-pink-100 text-[#d82b7d] flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-stone-900 text-sm sm:text-base">
                {type === "distance_selling" && "Mesafeli Satış Sözleşmesi"}
                {type === "pre_information" && "Ön Bilgilendirme Formu"}
                {type === "returns" && "İptal ve İade Koşulları"}
                {type === "privacy" && "Gizlilik ve Güvenlik Politikası"}
              </h3>
              <p className="text-[11px] text-stone-500">Miss Betyy Butik • 6502 Sayılı Tüketici Kanunu &amp; PayTR Uyumlu</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Kapat"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-4 text-xs sm:text-sm text-stone-700 leading-relaxed font-sans">
          {type === "distance_selling" && (
            <>
              <div className="bg-pink-50 p-3 rounded-xl border border-pink-100 text-xs">
                <strong>SATICI:</strong> Fatih Özkulu (Miss Betyy Butik) • Selçuk VD / VKN: 7010302920 • Musalla Bağları Mah. Hayrakoşan Sk. No: 31/1 Selçuklu / KONYA (Mağaza: Sarıyakup Mah. Karaman Cad. No: 42 Karatay / KONYA) • Tel: 0532 053 20 85 • E-posta: missbetyy42@gmail.com
                {orderSummary && (orderSummary.customerName || typeof orderSummary.totalAmount === "number") && (
                  <div className="mt-1.5 pt-1.5 border-t border-pink-200 space-y-0.5">
                    <div>
                      <strong>ALICI:</strong> {orderSummary.customerName || "-"}
                      {orderSummary.customerPhone ? ` • Tel: ${orderSummary.customerPhone}` : ""}
                      {orderSummary.customerEmail ? ` • E-posta: ${orderSummary.customerEmail}` : ""}
                    </div>
                    {orderSummary.shippingAddress && (
                      <div><strong>Teslimat Adresi:</strong> {orderSummary.shippingAddress}</div>
                    )}
                    <div>
                      {typeof orderSummary.itemsCount === "number" ? `Ürün Kalemi: ${orderSummary.itemsCount} • ` : ""}
                      <strong>Kargo:</strong> {shippingLabel}
                      {typeof orderSummary.totalAmount === "number" ? ` • Toplam Sipariş Tutarı: ${orderSummary.totalAmount} TL` : ""}
                    </div>
                  </div>
                )}
              </div>

              <h4 className="font-bold text-stone-900 pt-1">MADDE 1 – TARAFLAR VE KONU</h4>
              <p>
                İşbu sözleşmenin konusu, ALICI&apos;nın SATICI&apos;ya ait https://missbetyy.com internet sitesinden siparişini yaptığı ürünlerin satışı,
                teslimi ve 6502 sayılı Tüketicinin Korunması Hakkında Kanun uyarınca tarafların hak ve borçlarının belirlenmesidir.
              </p>

              <h4 className="font-bold text-stone-900 pt-1">MADDE 2 – ÖDEME VE GÜVENLİK</h4>
              <p>
                Ödemeler, TCMB lisanslı <strong>PayTR Sanal POS</strong> (PayTR Ödeme ve Elektronik Para Kuruluşu A.Ş.) 256-bit SSL şifrelemeli 3D Secure onay ekranı üzerinden gerçekleştirilir.
                Alıcının kart bilgileri satıcı sunucularında asla tutulmaz.
              </p>

              <h4 className="font-bold text-stone-900 pt-1">MADDE 3 – CAYMA HAKKI (14 GÜN)</h4>
              <p>
                Alıcı, mal tesliminden itibaren <strong>14 gün içinde</strong> hiçbir gerekçe göstermeksizin cayma hakkını kullanabilir.
                Cayma bildirimi satıcıya ulaştıktan sonra 14 gün içinde ürün bedeli PayTR üzerinden karta aynen iade edilir.
              </p>

              <h4 className="font-bold text-stone-900 pt-1">MADDE 4 – UYUŞMAZLIKLARIN ÇÖZÜMÜ</h4>
              <p>
                Uyuşmazlıklarda Ticaret Bakanlığı parasal sınırları dahilinde Tüketici Hakem Heyetleri ve Tüketici Mahkemeleri yetkilidir.
              </p>
            </>
          )}

          {type === "pre_information" && (
            <>
              <h4 className="font-bold text-stone-900">1. SATICI BİLGİLERİ</h4>
              <p>
                Fatih Özkulu (Miss Betyy Butik), Selçuk Vergi Dairesi / VKN: 7010302920. Resmi Adres: Musalla Bağları Mah. Hayrakoşan Sk. No: 31/1 Selçuklu / KONYA (Mağaza: Sarıyakup Mah. Karaman Cad. No: 42 Karatay / KONYA). Tel: 0532 053 20 85, E-posta: missbetyy42@gmail.com.
              </p>

              <h4 className="font-bold text-stone-900 pt-1">2. ÜRÜN VE TESLİMAT BİLGİSİ</h4>
              <p>
                Sipariş edilen ürünlerin KDV dahil satış fiyatı sepette onaylanan tutardır ({typeof orderSummary?.totalAmount === "number" ? `Toplam: ${orderSummary.totalAmount} TL, ` : ""}Kargo: {shippingLabel}).
                Siparişler 1-3 iş günü içerisinde anlaşmalı kargoya verilir.
              </p>

              <h4 className="font-bold text-stone-900 pt-1">3. CAYMA HAKKI VE İADE USULÜ</h4>
              <p>
                Tüketici, teslimattan itibaren 14 gün içinde ambalajı ve etiketleri zarar görmemiş ürünleri iade edebilir.
                İade edilen ürün satıcıya ulaştığında ücret PayTR aracılığıyla kartınıza aktarılır.
              </p>
            </>
          )}

          {type === "returns" && (
            <>
              <p>
                Siparişinizi kargoya verilmeden önce 0532 053 20 85 destek hattımızdan aynı gün ücretsiz iptal edebilirsiniz.
                Teslimat sonrası 14 gün içerisinde etiketli, yıpranmamış ürünler anlaşmalı kargo kodu ile iade edilebilir.
                Geri ödemeniz PayTR Sanal POS üzerinden bankanızın kurallarına göre 1-3 iş gününde kartınıza yansır.
              </p>
            </>
          )}

          {type === "privacy" && (
            <>
              <p>
                Sitemiz 256-bit SSL güvenlik sertifikası ile korunmaktadır; kart bilgileri sitemizde saklanmaz, PCI-DSS sertifikalı PayTR altyapısında işlenir.
                Kişisel verileriniz KVKK&apos;ya uygun olarak korunur, kart bilgileriniz ise yalnızca lisanslı PayTR 3D Secure
                iFrame ekranında işlenerek bankanıza iletilir.
              </p>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-stone-200/80 bg-stone-50 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-stone-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>256-Bit SSL • TCMB Lisanslı PayTR Güvencesi</span>
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-[#d82b7d] hover:bg-[#c2256b] text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
          >
            Okudum, Anladım
          </button>
        </div>
      </div>
    </div>
  );
}
