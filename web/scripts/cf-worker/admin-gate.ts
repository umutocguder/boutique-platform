/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { applySecurityHeaders } from "../../src/lib/security-headers.ts";

async function sha256CspSource(scriptContent: string): Promise<string> {
  const bytes = new TextEncoder().encode(scriptContent);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  const arr = new Uint8Array(digest);
  let binary = "";
  for (let i = 0; i < arr.byteLength; i++) {
    binary += String.fromCharCode(arr[i]);
  }
  const b64 = typeof btoa === "function" ? btoa(binary) : Buffer.from(binary, "binary").toString("base64");
  return `'sha256-${b64}'`;
}

export async function renderAdminGateResponse(pathname: string, turnstileSiteKey: string): Promise<Response> {
  const safeSiteKeyJson = JSON.stringify(turnstileSiteKey || "").replace(/</g, "\\u003c");
  const gateScript = `
(function() {
  var siteKey = ${safeSiteKeyJson};
  var mode = "login";
  var resetStep = "request";
  var captchaToken = "";
  var widgetId = null;

  var loginForm = document.getElementById("admin-login-form");
  var resetForm = document.getElementById("admin-reset-form");
  var emailEl = document.getElementById("admin-email");
  var passEl = document.getElementById("admin-password");
  var resetEmailEl = document.getElementById("reset-email");
  var resetCodeEl = document.getElementById("reset-code");
  var resetNewPassEl = document.getElementById("reset-new-password");
  var resetNewPassConfirmEl = document.getElementById("reset-new-password-confirm");
  var resetConfirmGroup = document.getElementById("reset-confirm-group");
  var errorBox = document.getElementById("gate-error");
  var infoBox = document.getElementById("gate-info");
  var submitBtn = document.getElementById("login-submit");
  var resetSubmitBtn = document.getElementById("reset-submit");
  var codeForm = document.getElementById("admin-code-form");
  var codeEl = document.getElementById("login-code");
  var codeSubmitBtn = document.getElementById("code-submit");
  var tsMountEl = document.getElementById("ts-mount");
  var pendingToken = "";

  function showError(msg) {
    errorBox.textContent = msg || "";
    errorBox.hidden = !msg;
  }
  function showInfo(msg) {
    infoBox.textContent = msg || "";
    infoBox.hidden = !msg;
  }

  function renderTurnstileWidget(actionName) {
    captchaToken = "";
    var container = document.getElementById("ts-mount");
    if (!container) return;
    if (!siteKey) {
      container.textContent = "";
      return;
    }
    if (!window.turnstile) return;
    if (widgetId !== null) {
      try { window.turnstile.remove(widgetId); } catch (_) {}
      widgetId = null;
    }
    widgetId = window.turnstile.render(container, {
      sitekey: siteKey,
      theme: "dark",
      action: actionName,
      callback: function(token) { captchaToken = token || ""; },
      "expired-callback": function() { captchaToken = ""; },
      "error-callback": function() { captchaToken = ""; }
    });
  }

  function resetWidget() {
    captchaToken = "";
    if (window.turnstile && widgetId !== null) {
      try { window.turnstile.reset(widgetId); } catch (_) {}
    }
  }

  function setMode(nextMode) {
    mode = nextMode;
    showError("");
    showInfo("");
    codeForm.hidden = true;
    tsMountEl.style.display = "";
    if (mode === "login") {
      loginForm.hidden = false;
      resetForm.hidden = true;
      renderTurnstileWidget("admin_login");
    } else {
      resetStep = "request";
      resetEmailEl.value = emailEl.value || "";
      resetConfirmGroup.hidden = true;
      resetSubmitBtn.textContent = "Doğrulama Kodu Gönder";
      loginForm.hidden = true;
      resetForm.hidden = false;
      renderTurnstileWidget("admin_reset");
    }
  }

  // Second factor: the password step returned a pending token and a code was emailed to the recovery address.
  function showCodeStep(token, msg) {
    pendingToken = token || "";
    loginForm.hidden = true;
    codeForm.hidden = false;
    codeEl.value = "";
    tsMountEl.style.display = "none";
    showError("");
    showInfo(msg || "");
    resetWidget();
  }

  function backToLogin() {
    pendingToken = "";
    setMode("login");
  }

  document.getElementById("open-reset-btn").addEventListener("click", function() { setMode("reset"); });
  document.getElementById("back-login-btn").addEventListener("click", function() { setMode("login"); });
  document.getElementById("back-from-code-btn").addEventListener("click", backToLogin);

  loginForm.addEventListener("submit", async function(e) {
    e.preventDefault();
    showError("");
    submitBtn.disabled = true;
    submitBtn.textContent = "Doğrulanıyor...";
    try {
      var res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: (emailEl.value || "").trim(),
          password: passEl.value || "",
          captchaToken: captchaToken
        })
      });
      var data = await res.json().catch(function() { return {}; });
      if (res.ok && data.requiresCode) {
        showCodeStep(data.pendingToken, data.message);
        return;
      }
      if (res.ok && data.success) {
        window.location.reload();
        return;
      }
      showError(data.error || "E-posta veya parola hatalı!");
      resetWidget();
    } catch (_) {
      showError("Sunucu bağlantı hatası oluştu.");
      resetWidget();
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Giriş Yap";
    }
  });

  codeForm.addEventListener("submit", async function(e) {
    e.preventDefault();
    showError("");
    codeSubmitBtn.disabled = true;
    try {
      var res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: "verify", pendingToken: pendingToken, code: (codeEl.value || "").trim() })
      });
      var data = await res.json().catch(function() { return {}; });
      if (res.ok && data.success) {
        window.location.reload();
        return;
      }
      if (data.restart) {
        backToLogin();
        showError(data.error || "Lütfen yeniden giriş yapınız.");
        return;
      }
      showError(data.error || "Kod doğrulanamadı.");
      codeEl.value = "";
    } catch (_) {
      showError("Sunucu bağlantı hatası oluştu.");
    } finally {
      codeSubmitBtn.disabled = false;
    }
  });

  document.getElementById("resend-code-btn").addEventListener("click", async function() {
    showError("");
    try {
      var res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: "resend", pendingToken: pendingToken })
      });
      var data = await res.json().catch(function() { return {}; });
      if (res.ok) {
        showInfo(data.message || "Yeni kod gönderildi.");
        return;
      }
      if (data.restart) {
        backToLogin();
        showError(data.error || "Lütfen yeniden giriş yapınız.");
        return;
      }
      showError(data.error || "Yeni kod gönderilemedi.");
    } catch (_) {
      showError("Sunucu bağlantı hatası oluştu.");
    }
  });

  resetForm.addEventListener("submit", async function(e) {
    e.preventDefault();
    showError("");
    if (resetStep === "confirm" && resetNewPassEl.value !== resetNewPassConfirmEl.value) {
      showError("Yeni parolalar eşleşmiyor.");
      return;
    }
    resetSubmitBtn.disabled = true;
    try {
      var payload = resetStep === "request"
        ? { step: "request", email: (resetEmailEl.value || "").trim(), captchaToken: captchaToken }
        : { step: "confirm", email: (resetEmailEl.value || "").trim(), code: resetCodeEl.value || "", newPassword: resetNewPassEl.value || "" };
      var res = await fetch("/api/admin/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      var data = await res.json().catch(function() { return {}; });
      resetWidget();
      if (!res.ok) {
        showError(data.error || "İşlem tamamlanamadı.");
        return;
      }
      if (resetStep === "request") {
        resetStep = "confirm";
        resetConfirmGroup.hidden = false;
        resetSubmitBtn.textContent = "Parolayı Sıfırla";
        showInfo(data.message || "Doğrulama kodu gönderildi.");
      } else {
        setMode("login");
        showInfo(data.message || "Parola sıfırlandı. Giriş yapabilirsiniz.");
      }
    } catch (_) {
      showError("Sunucu bağlantı hatası oluştu.");
    } finally {
      resetSubmitBtn.disabled = false;
    }
  });

  if (siteKey) {
    var ts = document.createElement("script");
    ts.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    ts.async = true;
    ts.defer = true;
    ts.addEventListener("load", function() {
      renderTurnstileWidget(mode === "login" ? "admin_login" : "admin_reset");
    });
    document.head.appendChild(ts);
  }
})();
  `.trim();

  const scriptHash = await sha256CspSource(gateScript);
  const html = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Miss Betyy Butik | Güvenli Yönetim Girişi</title>
<style>
  *,*::before,*::after{box-sizing:border-box}
  body{margin:0;min-height:100vh;background:#0c0a09;color:#f5f5f4;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;display:flex;align-items:center;justify-content:center;padding:16px}
  .card{width:100%;max-width:420px;background:#1c1917;border:1px solid #292524;border-radius:16px;padding:28px;box-shadow:0 24px 48px rgba(0,0,0,.45)}
  h1{margin:0 0 4px;font-size:22px;text-align:center}
  .sub{margin:0 0 20px;font-size:12px;color:#a8a29e;text-align:center}
  label{display:block;font-size:12px;font-weight:600;color:#d6d3d1;margin:12px 0 6px}
  input{width:100%;padding:11px 14px;border-radius:10px;border:1px solid #44403c;background:#0c0a09;color:#fff;font-size:14px}
  input:focus{outline:none;border-color:#f59e0b}
  button{width:100%;margin-top:16px;padding:12px;border:0;border-radius:10px;background:#f59e0b;color:#0c0a09;font-weight:700;font-size:14px;cursor:pointer}
  button:disabled{opacity:.6;cursor:not-allowed}
  .link-btn{background:transparent;color:#fbbf24;font-weight:500;font-size:12px;padding:6px 0;margin-top:8px}
  .alert{margin-top:14px;padding:10px 12px;border-radius:10px;font-size:12px;text-align:center}
  .alert-err{background:rgba(244,63,94,.12);border:1px solid rgba(244,63,94,.35);color:#fda4af}
  .alert-ok{background:rgba(16,185,129,.12);border:1px solid rgba(16,185,129,.35);color:#6ee7b7}
  .ts-wrap{margin-top:14px;display:flex;justify-content:center;min-height:65px}
</style>
</head>
<body>
  <main class="card">
    <h1>Miss Betyy Butik</h1>
    <p class="sub">Güvenli Yönetim Masası &bull; Yetkili Girişi</p>
    <div id="gate-info" class="alert alert-ok" hidden></div>
    <div id="gate-error" class="alert alert-err" hidden></div>
    <form id="admin-login-form">
      <label for="admin-email">Yönetici E-posta Adresi</label>
      <input id="admin-email" type="email" autocomplete="email" required placeholder="yonetici@missbetyy.com" />
      <label for="admin-password">Yönetici Parolası</label>
      <input id="admin-password" type="password" autocomplete="current-password" required placeholder="••••••••••••" />
      <button id="login-submit" type="submit">Giriş Yap</button>
      <button id="open-reset-btn" class="link-btn" type="button">Şifremi unuttum</button>
    </form>
    <form id="admin-reset-form" hidden>
      <label for="reset-email">Yönetici E-posta Adresi</label>
      <input id="reset-email" type="email" autocomplete="email" required placeholder="yonetici@missbetyy.com" />
      <div id="reset-confirm-group" hidden>
        <label for="reset-code">E-postanıza gelen 6 haneli kod</label>
        <input id="reset-code" type="text" inputmode="numeric" maxlength="6" placeholder="123456" />
        <label for="reset-new-password">Yeni Parola</label>
        <input id="reset-new-password" type="password" autocomplete="new-password" />
        <label for="reset-new-password-confirm">Yeni Parola (Tekrar)</label>
        <input id="reset-new-password-confirm" type="password" autocomplete="new-password" />
      </div>
      <button id="reset-submit" type="submit">Doğrulama Kodu Gönder</button>
      <button id="back-login-btn" class="link-btn" type="button">&larr; Girişe dön</button>
    </form>
    <form id="admin-code-form" hidden>
      <label for="login-code">Miss Betyy e-posta adresine gönderilen 6 haneli kodu girin</label>
      <input id="login-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required placeholder="123456" />
      <button id="code-submit" type="submit">Doğrula ve Giriş Yap</button>
      <button id="resend-code-btn" class="link-btn" type="button">Yeni kod iste</button>
      <button id="back-from-code-btn" class="link-btn" type="button">&larr; Girişe dön</button>
    </form>
    <div id="ts-mount" class="ts-wrap"></div>
  </main>
  <script>${gateScript}</script>
</body>
</html>`;

  const raw = new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, private",
    },
  });
  return applySecurityHeaders(raw, pathname, [scriptHash]);
}
