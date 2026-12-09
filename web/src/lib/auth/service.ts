/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import type { CustomerAddress, CustomerUser } from "../../types/index.ts";
import { maskIdentityNumber } from "../personal-data-guards.ts";
import { issueCaptcha, verifyCaptcha } from "./captcha.ts";
import { isInternalCaptchaProvider, verifyInternalCaptchaSubmission } from "./human-check.ts";
import { verifyTurnstile } from "./turnstile.ts";
import {
  burnPasswordCheck,
  decryptSensitiveField,
  deriveKey,
  encryptSensitiveField,
  hashPassword,
  hmacHex,
  passwordHashNeedsUpgrade,
  randomOtpCode,
  safeEqualHex,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "./crypto.ts";
import {
  accountExistsEmail,
  passwordChangedEmail,
  resetPasswordEmail,
  verificationEmail,
} from "./email-templates.ts";
import { isProductionEnvironment } from "../runtime-env.ts";
import { EmailTakenError } from "./types.ts";
import type { AuthResult, AuthStore, CustomerPatch, CustomerRecord, Mailer, OtpPurpose, OtpRecord } from "./types.ts";

export const AUTH_LIMITS = {
  otpTtlMs: 10 * 60 * 1000,
  otpMaxAttempts: 5,
  otpResendCooldownMs: 60 * 1000,
  sessionTtlMs: 60 * 60 * 1000,
  sessionMaxAgeMs: 7 * 24 * 60 * 60 * 1000,
  loginMaxFailuresPerEmail: 5,
  // Per-IP limits are loose on purpose: Turkish mobile carriers put many customers behind one CGNAT address,
  // and Turnstile already stops bots. The per-email limit above is what protects a single account.
  loginMaxFailuresPerIp: 50,
  loginWindowSeconds: 15 * 60,
  // Short base lock that doubles per extra failure (capped at the window), so a user cannot be locked out for long.
  loginLockSeconds: 60,
  verifyMaxFailures: 10,
  verifyWindowSeconds: 15 * 60,
  verifyLockSeconds: 15 * 60,
  hitMax: 30,
  loginHitMax: 150,
  hitWindowSeconds: 60 * 60,
  hitLockSeconds: 5 * 60,
  mailMax: 5,
  maxPasswordLength: 128,
  minPasswordLength: 8,
};

export interface AuthServiceDeps {
  store: AuthStore;
  mailer: Mailer;
  masterSecret: string;
  // Key for new PII encryption; masterSecret keeps decrypting values written before it existed.
  piiSecret?: string;
  now?: () => number;
  requireCaptcha?: boolean;
  autoVerifyOnRegister?: boolean;
  // Defaults to Cloudflare Turnstile siteverify; tests inject a mock.
  verifyCaptchaToken?: (token: unknown, expectedAction?: string, remoteIp?: string) => Promise<boolean>;
  onAccountAnonymized?: (customerId: string, email: string) => Promise<void>;
}

interface PiiKeys {
  secret: string;
  legacySecret: string;
}

export interface CaptchaInput {
  captchaToken?: unknown;
  captchaAnswer?: unknown;
  website?: unknown;
}

export interface RegisterInput extends CaptchaInput {
  fullName: unknown;
  email: unknown;
  password: unknown;
  passwordConfirm: unknown;
  ip: string;
}

export interface LoginInput extends CaptchaInput {
  email: unknown;
  password: unknown;
  ip: string;
}

export interface VerifyEmailInput {
  email: unknown;
  code: unknown;
  ip: string;
}

export interface EmailOnlyInput extends CaptchaInput {
  email: unknown;
  ip: string;
}

export interface ResetPasswordInput {
  email: unknown;
  code: unknown;
  newPassword: unknown;
  newPasswordConfirm: unknown;
  ip: string;
}

const EMAIL_PATTERN = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;

export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim().toLowerCase();
  if (value.length < 5 || value.length > 254 || !EMAIL_PATTERN.test(value)) return null;
  return value;
}

export function validatePassword(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length === 0) return "Şifre alanı boş bırakılamaz.";
  if (raw.length < AUTH_LIMITS.minPasswordLength) return "Şifreniz en az 8 karakter olmalıdır.";
  if (raw.length > AUTH_LIMITS.maxPasswordLength) return "Şifreniz en fazla 128 karakter olabilir.";
  if (!/[a-zA-ZğüşıöçĞÜŞİÖÇ]/.test(raw)) return "Şifreniz en az bir harf içermelidir.";
  if (!/[0-9]/.test(raw)) return "Şifreniz en az bir rakam içermelidir.";
  return null;
}

