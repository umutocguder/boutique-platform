/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import crypto from "node:crypto";
import tls from "node:tls";
import { getD1Database, getEnv, isCloudflareWorkerRuntime, isProductionEnvironment } from "../runtime-env.ts";
import { randomId } from "./crypto.ts";
import type { MailMessage, Mailer } from "./types.ts";

export const MAIL_RELAY_MAX_SKEW_MS = 5 * 60 * 1000;

// Every field that shapes the message is signed, with a timestamp so captured requests expire.
export function computeMailRelaySignature(
  to: string,
  subject: string,
  text: string,
  html: string,
  timestamp: number,
  secret: string
): string {
  return crypto.createHmac("sha256", secret).update(JSON.stringify([timestamp, to, subject, text, html])).digest("hex");
}

export function isLiveEmailProviderConfigured(): boolean {
  const hasResend = Boolean(getEnv("RESEND_API_KEY"));
  const hasSmtp = Boolean(getEnv("SMTP_USER") && getEnv("SMTP_PASS"));
  return hasResend || (!isProductionEnvironment() && hasSmtp);
}

function encodeMimeHeader(value: string): string {
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

function containsHeaderControlChars(value: string): boolean {
  return /[\r\n\0]/.test(value);
}

function buildMimeMessage(params: {
  fromName: string;
  fromEmail: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): string {
  if (
    containsHeaderControlChars(params.to) ||
    containsHeaderControlChars(params.fromEmail) ||
    containsHeaderControlChars(params.subject) ||
    containsHeaderControlChars(params.fromName)
  ) {
    throw new Error("INVALID_EMAIL_HEADER");
  }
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

interface SmtpParams {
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
}

export function createSmtpExchangeHandler(
  params: Pick<SmtpParams, "user" | "pass" | "fromName" | "fromEmail" | "to" | "subject" | "text" | "html">,
  callbacks: {
    write: (data: string) => void;
    onDone: () => void;
    onError: (err: Error) => void;
  }
) {
  let buffer = "";
  let step = 0;
  let finished = false;

  const fail = (err: Error) => {
    if (finished) return;
    finished = true;
    callbacks.onError(err);
  };

  const sendLine = (line: string) => {
    callbacks.write(`${line}\r\n`);
  };

  const advance = (code: number, fullResponse: string) => {
    if (finished) return;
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
      callbacks.write(`${mime}\r\n.\r\n`);
    } else if (step === 6) {
      if (code !== 250) return fail(new Error(`SMTP_SEND_${code}`));
      step = 7;
      finished = true;
      sendLine("QUIT");
      callbacks.onDone();
    }
  };

  return {
    feed(chunkText: string) {
      if (finished) return;
      buffer += chunkText;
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
    },
  };
}

async function sendViaSmtpTls(params: SmtpParams): Promise<void> {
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
    const handler = createSmtpExchangeHandler(params, {
      write: (data) => {
        socket.write(data);
      },
      onDone: () => {
        socket.end();
        resolve();
      },
      onError: (err) => {
        try {
          socket.destroy();
        } catch {
          // Ignore socket cleanup failures
        }
        reject(err);
      },
    });

    socket.on("data", (chunk: Buffer) => handler.feed(chunk.toString("utf8")));
    socket.on("timeout", () => {
      try {
        socket.destroy();
      } catch {
        // Ignore
      }
      reject(new Error("SMTP_TIMEOUT"));
    });
    socket.on("error", (err) => {
      try {
        socket.destroy();
      } catch {
        // Ignore
      }
      reject(err);
    });
  });
}

async function sendViaCloudflareSmtpTls(params: SmtpParams): Promise<void> {
  const { connect } = await import("cloudflare:sockets");
  const socket = connect(
    { hostname: params.host, port: params.port },
    { secureTransport: "on" }
  );

  await socket.opened;
  const writer = socket.writable.getWriter();
  const reader = socket.readable.getReader();
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  let writeChain = Promise.resolve();
  let settled = false;

  return await new Promise<void>((resolve, reject) => {
    const closeSocket = () => {
      try {
        writer.releaseLock();
      } catch {}
      void socket.close().catch(() => {});
    };

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      closeSocket();
      reject(err);
    };

    const timer = setTimeout(() => {
      fail(new Error("SMTP_TIMEOUT"));
    }, 12000);

    const handler = createSmtpExchangeHandler(params, {
      write: (data) => {
        writeChain = writeChain.then(() => writer.write(encoder.encode(data))).catch((err) => {
          fail(err instanceof Error ? err : new Error("SMTP_WRITE_FAILED"));
        });
      },
      onDone: () => {
        if (settled) return;
        settled = true;
        void writeChain
          .then(() => writer.close().catch(() => {}))
          .finally(() => {
            clearTimeout(timer);
            closeSocket();
            resolve();
          });
      },
      onError: (err) => fail(err),
    });

    (async () => {
      try {
        while (!settled) {
          const { done, value } = await reader.read();
          if (done) {
            if (!settled) fail(new Error("SMTP_CONNECTION_CLOSED"));
            break;
          }
          if (value) {
            handler.feed(decoder.decode(value, { stream: true }));
          }
        }
      } catch (err) {
        fail(err instanceof Error ? err : new Error("SMTP_READ_FAILED"));
      } finally {
        try {
          reader.releaseLock();
        } catch {}
      }
    })();
  });
}

