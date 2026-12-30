/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { Order } from "../../types/index.ts";
import type { MailMessage } from "./types.ts";
import { DISTANCE_SALES_CONSENT_VERSION } from "../distance-sales-consent.ts";

const BRAND = "Miss Betyy Butik";
const SITE_ORIGIN = "https://missbetyy.com";

function escapeHtml(value: string): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function resolvePublicAssetUrl(url?: string): string {
  if (!url || !url.trim()) return "";
  const trimmed = url.trim();
  if (/^(javascript:|data:|vbscript:)/i.test(trimmed)) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("//")) return "";
  return `${SITE_ORIGIN}${trimmed.startsWith("/") ? trimmed : `/${trimmed}`}`;
}

function formatTry(amount: number): string {
  return `${Number(amount || 0).toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} TL`;
}

function renderOrderItemsTable(order: Order): string {
  const rows = (order.items || [])
    .map((item) => {
      const imgUrl = resolvePublicAssetUrl(item.imageUrl);
      const imgCell = imgUrl
        ? `<td style="padding:10px 12px 10px 0;width:58px;vertical-align:top"><img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(item.productTitle)}" width="52" height="68" style="display:block;width:52px;height:68px;object-fit:cover;border-radius:8px;border:1px solid #e7e5e4"/></td>`
        : "";
      const meta = [item.size ? `Beden: ${item.size}` : "", item.color ? `Renk: ${item.color}` : "", `Adet: ${item.quantity}`]
        .filter(Boolean)
        .join(" · ");
      const lineTotal = Number(item.subtotal) || (Number(item.unitPrice) || 0) * (Number(item.quantity) || 1);
      return `<tr>${imgCell}<td style="padding:10px 8px 10px 0;vertical-align:top;border-bottom:1px solid #f5f5f4"><div style="font-size:13px;font-weight:bold;color:#1c1917">${escapeHtml(item.productTitle)}</div><div style="font-size:12px;color:#78716c;margin-top:3px">${escapeHtml(meta)}</div></td><td style="padding:10px 0;vertical-align:top;text-align:right;font-size:13px;font-weight:bold;color:#1c1917;white-space:nowrap;border-bottom:1px solid #f5f5f4">${escapeHtml(formatTry(lineTotal))}</td></tr>`;
    })
    .join("");
  return `<table role="presentation" style="width:100%;border-collapse:collapse;margin:12px 0">${rows}</table>`;
}

function layout(title: string, bodyHtml: string): string {
  return `<!doctype html><html lang="tr"><body style="margin:0;padding:24px;background:#faf7f8;font-family:Arial,Helvetica,sans-serif;color:#1c1917">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:16px;overflow:hidden">
<div style="background:#701238;color:#ffffff;padding:20px 24px;font-size:18px;font-weight:bold">${BRAND}</div>
<div style="padding:24px"><h1 style="font-size:18px;margin:0 0 12px">${escapeHtml(title)}</h1>${bodyHtml}</div>
<div style="background:#fafaf9;padding:14px 24px;font-size:11px;color:#78716c;border-top:1px solid #f5f5f4">${BRAND} · Konya · <a href="${SITE_ORIGIN}/siparislerim" style="color:#701238;text-decoration:none">Siparişlerim</a></div>
</div></body></html>`;
}

// The distance-sales rules require the contract and pre-information to reach the buyer on a durable medium,
// so every order confirmation carries them with the text version the buyer accepted.
const ORDER_CONTRACT_LINKS: ReadonlyArray<[string, string]> = [
  ["Mesafeli Satış Sözleşmesi", "/sozlesmeler/mesafeli-satis-sozlesmesi"],
  ["Ön Bilgilendirme Formu", "/sozlesmeler/on-bilgilendirme-formu"],
  ["İptal ve İade Koşulları", "/sozlesmeler/iade-ve-iptal-kosullari"],
];

function orderContractsText(): string {
  const lines = ORDER_CONTRACT_LINKS.map(([label, path]) => `- ${label}: ${SITE_ORIGIN}${path}`).join("\n");
  return `Sipariş sırasında onayladığınız sözleşmeler (metin sürümü ${DISTANCE_SALES_CONSENT_VERSION}):\n${lines}\n14 gün içinde cayma hakkınız bulunmaktadır.`;
}