function cleanText(raw: unknown, maxLength: number): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function toPublicUser(customer: CustomerRecord, piiKeys: PiiKeys): CustomerUser {
  const savedAddresses: CustomerAddress[] = (customer.savedAddresses || []).map((addr) => {
    const { encryptedIdentityNumber, ...rest } = addr;
    // The full TCKN never leaves the server; clients get the masked form only.
    const decryptedId = encryptedIdentityNumber
      ? decryptSensitiveField(encryptedIdentityNumber, piiKeys.secret, piiKeys.legacySecret)
      : addr.identityNumber || "";
    return {
      ...rest,
      identityNumber: maskIdentityNumber(decryptedId),
    };
  });

  return {
    id: customer.id,
    fullName: customer.fullName,
    email: customer.email,
    savedAddresses,
    createdAt: customer.createdAt,
  };
}

function fail(status: number, error: string, extra: Record<string, unknown> = {}): AuthResult {
  return { status, body: { success: false, error, ...extra } };
}

export function createAuthService(deps: AuthServiceDeps) {
  const { store, mailer } = deps;
  const now = deps.now ?? Date.now;
  const keys = {
    session: deriveKey(deps.masterSecret, "session"),
    otp: deriveKey(deps.masterSecret, "otp"),
    captcha: deriveKey(deps.masterSecret, "captcha"),
  };
  const piiKeys: PiiKeys = { secret: deps.piiSecret ?? deps.masterSecret, legacySecret: deps.masterSecret };
  // Unsafe switches are refused at construction in production rather than trusted at runtime.
  if (isProductionEnvironment() && (deps.requireCaptcha === false || deps.autoVerifyOnRegister === true)) {
    throw new Error("AUTH_UNSAFE_OPTION_IN_PRODUCTION");
  }

  async function audit(event: string, email: string | null, ip: string | null, meta: Record<string, unknown> = {}) {
    try {
      await store.writeAudit({ event, email, ip, meta });
    } catch {
      return;
    }
  }

  function lockMinutes(lockedUntil: number): number {
    return Math.max(1, Math.ceil((lockedUntil - now()) / 60000));
  }

  function lockedResult(lockedUntil: number): AuthResult {
    const minutes = lockMinutes(lockedUntil);
    return fail(
      429,
      `Çok fazla hatalı deneme yapıldı. Güvenliğiniz için erişim ${minutes} dakika süreyle kilitlendi.`,
      { isLocked: true, remainingMinutes: minutes }
    );
  }

  async function activeLock(throttleKeys: string[]): Promise<number | null> {
    let latest: number | null = null;
    for (const key of throttleKeys) {
      const state = await store.getThrottle(key);
      if (state && state.lockedUntil && state.lockedUntil > now()) {
        latest = Math.max(latest ?? 0, state.lockedUntil);
      }
    }
    return latest;
  }

  async function hit(scope: string, ip: string, max: number = AUTH_LIMITS.hitMax): Promise<AuthResult | null> {
    const key = `hit:${scope}:${ip}`;
    // Requests made while locked do not extend the lock.
    if ((await activeLock([key])) !== null) {
      return fail(429, "Çok fazla istek gönderildi. Lütfen daha sonra tekrar deneyiniz.", { isLocked: true });
    }
    const state = await store.registerFailure(key, max, AUTH_LIMITS.hitWindowSeconds, AUTH_LIMITS.hitLockSeconds);
    if (state.lockedUntil && state.lockedUntil > now()) {
      return fail(429, "Çok fazla istek gönderildi. Lütfen daha sonra tekrar deneyiniz.", { isLocked: true });
    }
    return null;
  }

  async function mailAllowed(scope: string, email: string): Promise<boolean> {
    const key = `mail:${scope}:${email}`;
    if ((await activeLock([key])) !== null) {
      return false;
    }
    const state = await store.registerFailure(
      key,
      AUTH_LIMITS.mailMax,
      AUTH_LIMITS.hitWindowSeconds,
      AUTH_LIMITS.hitLockSeconds
    );
    return !(state.lockedUntil && state.lockedUntil > now());
  }

  const requireCaptcha = deps.requireCaptcha !== false;
  const autoVerifyOnRegister = deps.autoVerifyOnRegister === true;

  async function passCaptcha(
    input: CaptchaInput,
    expectedAction?: string,
    remoteIp?: string
  ): Promise<boolean> {
    if (typeof input.website === "string" && input.website.length > 0) return false;
    if (!requireCaptcha) {
      if (
        typeof input.captchaToken === "string" &&
        input.captchaToken.trim().length > 0 &&
        typeof input.captchaAnswer === "string" &&
        input.captchaAnswer.trim().length > 0
      ) {
        return verifyCaptcha(keys.captcha, store, now(), input.captchaToken, input.captchaAnswer);
      }
      return true;
    }

    if (isInternalCaptchaProvider() && !deps.verifyCaptchaToken) {
      return verifyInternalCaptchaSubmission({
        captchaKey: keys.captcha,
        store,
        nowMs: now(),
        captchaToken: input.captchaToken,
        captchaAnswer: input.captchaAnswer,
      });
    }

    // Cloudflare Turnstile is the only human check when captcha is required; a math answer alone never passes.
    return (deps.verifyCaptchaToken ?? verifyTurnstile)(input.captchaToken, expectedAction, remoteIp);
  }

  const captchaFailure = () =>
    fail(400, "Güvenlik doğrulaması tamamlanamadı. Lütfen sayfayı yenileyip tekrar deneyiniz.", { captchaRequired: true });

  function codeHash(email: string, purpose: OtpPurpose, code: string): string {
    return hmacHex(keys.otp, `${email}:${purpose}:${code}`);
  }

  async function sendOtp(
    customer: CustomerRecord,
    purpose: OtpPurpose,
    pending?: { pendingFullName?: string; pendingPasswordHash?: string; pendingPasswordSalt?: string }
  ): Promise<"sent" | "cooldown" | "rate_limited"> {
    const latest = await store.getLatestOtp(customer.email, purpose);
    if (latest && now() - latest.createdAt < AUTH_LIMITS.otpResendCooldownMs) return "cooldown";

    // Rate-limit quota is checked only after cooldown passes so duplicate submits inside 60s don't exhaust mail quota.
    const mailScope = purpose === "verify_email" ? "verify" : "reset";
    if (!(await mailAllowed(mailScope, customer.email))) return "rate_limited";

    const pendingCredentials =
      pending ??
      (latest?.pendingPasswordHash && latest?.pendingPasswordSalt
        ? {
            pendingFullName: latest.pendingFullName ?? undefined,
            pendingPasswordHash: latest.pendingPasswordHash,
            pendingPasswordSalt: latest.pendingPasswordSalt,
          }
        : undefined);

    const code = randomOtpCode();
    await store.createOtp({
      email: customer.email,
      purpose,
      codeHash: codeHash(customer.email, purpose, code),
      expiresAt: now() + AUTH_LIMITS.otpTtlMs,
      ...pendingCredentials,
    });

    const ttlMinutes = Math.round(AUTH_LIMITS.otpTtlMs / 60000);
    const displayName = pendingCredentials?.pendingFullName || customer.fullName;
    const message =
      purpose === "verify_email"
        ? verificationEmail(customer.email, displayName, code, ttlMinutes)
        : resetPasswordEmail(customer.email, displayName, code, ttlMinutes);
    await mailer.send(message);
    return "sent";
  }

  async function checkOtp(email: string, purpose: OtpPurpose, rawCode: unknown): Promise<OtpRecord | null> {
    const code = typeof rawCode === "string" ? rawCode.trim() : "";
    if (!/^\d{6}$/.test(code)) return null;

    const otp = await store.getLatestOtp(email, purpose);
    if (!otp || otp.consumedAt || otp.expiresAt <= now()) return null;

    const attempts = await store.bumpOtpAttempts(otp.id);
    if (attempts > AUTH_LIMITS.otpMaxAttempts) {
      await store.consumeOtp(otp.id);
      return null;
    }

    if (!safeEqualHex(otp.codeHash, codeHash(email, purpose, code))) return null;
    const consumed = await store.consumeOtp(otp.id);
    return consumed ? otp : null;
  }

  // sessionStartedAt is carried through sliding refreshes, so the absolute lifetime is measured from the first login.
  function openSession(customer: CustomerRecord, sessionStartedAt: number = now()): { token: string; maxAgeSeconds: number } {
    const issuedAt = now();
    const expiresAt = Math.min(issuedAt + AUTH_LIMITS.sessionTtlMs, sessionStartedAt + AUTH_LIMITS.sessionMaxAgeMs);
    const token = signSessionToken(keys.session, {
      sub: customer.id,
      v: customer.tokenVersion,
      iat: sessionStartedAt,
      exp: expiresAt,
    });
    return { token, maxAgeSeconds: Math.floor((expiresAt - issuedAt) / 1000) };
  }

  async function authenticate(token: string | undefined | null) {
    if (!token) return null;
    const claims = verifySessionToken(keys.session, token, now());
    if (!claims) return null;
    const customer = await store.findCustomerById(claims.sub);
    if (!customer || !customer.emailVerifiedAt || customer.tokenVersion !== claims.v) return null;
    return { customer, claims };
  }

  function genericSent(message: string): AuthResult {
    return { status: 200, body: { success: true, message } };
  }

  return {
    captcha() {
      return issueCaptcha(keys.captcha, now());
    },

    async register(input: RegisterInput): Promise<AuthResult> {
      const limited = await hit("register", input.ip);
      if (limited) return limited;
      if (!(await passCaptcha(input, "register", input.ip))) return captchaFailure();

      const fullName = cleanText(input.fullName, 80);
      if (fullName.length < 2) return fail(400, "Lütfen adınızı ve soyadınızı giriniz.");

      const email = normalizeEmail(input.email);
      if (!email) return fail(400, "Lütfen geçerli bir e-posta adresi giriniz.");

      const passwordError = validatePassword(input.password);
      if (passwordError) return fail(400, passwordError);
      if (input.password !== input.passwordConfirm) return fail(400, "Girdiğiniz şifreler eşleşmiyor.");
      const password = input.password as string;

      const response = (): AuthResult => ({
        status: 200,
        body: {
          success: true,
          needsVerification: true,
          email,
          message: "Doğrulama kodu e-posta adresinize gönderildi.",
        },
      });

      let customer = await store.findCustomerByEmail(email);

      if (autoVerifyOnRegister) {
        if (customer && customer.emailVerifiedAt) {
          await burnPasswordCheck(password);
          return fail(
            400,
            "Bu e-posta adresi ile zaten kayıtlı bir hesabınız bulunuyor. Lütfen Giriş Yap sekmesinden giriş yapınız."
          );
        }

        const { salt, hash } = await hashPassword(password);
        const verifiedAt = new Date(now()).toISOString();

        if (customer) {
          await store.updateCustomer(customer.id, {
            fullName,
            passwordHash: hash,
            passwordSalt: salt,
            emailVerifiedAt: verifiedAt,
            lastLoginAt: verifiedAt,
          });
          customer = {
            ...customer,
            fullName,
            passwordHash: hash,
            passwordSalt: salt,
            emailVerifiedAt: verifiedAt,
            lastLoginAt: verifiedAt,
          };
        } else {
          try {
            customer = await store.createCustomer({ email, fullName, passwordHash: hash, passwordSalt: salt });
            await store.updateCustomer(customer.id, {
              emailVerifiedAt: verifiedAt,
              lastLoginAt: verifiedAt,
            });
            customer = { ...customer, emailVerifiedAt: verifiedAt, lastLoginAt: verifiedAt };
          } catch (error) {
            if (error instanceof EmailTakenError) {
              return fail(
                400,
                "Bu e-posta adresi ile zaten kayıtlı bir hesabınız bulunuyor. Lütfen Giriş Yap sekmesinden giriş yapınız."
              );
            }
            throw error;
          }
        }

        await audit("register", email, input.ip);
        return {
          status: 200,
          body: {
            success: true,
            needsVerification: false,
            customer: toPublicUser(customer, piiKeys),
            email,
            message: "Hesabınız başarıyla oluşturuldu.",
          },
          session: openSession(customer),
        };
      }

      if (customer && customer.emailVerifiedAt) {
        await burnPasswordCheck(password);
        if (await mailAllowed("exists", email)) {
          try {
            await mailer.send(accountExistsEmail(email));
          } catch {
            await audit("mail_failed", email, input.ip, { template: "account_exists" });
          }
        }
        await audit("register_existing_account", email, input.ip);
        return response();
      }

      // Hashing runs on every path so response time does not reveal whether a pending account exists.
      const { salt, hash } = await hashPassword(password);

      // Credentials are stored only for a brand-new account. An unverified account keeps its password,
      // so this unauthenticated path cannot replace it.
      if (!customer) {
        try {
          customer = await store.createCustomer({ email, fullName, passwordHash: hash, passwordSalt: salt });
        } catch (error) {
          if (error instanceof EmailTakenError) return response();
          throw error;
        }
      }

      try {
        await sendOtp(customer, "verify_email", {
          pendingFullName: fullName,
          pendingPasswordHash: hash,
          pendingPasswordSalt: salt,
        });
      } catch {
        await audit("mail_failed", email, input.ip, { template: "verify_email" });
        return fail(503, "Doğrulama e-postası gönderilemedi. Lütfen birkaç dakika sonra tekrar deneyiniz.");
      }

      await audit("register", email, input.ip);
      return response();
    },

    async verifyEmail(input: VerifyEmailInput): Promise<AuthResult> {
      const email = normalizeEmail(input.email);
      if (!email) return fail(400, "Lütfen geçerli bir e-posta adresi giriniz.");

      const emailKey = `verify:email:${email}`;
      const ipKey = `verify:ip:${input.ip}`;
      const locked = await activeLock([emailKey, ipKey]);
      if (locked) return lockedResult(locked);

      const customer = await store.findCustomerByEmail(email);
      const matchedOtp = customer && !customer.emailVerifiedAt ? await checkOtp(email, "verify_email", input.code) : null;

      if (!customer || !matchedOtp) {
        await store.registerFailure(emailKey, AUTH_LIMITS.verifyMaxFailures, AUTH_LIMITS.verifyWindowSeconds, AUTH_LIMITS.verifyLockSeconds);
        await store.registerFailure(ipKey, AUTH_LIMITS.verifyMaxFailures * 3, AUTH_LIMITS.verifyWindowSeconds, AUTH_LIMITS.verifyLockSeconds);
        await audit("verify_email_failed", email, input.ip);
        return fail(400, "Doğrulama kodu hatalı veya süresi dolmuş.");
      }

      const verifiedAt = new Date(now()).toISOString();
      const verifiedPatch: CustomerPatch = {
        emailVerifiedAt: verifiedAt,
        lastLoginAt: verifiedAt,
        ...(matchedOtp.pendingPasswordHash && matchedOtp.pendingPasswordSalt
          ? {
              fullName: matchedOtp.pendingFullName || customer.fullName,
              passwordHash: matchedOtp.pendingPasswordHash,
              passwordSalt: matchedOtp.pendingPasswordSalt,
            }
          : {}),
      };
      await store.updateCustomer(customer.id, verifiedPatch);
      await store.clearThrottle(emailKey);
      await audit("email_verified", email, input.ip);

      const verified = { ...customer, ...verifiedPatch };
      return {
        status: 200,
        body: { success: true, customer: toPublicUser(verified, piiKeys) },
        session: openSession(verified),
      };
    },

    async resendCode(input: EmailOnlyInput): Promise<AuthResult> {
      const limited = await hit("resend", input.ip);
      if (limited) return limited;
      if (!(await passCaptcha(input, "resend", input.ip))) return captchaFailure();

      const email = normalizeEmail(input.email);
      if (!email) return fail(400, "Lütfen geçerli bir e-posta adresi giriniz.");

      const customer = await store.findCustomerByEmail(email);
      if (customer && !customer.emailVerifiedAt) {
        try {
          await sendOtp(customer, "verify_email");
        } catch {
          await audit("mail_failed", email, input.ip, { template: "verify_email" });
          return fail(503, "Doğrulama e-postası gönderilemedi. Lütfen birkaç dakika sonra tekrar deneyiniz.");
        }
      }
      return genericSent("Hesabınız doğrulanmamışsa yeni bir kod e-posta adresinize gönderildi.");
    },

    async login(input: LoginInput): Promise<AuthResult> {
      const limited = await hit("login", input.ip, AUTH_LIMITS.loginHitMax);
      if (limited) return limited;
      if (!(await passCaptcha(input, "login", input.ip))) return captchaFailure();

      const email = normalizeEmail(input.email);
      if (!email) return fail(400, "Lütfen geçerli bir e-posta adresi giriniz.");
      const password = typeof input.password === "string" ? input.password : "";

      const emailKey = `login:email:${email}`;
      const ipKey = `login:ip:${input.ip}`;
      const locked = await activeLock([emailKey, ipKey]);
      if (locked) {
        await audit("login_blocked_locked", email, input.ip);
        return lockedResult(locked);
      }

      const customer = await store.findCustomerByEmail(email);
      let passwordOk = false;
      if (customer && password.length > 0 && password.length <= AUTH_LIMITS.maxPasswordLength) {
        passwordOk = await verifyPassword(password, customer.passwordSalt, customer.passwordHash);
      } else {
        await burnPasswordCheck(password.slice(0, AUTH_LIMITS.maxPasswordLength));
      }

      if (!customer || !passwordOk) {
        const emailState = await store.registerFailure(
          emailKey,
          AUTH_LIMITS.loginMaxFailuresPerEmail,
          AUTH_LIMITS.loginWindowSeconds,
          AUTH_LIMITS.loginLockSeconds
        );
        await store.registerFailure(
          ipKey,
          AUTH_LIMITS.loginMaxFailuresPerIp,
          AUTH_LIMITS.loginWindowSeconds,
          AUTH_LIMITS.loginLockSeconds
        );
        await audit("login_failed", email, input.ip, { failures: emailState.failures });

        if (emailState.lockedUntil && emailState.lockedUntil > now()) {
          await audit("account_locked", email, input.ip);
          return lockedResult(emailState.lockedUntil);
        }
        return fail(401, "E-posta adresi veya şifre hatalı.", {
          remainingAttempts: Math.max(0, AUTH_LIMITS.loginMaxFailuresPerEmail - emailState.failures),
        });
      }

      if (!customer.emailVerifiedAt) {
        if (autoVerifyOnRegister) {
          const verifiedAt = new Date(now()).toISOString();
          await store.updateCustomer(customer.id, { emailVerifiedAt: verifiedAt, lastLoginAt: verifiedAt });
          await store.clearThrottle(emailKey);
          await audit("login_success", email, input.ip);
          const verifiedCustomer = { ...customer, emailVerifiedAt: verifiedAt, lastLoginAt: verifiedAt };
          return {
            status: 200,
            body: { success: true, customer: toPublicUser(verifiedCustomer, piiKeys) },
            session: openSession(verifiedCustomer),
          };
        }
        try {
          await sendOtp(customer, "verify_email");
        } catch {
          await audit("mail_failed", email, input.ip, { template: "verify_email" });
        }
        return fail(403, "E-posta adresinizi doğrulamanız gerekiyor. Size yeni bir kod gönderdik.", {
          needsVerification: true,
          email,
        });
      }

      await store.clearThrottle(emailKey);
      const loginPatch: CustomerPatch = { lastLoginAt: new Date(now()).toISOString() };
      if (passwordHashNeedsUpgrade(customer.passwordHash)) {
        // Re-hash legacy passwords while the plaintext is available.
        const upgraded = await hashPassword(password);
        loginPatch.passwordHash = upgraded.hash;
        loginPatch.passwordSalt = upgraded.salt;
      }
      await store.updateCustomer(customer.id, loginPatch);
      await audit("login_success", email, input.ip);

      return {
        status: 200,
        body: { success: true, customer: toPublicUser(customer, piiKeys) },
        session: openSession(customer),
      };
    },

    async forgotPassword(input: EmailOnlyInput): Promise<AuthResult> {
      const limited = await hit("forgot", input.ip);
      if (limited) return limited;
      if (!(await passCaptcha(input, "forgot", input.ip))) return captchaFailure();

      const email = normalizeEmail(input.email);
      if (!email) return fail(400, "Lütfen geçerli bir e-posta adresi giriniz.");

      const customer = await store.findCustomerByEmail(email);
      if (customer && customer.emailVerifiedAt) {
        try {
          await sendOtp(customer, "reset_password");
        } catch {
          await audit("mail_failed", email, input.ip, { template: "reset_password" });
          return fail(503, "Şifre sıfırlama e-postası gönderilemedi. Lütfen birkaç dakika sonra tekrar deneyiniz.");
        }
        await audit("password_reset_requested", email, input.ip);
      }
      return genericSent("Bu e-posta adresiyle kayıtlı bir hesap varsa şifre sıfırlama kodu gönderildi.");
    },

    async resetPassword(input: ResetPasswordInput): Promise<AuthResult> {
      const email = normalizeEmail(input.email);
      if (!email) return fail(400, "Lütfen geçerli bir e-posta adresi giriniz.");

      const emailKey = `reset:email:${email}`;
      const ipKey = `reset:ip:${input.ip}`;
      const locked = await activeLock([emailKey, ipKey]);
      if (locked) return lockedResult(locked);

      const passwordError = validatePassword(input.newPassword);
      if (passwordError) return fail(400, passwordError);
      if (input.newPassword !== input.newPasswordConfirm) return fail(400, "Yeni şifreler eşleşmiyor.");
      const newPassword = input.newPassword as string;

      const customer = await store.findCustomerByEmail(email);
      const valid = customer && customer.emailVerifiedAt ? await checkOtp(email, "reset_password", input.code) : false;

      if (!customer || !valid) {
        await store.registerFailure(emailKey, AUTH_LIMITS.verifyMaxFailures, AUTH_LIMITS.verifyWindowSeconds, AUTH_LIMITS.verifyLockSeconds);
        await store.registerFailure(ipKey, AUTH_LIMITS.verifyMaxFailures * 3, AUTH_LIMITS.verifyWindowSeconds, AUTH_LIMITS.verifyLockSeconds);
        await audit("password_reset_failed", email, input.ip);
        return fail(400, "Doğrulama kodu hatalı veya süresi dolmuş.");
      }

      const { salt, hash } = await hashPassword(newPassword);
      await store.updateCustomer(customer.id, { passwordHash: hash, passwordSalt: salt });
      await store.bumpTokenVersion(customer.id);
      await store.clearThrottle(emailKey);
      await store.clearThrottle(`login:email:${email}`);
      await audit("password_reset_completed", email, input.ip);

      try {
        await mailer.send(passwordChangedEmail(email, customer.fullName));
      } catch {
        await audit("mail_failed", email, input.ip, { template: "password_changed" });
      }

      return {
        status: 200,
        body: { success: true, message: "Şifreniz güncellendi. Yeni şifrenizle giriş yapabilirsiniz." },
        clearSession: true,
      };
    },

    async me(token: string | undefined | null): Promise<AuthResult> {
      const auth = await authenticate(token);
      if (!auth) return { status: 401, body: { authenticated: false, customer: null }, clearSession: !!token };

      const remaining = auth.claims.exp - now();
      return {
        status: 200,
        body: { authenticated: true, customer: toPublicUser(auth.customer, piiKeys) },
        session: remaining < AUTH_LIMITS.sessionTtlMs / 2 ? openSession(auth.customer, auth.claims.iat) : null,
      };
    },

    async logout(token: string | undefined | null, ip: string): Promise<AuthResult> {
      const claims = token ? verifySessionToken(keys.session, token, now()) : null;
      if (claims) {
        const customer = await store.findCustomerById(claims.sub);
        if (customer) {
          await store.bumpTokenVersion(customer.id);
          await audit("logout", customer.email, ip);
        }
      }
      return { status: 200, body: { success: true }, clearSession: true };
    },

    async saveAddress(token: string | undefined | null, raw: Record<string, unknown>): Promise<AuthResult> {
      const auth = await authenticate(token);
      if (!auth) return { status: 401, body: { success: false, error: "Oturum açmanız gerekiyor." }, clearSession: !!token };

      const phone = cleanText(raw.phone, 20);
      // A masked TCKN is the value echoed back from the account page; it must not overwrite the stored one.
      const identityMasked = typeof raw.identityNumber === "string" && raw.identityNumber.includes("*");
      const rawIdentityNumber =
        typeof raw.identityNumber === "string" && !identityMasked
          ? raw.identityNumber.replace(/\D/g, "").slice(0, 11)
          : "";
      const encryptedIdentityNumber = rawIdentityNumber
        ? encryptSensitiveField(rawIdentityNumber, piiKeys.secret)
        : "";
      const rawFullName = cleanText(raw.fullName, 80);
      const updatedFullName = rawFullName && rawFullName.length >= 2 ? rawFullName : auth.customer.fullName;

      const address: CustomerAddress = {
        fullName: updatedFullName,
        phone,
        email: auth.customer.email,
        ...(encryptedIdentityNumber ? { encryptedIdentityNumber } : {}),
        city: cleanText(raw.city, 60),
        district: cleanText(raw.district, 60),
        address: cleanText(raw.address, 300),
        postalCode: cleanText(raw.postalCode, 10),
        orderNote: cleanText(raw.orderNote, 300),
      };

      if (!address.fullName || !address.city || !address.district || !address.address) {
        return fail(400, "Adres bilgileri eksik.");
      }
      if (!/^[0-9+\s()-]{10,20}$/.test(phone)) return fail(400, "Geçerli bir telefon numarası giriniz.");

      // No new TCKN was typed (masked echo or an empty field): keep the stored one, from the edited entry first.
      // A TCKN belongs to the person, so any saved entry that holds one is a valid source.
      if (!rawIdentityNumber) {
        const matched = auth.customer.savedAddresses.filter(
          (item) => item.address === address.address && item.district === address.district && item.city === address.city
        );
        const source = [...matched, ...auth.customer.savedAddresses].find(
          (item) => item.encryptedIdentityNumber || item.identityNumber
        );
        if (source?.encryptedIdentityNumber) {
          address.encryptedIdentityNumber = source.encryptedIdentityNumber;
        } else if (source?.identityNumber) {
          // Legacy plaintext entries are re-encrypted, so they are not dropped on save.
          const legacyDigits = source.identityNumber.replace(/\D/g, "").slice(0, 11);
          if (legacyDigits) address.encryptedIdentityNumber = encryptSensitiveField(legacyDigits, piiKeys.secret);
        }
      }

      const existing = auth.customer.savedAddresses.filter(
        (item) => !(item.address === address.address && item.district === address.district && item.city === address.city)
      );
      const savedAddresses = [address, ...existing].slice(0, 5);
      await store.updateCustomer(auth.customer.id, { fullName: updatedFullName, savedAddresses });

      const updatedCustomer: CustomerRecord = {
        ...auth.customer,
        fullName: updatedFullName,
        savedAddresses,
      };

      return {
        status: 200,
        body: { success: true, customer: toPublicUser(updatedCustomer, piiKeys) },
      };
    },

    async deleteAccount(
      token: string | undefined | null,
      input: { password?: unknown; ip: string }
    ): Promise<AuthResult> {
      const auth = await authenticate(token);
      if (!auth) {
        return {
          status: 401,
          body: { success: false, error: "Hesap silme işlemi için oturum açmanız gerekiyor." },
          clearSession: !!token,
        };
      }

      const password = typeof input.password === "string" ? input.password : "";
      if (!password) {
        return fail(400, "KVKK hesap silme onayı için mevcut şifrenizi girmelisiniz.");
      }

      // Same login throttle as sign-in, so a stolen session cannot brute-force the password here.
      const emailKey = `login:email:${auth.customer.email}`;
      const ipKey = `login:ip:${input.ip}`;
      const locked = await activeLock([emailKey, ipKey]);
      if (locked) return lockedResult(locked);

      const passwordOk = await verifyPassword(
        password,
        auth.customer.passwordSalt,
        auth.customer.passwordHash
      );
      if (!passwordOk) {
        const emailState = await store.registerFailure(
          emailKey,
          AUTH_LIMITS.loginMaxFailuresPerEmail,
          AUTH_LIMITS.loginWindowSeconds,
          AUTH_LIMITS.loginLockSeconds
        );
        const ipState = await store.registerFailure(
          ipKey,
          AUTH_LIMITS.loginMaxFailuresPerIp,
          AUTH_LIMITS.loginWindowSeconds,
          AUTH_LIMITS.loginLockSeconds
        );
        await audit("kvkk_delete_wrong_password", auth.customer.email, input.ip);
        const lockedUntil = Math.max(emailState.lockedUntil ?? 0, ipState.lockedUntil ?? 0);
        if (lockedUntil > now()) return lockedResult(lockedUntil);
        return fail(401, "Girdiğiniz şifre hatalı.");
      }

      const customerId = auth.customer.id;
      const customerEmail = auth.customer.email;

      // Orders first: if this step fails the account is still intact, and a retry finds the same orders.
      try {
        if (deps.onAccountAnonymized) await deps.onAccountAnonymized(customerId, customerEmail);
        await store.anonymizeCustomer(customerId, customerEmail);
      } catch {
        await audit("kvkk_account_anonymize_failed", null, input.ip);
        return fail(500, "Hesabınız silinemedi. Lütfen daha sonra tekrar deneyiniz.");
      }
      // Written without the address: the erased email must not reappear in the audit trail.
      await audit("kvkk_account_anonymized", null, input.ip);

      return {
        status: 200,
        body: {
          success: true,
          message: "Hesabınız kalıcı olarak silindi ve kişisel verileriniz KVKK kapsamında anonimleştirildi.",
        },
        clearSession: true,
      };
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