async function recordOutboxEvent(params: {
  recipient: string;
  subject: string;
  status: "sent" | "failed";
  provider: string;
  errorMessage?: string;
}): Promise<void> {
  try {
    const db = await getD1Database();
    await db
      .prepare(
        `INSERT INTO mail_outbox (id, recipient, subject, status, provider, error_message, sent_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        `mail-${randomId(8)}`,
        params.recipient,
        params.subject,
        params.status,
        params.provider,
        params.errorMessage ?? null,
        Date.now()
      )
      .run();
  } catch (err) {
    console.error("[Mailer] Failed to record outbox audit entry:", err);
  }
}

export class ProductionMailer implements Mailer {
  async send(message: MailMessage, options?: { skipRelay?: boolean }): Promise<void> {
    if (containsHeaderControlChars(message.to) || containsHeaderControlChars(message.subject)) {
      throw new Error("INVALID_EMAIL_HEADER");
    }
    const normalizedTo = message.to.trim().toLowerCase();

    const smtpUser = getEnv("SMTP_USER");
    const smtpPass = getEnv("SMTP_PASS")?.replace(/\s+/g, "");
    const relaySecret = getEnv("MAIL_RELAY_SECRET") || "";
    const externalRelayUrl = getEnv("MAIL_RELAY_URL");
    // Production sends only through Resend (fail closed); Gmail SMTP and the relay are non-production fallbacks.
    const secondaryAllowed = !isProductionEnvironment();
    const hasRelayFallback = Boolean(secondaryAllowed && externalRelayUrl && relaySecret && !options?.skipRelay);
    const hasSmtpFallback = Boolean(secondaryAllowed && smtpUser && smtpPass);
    const hasSecondaryProvider = hasRelayFallback || hasSmtpFallback;

    // 1. Prefer HTTP-based Resend API (works natively in Cloudflare Workers & Node.js)
    const resendKey = getEnv("RESEND_API_KEY");
    if (resendKey) {
      const fromAddress = getEnv("MAIL_FROM") || "Miss Betyy Butik <bildirim@missbetyy.com>";
      let resendErrorMsg: string | null = null;

      try {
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

        if (response.ok) {
          await recordOutboxEvent({
            recipient: normalizedTo,
            subject: message.subject,
            status: "sent",
            provider: "resend",
          });
          return;
        }
        resendErrorMsg = `RESEND_HTTP_${response.status}`;
      } catch (err) {
        resendErrorMsg = err instanceof Error ? err.message : "RESEND_NETWORK_ERROR";
      }

      await recordOutboxEvent({
        recipient: normalizedTo,
        subject: message.subject,
        status: "failed",
        provider: "resend",
        errorMessage: resendErrorMsg,
      });

      if (!hasSecondaryProvider) {
        throw new Error(resendErrorMsg);
      }
      console.warn(
        `[Mailer] Resend delivery failed (${resendErrorMsg}); falling back to secondary provider.`
      );
    }

    // 2. External Mail Relay (for edge workers when an external SMTP relay endpoint is provided)
    if (hasRelayFallback && externalRelayUrl && relaySecret) {
      const timestamp = Date.now();
      const signature = computeMailRelaySignature(
        normalizedTo,
        message.subject,
        message.text,
        message.html,
        timestamp,
        relaySecret
      );
      const relayRes = await fetch(externalRelayUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "relay_mail",
          to: normalizedTo,
          subject: message.subject,
          text: message.text,
          html: message.html,
          timestamp,
          signature,
        }),
      });
      if (!relayRes.ok) {
        await recordOutboxEvent({
          recipient: normalizedTo,
          subject: message.subject,
          status: "failed",
          provider: "relay",
          errorMessage: `RELAY_HTTP_${relayRes.status}`,
        });
        throw new Error(`RELAY_HTTP_${relayRes.status}`);
      }
      await recordOutboxEvent({
        recipient: normalizedTo,
        subject: message.subject,
        status: "sent",
        provider: "relay",
      });
      return;
    }

    // 3. Direct TLS SMTP (Cloudflare Workers cloudflare:sockets or Node.js node:tls)
    if (secondaryAllowed && smtpUser && smtpPass) {
      const smtpHost = getEnv("SMTP_HOST") || "smtp.gmail.com";
      const smtpPort = Number(getEnv("SMTP_PORT") || "465");
      const fromName = getEnv("MAIL_FROM_NAME") || "Miss Betyy Butik";
      const fromEmail = getEnv("MAIL_FROM_EMAIL") || smtpUser;
      const useCloudflareSocket = isCloudflareWorkerRuntime();
      const providerName = useCloudflareSocket ? "cf_smtp_tls" : "smtp_tls";

      try {
        const smtpParams: SmtpParams = {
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
        };
        if (useCloudflareSocket) {
          await sendViaCloudflareSmtpTls(smtpParams);
        } else {
          await sendViaSmtpTls(smtpParams);
        }
        await recordOutboxEvent({
          recipient: normalizedTo,
          subject: message.subject,
          status: "sent",
          provider: providerName,
        });
        return;
      } catch (smtpError) {
        const errMsg = smtpError instanceof Error ? smtpError.message : "SMTP_ERROR";
        await recordOutboxEvent({
          recipient: normalizedTo,
          subject: message.subject,
          status: "failed",
          provider: providerName,
          errorMessage: errMsg,
        });
        throw smtpError;
      }
    }

    await recordOutboxEvent({
      recipient: normalizedTo,
      subject: message.subject,
      status: "failed",
      provider: "none",
      errorMessage: "MAIL_PROVIDER_NOT_CONFIGURED",
    });
    throw new Error("MAIL_PROVIDER_NOT_CONFIGURED");
  }
}
