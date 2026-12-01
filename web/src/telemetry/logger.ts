/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

// Console only: on the server this lands in Cloudflare Workers Logs, in the browser in the visitor's own devtools.
// No remote sink, so IPs and admin actions never leave the platform (KVKK).

export interface LogEntry {
  timestamp: string;
  level: string;
  appName: string;
  appVersion: string;
  message: string;
  context: Record<string, unknown>;
}

const SENSITIVE_KEY_PATTERNS = [
  /pass(word)?/i,
  /token/i,
  /secret/i,
  /auth(orization)?/i,
  /api[_-]?key/i,
  /card[_-]?number/i,
  /credit[_-]?card/i,
  /cvv/i,
  /cvc/i,
  /pin/i,
  /tckn/i
];

const TCKN_REGEX = /\b[1-9]\d{10}\b/g;
const CREDIT_CARD_REGEX = /\b(?:\d{4}[ -]?){3}\d{4}\b/g;
const BEARER_REGEX = /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi;

export function scrubSensitiveData(value: unknown): unknown {
  if (value === null || value === undefined) return value;

  if (typeof value === 'string') {
    return value
      .replace(BEARER_REGEX, 'Bearer ***REDACTED***')
      .replace(CREDIT_CARD_REGEX, '***CARD_REDACTED***')
      .replace(TCKN_REGEX, '***TCKN_REDACTED***');
  }

  if (Array.isArray(value)) {
    return value.map((item) => scrubSensitiveData(item));
  }

  if (typeof value === 'object') {
    const scrubbed: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const isSensitiveKey = SENSITIVE_KEY_PATTERNS.some((pat) => pat.test(k));
      if (isSensitiveKey) {
        scrubbed[k] = '***REDACTED***';
      } else {
        scrubbed[k] = scrubSensitiveData(v);
      }
    }
    return scrubbed;
  }

  return value;
}

function writeToConsole(entry: LogEntry): void {
  const line = `[${entry.level}] ${entry.message}`;
  if (entry.level === 'ERROR' || entry.level === 'CRASH') console.error(line, entry.context);
  else if (entry.level === 'WARN') console.warn(line, entry.context);
  else console.log(line, entry.context);
}

export class TelemetryLogger {
  public appName: string;
  public appVersion: string;
  public localKey: string;
  public maxLocalLogs: number;
  public inMemoryBuffer: LogEntry[];
  public autoCapture: boolean;

  constructor(config: {
    appName?: string;
    appVersion?: string;
    localKey?: string;
    maxLocalLogs?: number;
    autoCapture?: boolean;
  } = {}) {
    this.appName = config.appName || 'boutique-platform';
    this.appVersion = config.appVersion || '1.0.0';
    this.localKey = config.localKey || `${this.appName}_telemetry_logs`;
    this.maxLocalLogs = config.maxLocalLogs || 100;
    this.inMemoryBuffer = [];
    this.autoCapture = config.autoCapture !== false;

    if (this.autoCapture && typeof window !== 'undefined') {
      this.attachGlobalListeners();
    }
  }

  private attachGlobalListeners(): void {
    try {
      window.addEventListener('error', (event) => {
        this.error(event.message || 'Window error', {
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno,
          stack: event.error?.stack
        });
      });

      window.addEventListener('unhandledrejection', (event) => {
        this.crash(event.reason?.message || 'Unhandled Promise Rejection', {
          stack: event.reason?.stack
        });
      });
    } catch (_) {}
  }

  public log(level: string, message: unknown, context: Record<string, unknown> = {}): LogEntry | null {
    try {
      const scrubbedContext = (scrubSensitiveData(context || {}) as Record<string, unknown>) || {};
      const rawMessage = typeof message === 'string' ? message : ((message as Error)?.message || JSON.stringify(message));
      const scrubbedMessage = String(scrubSensitiveData(rawMessage) || '');

      const entry: LogEntry = {
        timestamp: new Date().toISOString(),
        level: (level || 'INFO').toUpperCase(),
        appName: this.appName,
        appVersion: this.appVersion,
        message: scrubbedMessage,
        context: scrubbedContext
      };

      this.inMemoryBuffer.push(entry);
      if (this.inMemoryBuffer.length > this.maxLocalLogs) {
        this.inMemoryBuffer.shift();
      }

      if (typeof localStorage !== 'undefined') {
        try {
          const stored = JSON.parse(localStorage.getItem(this.localKey) || '[]');
          stored.push(entry);
          if (stored.length > this.maxLocalLogs) {
            stored.shift();
          }
          localStorage.setItem(this.localKey, JSON.stringify(stored));
        } catch (_) {}
      }

      writeToConsole(entry);

      return entry;
    } catch (_) {
      return null;
    }
  }

