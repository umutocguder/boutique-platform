/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { MailMessage } from "./types.ts";

const BRAND = "Miss Betyy Butik";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function layout(title: string, bodyHtml: string): string {
  return `<!doctype html><html lang="tr"><body style="margin:0;padding:24px;background:#faf7f8;font-family:Arial,Helvetica,sans-serif;color:#1c1917">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:16px;overflow:hidden">
<div style="background:#701238;color:#ffffff;padding:20px 24px;font-size:18px;font-weight:bold">${BRAND}</div>
<div style="padding:24px"><h1 style="font-size:18px;margin:0 0 12px">${escapeHtml(title)}</h1>${bodyHtml}</div>
</div></body></html>`;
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
