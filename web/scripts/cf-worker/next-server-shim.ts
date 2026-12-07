/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

export interface CookieOptions {
  name?: string;
  value?: string;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: "strict" | "lax" | "none" | "Strict" | "Lax" | "None";
  path?: string;
  maxAge?: number;
}

function parseCookieHeader(cookieHeader: string | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        map.set(k, decodeURIComponent(v));
      } catch {
        map.set(k, v);
      }
    }
  }
  return map;
}

function serializeSetCookie(name: string, value: string, opts: CookieOptions = {}): string {
  const segments = [`${name}=${encodeURIComponent(value)}`];
  segments.push(`Path=${opts.path || "/"}`);
  if (typeof opts.maxAge === "number") {
    segments.push(`Max-Age=${Math.floor(opts.maxAge)}`);
  }
  if (opts.httpOnly) {
    segments.push("HttpOnly");
  }
  if (opts.secure) {
    segments.push("Secure");
  }
  if (opts.sameSite) {
    const capitalized =
      opts.sameSite.charAt(0).toUpperCase() + opts.sameSite.slice(1).toLowerCase();
    segments.push(`SameSite=${capitalized}`);
  }
  return segments.join("; ");
}

export class NextRequest extends Request {
  public readonly nextUrl: URL;
  public readonly cookies: {
    get: (name: string) => { name: string; value: string } | undefined;
  };

  constructor(input: RequestInfo | URL, init?: RequestInit) {
    super(input, init);
    this.nextUrl = new URL(this.url);
    const parsedCookies = parseCookieHeader(this.headers.get("cookie"));
    this.cookies = {
      get(name: string) {
        const val = parsedCookies.get(name);
        return val !== undefined ? { name, value: val } : undefined;
      },
    };
  }
}

export class NextResponse extends Response {
  public readonly cookies: {
    set: (
      nameOrOpts: string | CookieOptions,
      value?: string,
      options?: CookieOptions
    ) => void;
  };

  constructor(body?: BodyInit | null, init?: ResponseInit) {
    const mutableHeaders = new Headers(init?.headers);
    super(body, { ...init, headers: mutableHeaders });
    const self = this;
    this.cookies = {
      set(
        nameOrOpts: string | CookieOptions,
        value?: string,
        options?: CookieOptions
      ) {
        let cookieName = "";
        let cookieValue = "";
        let cookieOpts: CookieOptions = {};
        if (typeof nameOrOpts === "string") {
          cookieName = nameOrOpts;
          cookieValue = value ?? "";
          cookieOpts = options ?? {};
        } else {
          cookieName = nameOrOpts.name || "";
          cookieValue = nameOrOpts.value || "";
          cookieOpts = nameOrOpts;
        }
        if (cookieName) {
          self.headers.append(
            "Set-Cookie",
            serializeSetCookie(cookieName, cookieValue, cookieOpts)
          );
        }
      },
    };
  }

  static json(data: unknown, init?: ResponseInit): NextResponse {
    const headers = new Headers(init?.headers);
    if (!headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json; charset=utf-8");
    }
    return new NextResponse(JSON.stringify(data), {
      ...init,
      headers,
    });
  }

  static redirect(url: string | URL, status: number = 307): NextResponse {
    return new NextResponse(null, {
      status,
      headers: {
        Location: String(url),
      },
    });
  }

  static next(): NextResponse {
    return new NextResponse(null, { status: 200 });
  }
}