function orderContractsHtml(): string {
  const links = ORDER_CONTRACT_LINKS.map(
    ([label, path]) => `<li><a href="${SITE_ORIGIN}${path}" style="color:#701238">${escapeHtml(label)}</a></li>`
  ).join("");
  return `<div style="font-size:12px;line-height:1.6;color:#57534e;margin-top:16px;border-top:1px solid #e7e5e4;padding-top:12px"><div style="font-weight:bold;color:#1c1917">Sipariş sırasında onayladığınız sözleşmeler (metin sürümü ${escapeHtml(DISTANCE_SALES_CONSENT_VERSION)})</div><ul style="margin:6px 0;padding-left:18px">${links}</ul><div>14 gün içinde cayma hakkınız bulunmaktadır. Bu e-postayı kayıtlarınız için saklamanızı öneririz.</div></div>`;
}

function codeBlock(code: string): string {
  return `<div style="font-size:32px;letter-spacing:8px;font-weight:bold;text-align:center;background:#f5f5f4;border-radius:12px;padding:16px;margin:16px 0">${escapeHtml(code)}</div>`;
}

export function verificationEmail(to: string, fullName: string, code: string, ttlMinutes: number): MailMessage {
  const subject = `${BRAND} e-posta doğrulama kodunuz`;
  const text = `Merhaba ${fullName},\n\nE-posta doğrulama kodunuz: ${code}\nBu kod ${ttlMinutes} dakika geçerlidir.\n\nBu işlemi siz başlatmadıysanız bu e-postayı yok sayabilirsiniz.\n\n${BRAND}`;
  const html = layout(
    "E-posta adresinizi doğrulayın",
    `<p style="font-size:14px;line-height:1.6">Merhaba ${escapeHtml(fullName)}, hesabınızı etkinleştirmek için aşağıdaki kodu girin.</p>${codeBlock(code)}<p style="font-size:12px;color:#78716c">Kod ${ttlMinutes} dakika geçerlidir. Bu işlemi siz başlatmadıysanız bu e-postayı yok sayabilirsiniz.</p>`
  );
  return { to, subject, text, html };
}

export function resetPasswordEmail(to: string, fullName: string, code: string, ttlMinutes: number): MailMessage {
  const subject = `${BRAND} şifre sıfırlama kodunuz`;
  const text = `Merhaba ${fullName},\n\nŞifre sıfırlama kodunuz: ${code}\nBu kod ${ttlMinutes} dakika geçerlidir.\n\nBu talebi siz yapmadıysanız şifreniz değiştirilmeyecektir, e-postayı yok sayabilirsiniz.\n\n${BRAND}`;
  const html = layout(
    "Şifre sıfırlama talebi",
    `<p style="font-size:14px;line-height:1.6">Merhaba ${escapeHtml(fullName)}, şifrenizi yenilemek için aşağıdaki kodu girin.</p>${codeBlock(code)}<p style="font-size:12px;color:#78716c">Kod ${ttlMinutes} dakika geçerlidir. Bu talebi siz yapmadıysanız şifreniz değiştirilmeyecektir.</p>`
  );
  return { to, subject, text, html };
}

export function adminPasswordResetEmail(to: string, code: string, ttlMinutes: number): MailMessage {
  const subject = `${BRAND} yönetici paneli şifre sıfırlama kodu`;
  const text = `Miss Betyy yönetici paneli şifre sıfırlama kodunuz: ${code}\nBu kod ${ttlMinutes} dakika geçerlidir.\n\nBu talebi siz yapmadıysanız bu e-postayı yok sayabilirsiniz; yönetici parolanız değişmeyecektir.\n\n${BRAND}`;
  const html = layout(
    "Yönetici paneli şifre sıfırlama",
    `<p style="font-size:14px;line-height:1.6">Miss Betyy yönetici paneli şifre sıfırlama kodunuz aşağıdadır.</p>${codeBlock(code)}<p style="font-size:12px;color:#78716c">Kod ${ttlMinutes} dakika geçerlidir. Bu talebi siz yapmadıysanız bu e-postayı yok sayabilirsiniz; yönetici parolanız değişmeyecektir.</p>`
  );
  return { to, subject, text, html };
}

