/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from "node:crypto";
import tls from "node:tls";
import { firestoreSetDoc, isFirestoreConfigured } from "../firestore-rest.ts";
import type { MailMessage, Mailer } from "./types.ts";

export function computeMailRelaySignature(to: string, subject: string, text: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(`${to}|${subject}|${text}`).digest("hex");
}

export function isLiveEmailProviderConfigured(): boolean {
  const hasResend = Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim().length > 0);
  const hasSmtp = Boolean(
    process.env.SMTP_USER &&
      process.env.SMTP_USER.trim().length > 0 &&
      process.env.SMTP_PASS &&
      process.env.SMTP_PASS.trim().length > 0
  );
  return hasResend || hasSmtp;
}

function encodeMimeHeader(value: string): string {
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

function buildMimeMessage(params: {
  fromName: string;
  fromEmail: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): string {
  const boundary = `mb_boundary_${Date.now().toString(36)}`;
  const lines = [
    `From: ${encodeMimeHeader(params.fromName)} <${params.fromEmail}>`,
    `To: <${params.to}>`,
    `Subject: ${encodeMimeHeader(params.subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(params.text, "utf8").toString("base64"),
    "",
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(params.html, "utf8").toString("base64"),
    "",
    `--${boundary}--`,
    "",
  ];
  return lines.join("\r\n");
}

async function sendViaSmtpTls(params: {
  host: string;
  port: number;
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<void> {
  return new Promise((resolve, reject) => {
    const socket = tls.connect(
      {
        host: params.host,
        port: params.port,
        servername: params.host,
        rejectUnauthorized: true,
      },
      () => {}
    );

    socket.setTimeout(12000);
    let buffer = "";
    let step = 0;

    const fail = (err: Error) => {
      try {
        socket.destroy();
      } catch {}
      reject(err);
    };

    const sendLine = (line: string) => {
      socket.write(`${line}\r\n`);
    };

    const advance = (code: number, fullResponse: string) => {
      if (step === 0) {
        if (code !== 220) return fail(new Error(`SMTP_GREETING_${code}`));
        step = 1;
        sendLine("EHLO missbetyy.com");
      } else if (step === 1) {
        if (code !== 250) return fail(new Error(`SMTP_EHLO_${code}`));
        step = 2;
        const authToken = Buffer.from(`\u0000${params.user}\u0000${params.pass}`, "utf8").toString("base64");
        sendLine(`AUTH PLAIN ${authToken}`);
      } else if (step === 2) {
        if (code !== 235) return fail(new Error(`SMTP_AUTH_${code}_${fullResponse.trim()}`));
        step = 3;
        sendLine(`MAIL FROM:<${params.fromEmail}>`);
      } else if (step === 3) {
        if (code !== 250) return fail(new Error(`SMTP_MAIL_FROM_${code}`));
        step = 4;
        sendLine(`RCPT TO:<${params.to}>`);
      } else if (step === 4) {
        if (code !== 250 && code !== 251) return fail(new Error(`SMTP_RCPT_TO_${code}`));
        step = 5;
        sendLine("DATA");
      } else if (step === 5) {
        if (code !== 354) return fail(new Error(`SMTP_DATA_${code}`));
        step = 6;
        const mime = buildMimeMessage(params).replace(/\r\n\./g, "\r\n..");
        socket.write(`${mime}\r\n.\r\n`);
      } else if (step === 6) {
        if (code !== 250) return fail(new Error(`SMTP_SEND_${code}`));
        step = 7;
        sendLine("QUIT");
        socket.end();
        resolve();
      }
    };

    socket.on("data", (chunk: Buffer) => {
      buffer += chunk.toString("utf8");
      const lines = buffer.split("\r\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (line.length < 3) continue;
        const code = Number(line.slice(0, 3));
        const separator = line[3];
        if (separator === " " || separator === undefined) {
          advance(code, line);
        }
      }
    });

    socket.on("timeout", () => fail(new Error("SMTP_TIMEOUT")));
    socket.on("error", (err) => fail(err));
  });
}

export class ProductionMailer implements Mailer {
  async send(message: MailMessage, options?: { skipRelay?: boolean }): Promise<void> {
    const normalizedTo = message.to.trim().toLowerCase();

    const codeMatch = message.text.match(/\b(\d{6})\b/);
    if (isFirestoreConfigured()) {
      try {
        await firestoreSetDoc("misbetyy_mail_outbox", `outbox_${normalizedTo.replace(/[^a-z0-9]/g, "_")}`, {
          to: normalizedTo,
          subject: message.subject,
          code: codeMatch ? codeMatch[1] : null,
          sentAt: Date.now(),
        });
      } catch {}
    }

    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASS?.trim().replace(/\s+/g, "");
    if (smtpUser && smtpPass) {
      const smtpHost = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
      const smtpPort = Number(process.env.SMTP_PORT || "465");
      const fromName = process.env.MAIL_FROM_NAME?.trim() || "Miss Betyy Butik";
      const fromEmail = process.env.MAIL_FROM_EMAIL?.trim() || smtpUser;

      try {
        await sendViaSmtpTls({
          host: smtpHost,
          port: smtpPort,
          user: smtpUser,
          pass: smtpPass,
          fromName,
          fromEmail,
          to: normalizedTo,
          subject: message.subject,
          text: message.text,
          html: message.html,
        });
        return;
      } catch (smtpError) {
        if (options?.skipRelay) {
          throw smtpError;
        }
        const signature = computeMailRelaySignature(normalizedTo, message.subject, message.text, smtpPass);
        const relayUrl = process.env.MAIL_RELAY_URL?.trim() || "https://missbetyy.com/api/auth/otp";
        const relayRes = await fetch(relayUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "relay_mail",
            to: normalizedTo,
            subject: message.subject,
            text: message.text,
            html: message.html,
            signature,
          }),
        });
        if (!relayRes.ok) {
          throw smtpError;
        }
        return;
      }
    }

    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (resendKey) {
      const fromAddress = process.env.MAIL_FROM?.trim() || "Miss Betyy Butik <bildirim@missbetyy.com>";
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [normalizedTo],
          subject: message.subject,
          text: message.text,
          html: message.html,
        }),
      });

      if (!response.ok) {
        throw new Error(`RESEND_HTTP_${response.status}`);
      }
      return;
    }

    throw new Error("MAIL_PROVIDER_NOT_CONFIGURED");
  }
}