  public debug(msg: unknown, ctx?: Record<string, unknown>) { return this.log('DEBUG', msg, ctx); }
  public info(msg: unknown, ctx?: Record<string, unknown>) { return this.log('INFO', msg, ctx); }
  public warn(msg: unknown, ctx?: Record<string, unknown>) { return this.log('WARN', msg, ctx); }
  public error(msg: unknown, ctx?: Record<string, unknown>) { return this.log('ERROR', msg, ctx); }
  public crash(msg: unknown, ctx?: Record<string, unknown>) { return this.log('CRASH', msg, ctx); }
  public security(event: unknown, ctx?: Record<string, unknown>) { return this.log('SECURITY', event, ctx); }
  public telemetry(event: unknown, ctx?: Record<string, unknown>) { return this.log('TELEMETRY', event, ctx); }
  public visitor(event: unknown, ctx?: Record<string, unknown>) { return this.log('VISITOR', event, ctx); }
  public performance(metric: string, durationMs: number, ctx: Record<string, unknown> = {}) {
    return this.log('PERF', `Metric: ${metric} - ${durationMs}ms`, { metric, durationMs, ...ctx });
  }

  public trackPageView(page: string, meta: Record<string, unknown> = {}): LogEntry | null {
    return this.info(`Page view: ${page}`, { event: 'PAGE_VIEW', page, ...meta });
  }

  public trackSearch(query: string, resultCount = 0): LogEntry | null {
    return this.info(`Search query: ${query}`, { event: 'SEARCH_QUERY', query, resultCount });
  }

  public trackShopierRedirect(productId: string, shopierUrl: string, price: number): LogEntry | null {
    return this.info(`Shopier redirect: ${productId}`, { event: 'SHOPIER_REDIRECT', productId, shopierUrl, price });
  }

  public trackProductView(productId: string, title: string, price: number): LogEntry | null {
    return this.info(`Product view: ${title}`, { event: 'PRODUCT_VIEW', productId, title, price });
  }

  public trackCategoryFilter(categoryId: string): LogEntry | null {
    return this.info(`Category filter: ${categoryId}`, { event: 'CATEGORY_FILTER', categoryId });
  }

  public trackWhatsAppClick(productId: string, meta: Record<string, unknown> = {}): LogEntry | null {
    return this.info(`WhatsApp order click: ${productId}`, { event: 'WHATSAPP_CLICK', productId, ...meta });
  }

  public trackAdminAction(action: string, meta: Record<string, unknown> = {}): LogEntry | null {
    return this.security(`Admin action: ${action}`, { event: 'ADMIN_ACTION', action, ...meta });
  }

  public trackSecurityIncident(incident: {
    type: string;
    ip: string;
    retryAfterSeconds?: number;
    attempt?: number;
    details?: string;
  }): LogEntry | null {
    return this.security(`Security incident: ${incident.type}`, { ...incident });
  }

  public getRecentLogs(limit = 50): LogEntry[] {
    try {
      if (typeof localStorage !== 'undefined') {
        const stored = JSON.parse(localStorage.getItem(this.localKey) || '[]');
        if (stored.length > 0) return stored.slice(-limit);
      }
      return this.inMemoryBuffer.slice(-limit);
    } catch (_) {
      return this.inMemoryBuffer.slice(-limit);
    }
  }

  public exportLogsAsJson(): string {
    try {
      const logs = this.getRecentLogs(100);
      return JSON.stringify(logs, null, 2);
    } catch (_) {
      return '[]';
    }
  }

  public clearLogs(): void {
    try {
      this.inMemoryBuffer = [];
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(this.localKey);
      }
    } catch (_) {}
  }
}

export const logger = new TelemetryLogger();