export function adminLoginCodeEmail(to: string, code: string, ttlMinutes: number): MailMessage {
  const subject = `${BRAND} yönetici paneli giriş doğrulama kodu`;
  const text = `Miss Betyy yönetici paneli giriş doğrulama kodunuz: ${code}\nBu kod ${ttlMinutes} dakika geçerlidir.\n\nBu girişi siz yapmadıysanız yönetici parolanızı hemen değiştirin ve bu kodu kimseyle paylaşmayın.\n\n${BRAND}`;
  const html = layout(
    "Yönetici paneli giriş doğrulaması",
    `<p style="font-size:14px;line-height:1.6">Miss Betyy yönetici paneline giriş için aşağıdaki kodu girin.</p>${codeBlock(code)}<p style="font-size:12px;color:#78716c">Kod ${ttlMinutes} dakika geçerlidir. Bu girişi siz yapmadıysanız parolanızı hemen değiştirin ve kodu kimseyle paylaşmayın.</p>`
  );
  return { to, subject, text, html };
}

export function accountExistsEmail(to: string): MailMessage {
  const subject = `${BRAND} hesabınız zaten mevcut`;
  const text = `Bu e-posta adresiyle ${BRAND} üzerinde zaten bir hesap bulunuyor. Giriş yapabilir veya "Şifremi Unuttum" ile şifrenizi yenileyebilirsiniz.\n\nBu işlemi siz yapmadıysanız bu e-postayı yok sayabilirsiniz.`;
  const html = layout(
    "Hesabınız zaten mevcut",
    `<p style="font-size:14px;line-height:1.6">Bu e-posta adresiyle zaten bir hesap bulunuyor. Giriş yapabilir veya "Şifremi Unuttum" ile şifrenizi yenileyebilirsiniz.</p><p style="font-size:12px;color:#78716c">Bu işlemi siz yapmadıysanız bu e-postayı yok sayabilirsiniz.</p>`
  );
  return { to, subject, text, html };
}

export function passwordChangedEmail(to: string, fullName: string): MailMessage {
  const subject = `${BRAND} şifreniz değiştirildi`;
  const text = `Merhaba ${fullName},\n\nHesap şifreniz az önce değiştirildi ve açık tüm oturumlar kapatıldı. Bu işlemi siz yapmadıysanız lütfen hemen bizimle iletişime geçin.`;
  const html = layout(
    "Şifreniz değiştirildi",
    `<p style="font-size:14px;line-height:1.6">Merhaba ${escapeHtml(fullName)}, hesap şifreniz az önce değiştirildi ve açık tüm oturumlar kapatıldı.</p><p style="font-size:12px;color:#78716c">Bu işlemi siz yapmadıysanız lütfen hemen bizimle iletişime geçin.</p>`
  );
  return { to, subject, text, html };
}

export function orderConfirmationEmail(order: Order): MailMessage | null {
  const to = String(order.customerEmail || "").trim();
  if (!to || !to.includes("@")) return null;

  const computedSubtotal = (order.items || []).reduce(
    (sum, item) => sum + (Number(item.subtotal) || (Number(item.unitPrice) || 0) * (Number(item.quantity) || 1)),
    0
  );
  const districtCity = [order.shippingDistrict, order.shippingCity].filter(Boolean).join(" / ");
  const subject = `${BRAND} - Siparişiniz Alındı & Sipariş Özeti (#${order.orderNumber})`;
  const itemsText = (order.items || [])
    .map((item) => `- ${item.productTitle} (${item.size}${item.color ? `, ${item.color}` : ""}) x${item.quantity}: ${formatTry(item.unitPrice * item.quantity)}`)
    .join("\n");
  const discountLine = order.discountAmount > 0
    ? `\nKupon İndirimi${order.couponCode ? ` (${order.couponCode})` : ""}: -${formatTry(order.discountAmount)}`
    : "";
  const text = `Merhaba ${order.customerName},\n\n#${order.orderNumber} numaralı siparişiniz ve ödemeniz başarıyla alınmıştır.\n\nSipariş Detayları:\n${itemsText}\n\nAra Toplam: ${formatTry(computedSubtotal)}${discountLine}\nKargo Ücreti: ${order.shippingFee === 0 ? "Ücretsiz" : formatTry(order.shippingFee)}\nGenel Toplam: ${formatTry(order.totalAmount)}\n\nTeslimat Adresi:\n${order.customerName} (${order.customerPhone})\n${order.shippingAddress}\n${districtCity}\n\nSipariş durumunuzu takip etmek için: ${SITE_ORIGIN}/siparislerim\n\n${orderContractsText()}`;

  const discountRow = order.discountAmount > 0
    ? `<tr><td style="padding:4px 0;color:#15803d">Kupon İndirimi${order.couponCode ? ` (${escapeHtml(order.couponCode)})` : ""}</td><td style="padding:4px 0;text-align:right;color:#15803d;font-weight:bold">-${escapeHtml(formatTry(order.discountAmount))}</td></tr>`
    : "";
  const bodyHtml = `
    <p style="font-size:14px;line-height:1.6">Merhaba <strong>${escapeHtml(order.customerName)}</strong>, <strong>#${escapeHtml(order.orderNumber)}</strong> numaralı siparişiniz ve ödemeniz onaylandı. Siparişiniz hazırlanmaya başlanmıştır.</p>
    ${renderOrderItemsTable(order)}
    <table role="presentation" style="width:100%;font-size:13px;margin:10px 0 16px;border-top:1px solid #e7e5e4;padding-top:10px">
      <tr><td style="padding:4px 0;color:#57534e">Ara Toplam</td><td style="padding:4px 0;text-align:right">${escapeHtml(formatTry(computedSubtotal))}</td></tr>
      ${discountRow}
      <tr><td style="padding:4px 0;color:#57534e">Kargo</td><td style="padding:4px 0;text-align:right">${order.shippingFee === 0 ? "Ücretsiz" : escapeHtml(formatTry(order.shippingFee))}</td></tr>
      <tr><td style="padding:8px 0 0;font-size:15px;font-weight:bold">Ödenen Toplam</td><td style="padding:8px 0 0;text-align:right;font-size:15px;font-weight:bold;color:#701238">${escapeHtml(formatTry(order.totalAmount))}</td></tr>
    </table>
    <div style="background:#fafaf9;border:1px solid #e7e5e4;border-radius:12px;padding:12px 14px;font-size:13px;line-height:1.5;margin-bottom:16px">
      <div style="font-weight:bold;margin-bottom:4px;color:#1c1917">Teslimat & Fatura Adresi</div>
      <div>${escapeHtml(order.customerName)} · ${escapeHtml(order.customerPhone)}</div>
      <div style="color:#57534e">${escapeHtml(order.shippingAddress)}</div>
      <div style="color:#57534e">${escapeHtml(districtCity)}</div>
    </div>
    <a href="${SITE_ORIGIN}/siparislerim" style="display:inline-block;background:#701238;color:#ffffff;text-decoration:none;font-size:13px;font-weight:bold;padding:10px 18px;border-radius:999px">Siparişimi Görüntüle</a>
    ${orderContractsHtml()}
  `;

  return { to, subject, text, html: layout("Siparişiniz Alındı & Sipariş Özeti", bodyHtml) };
}

export function orderShippedEmail(order: Order): MailMessage | null {
  const to = String(order.customerEmail || "").trim();
  if (!to || !to.includes("@")) return null;

  const districtCity = [order.shippingDistrict, order.shippingCity].filter(Boolean).join(" / ");
  const trackingNumber = String(order.trackingNumber || "").trim();
  const trackingLink = trackingNumber
    ? /^https?:\/\//i.test(trackingNumber)
      ? trackingNumber
      : `${SITE_ORIGIN}/siparislerim?takip=${encodeURIComponent(trackingNumber)}`
    : `${SITE_ORIGIN}/siparislerim`;
  const subject = `${BRAND} - Siparişiniz Kargoya Verildi (#${order.orderNumber})`;
  const text = `Merhaba ${order.customerName},\n\n#${order.orderNumber} numaralı siparişiniz kargoya verilmiştir.\n${trackingNumber ? `Kargo Takip Kodu: ${trackingNumber}\n` : ""}Takip & Detay Linki: ${trackingLink}\n\nTeslimat Adresi: ${order.shippingAddress} ${districtCity}`;

  const bodyHtml = `
    <p style="font-size:14px;line-height:1.6">Merhaba <strong>${escapeHtml(order.customerName)}</strong>, <strong>#${escapeHtml(order.orderNumber)}</strong> numaralı siparişiniz özenle paketlenerek kargoya teslim edilmiştir.</p>
    ${trackingNumber ? `<div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:12px;padding:14px;margin:14px 0"><div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#0369a1;font-weight:bold">Kargo Takip Numarası</div><div style="font-size:18px;font-weight:bold;color:#0c4a6e;margin-top:4px;font-family:monospace">${escapeHtml(trackingNumber)}</div></div>` : ""}
    ${renderOrderItemsTable(order)}
    <p style="font-size:13px;color:#57534e;line-height:1.5">Teslimat Adresi: ${escapeHtml(order.shippingAddress)}, ${escapeHtml(districtCity)}</p>
    <a href="${escapeHtml(trackingLink)}" style="display:inline-block;background:#701238;color:#ffffff;text-decoration:none;font-size:13px;font-weight:bold;padding:10px 18px;border-radius:999px">Kargomu Takip Et</a>
  `;

  return { to, subject, text, html: layout("Siparişiniz Kargoya Verildi", bodyHtml) };
}

export function orderRefundedEmail(order: Order): MailMessage | null {
  const to = String(order.customerEmail || "").trim();
  if (!to || !to.includes("@")) return null;

  const refundAmount = Number(order.refundAmount ?? order.totalAmount) || 0;
  const refNo = String(order.paytrReferenceNo || "").trim() || order.orderNumber;
  const reason = String(order.refundReason || order.returnRequest?.reason || "İade / İptal Talebi").trim();
  const subject = `${BRAND} - İadeniz Onaylandı (#${order.orderNumber})`;
  const text = `Merhaba ${order.customerName},\n\n#${order.orderNumber} numaralı siparişiniz için ${formatTry(refundAmount)} tutarındaki iade işlemi onaylanmış ve PayTR üzerinden kartınıza gönderilmiştir.\n\nPayTR Referans No: ${refNo}\nİade Nedeni: ${reason}\n\nBankanızın işlem süresine bağlı olarak tutar 1-7 iş günü içinde hesabınıza yansıyacaktır.`;

  const bodyHtml = `
    <p style="font-size:14px;line-height:1.6">Merhaba <strong>${escapeHtml(order.customerName)}</strong>, <strong>#${escapeHtml(order.orderNumber)}</strong> numaralı siparişinize ait iade işleminiz onaylanmış ve ödeme kuruluşumuz PayTR üzerinden kartınıza aktarılmıştır.</p>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:14px 16px;margin:14px 0;font-size:13px;line-height:1.7">
      <div><strong>İade Edilen Tutar:</strong> <span style="color:#15803d;font-weight:bold">${escapeHtml(formatTry(refundAmount))}</span></div>
      <div><strong>PayTR Referans No:</strong> <span style="font-family:monospace">${escapeHtml(refNo)}</span></div>
      <div><strong>İşlem Açıklaması:</strong> ${escapeHtml(reason)}</div>
    </div>
    <p style="font-size:12px;color:#78716c;line-height:1.5">Bankanızın iade yansıtma sürecine bağlı olarak tutar 1-7 iş günü içerisinde ödeme yaptığınız karta yansıyacaktır.</p>
    <a href="${SITE_ORIGIN}/siparislerim" style="display:inline-block;background:#701238;color:#ffffff;text-decoration:none;font-size:13px;font-weight:bold;padding:10px 18px;border-radius:999px">Sipariş Geçmişim</a>
  `;

  return { to, subject, text, html: layout("İadeniz Onaylandı", bodyHtml) };
}
