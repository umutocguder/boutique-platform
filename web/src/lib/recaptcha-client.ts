/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

declare global {
  interface Window {
    grecaptcha?: {
      ready: (callback: () => void) => void;
      execute: (siteKey: string, options: { action: string }) => Promise<string>;
    };
  }
}

export async function executeRecaptcha(action: string): Promise<string | null> {
  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY?.trim();
  if (!siteKey || typeof window === "undefined") {
    return null;
  }

  return new Promise((resolve) => {
    try {
      if (!window.grecaptcha) {
        let attempts = 0;
        const interval = setInterval(() => {
          attempts += 1;
          if (window.grecaptcha) {
            clearInterval(interval);
            window.grecaptcha.ready(async () => {
              try {
                const token = await window.grecaptcha!.execute(siteKey, { action });
                resolve(token);
              } catch (err) {
                console.warn("[reCAPTCHA] execute failed:", err);
                resolve(null);
              }
            });
          } else if (attempts > 20) {
            clearInterval(interval);
            console.warn("[reCAPTCHA] grecaptcha script not available after timeout.");
            resolve(null);
          }
        }, 100);
        return;
      }

      window.grecaptcha.ready(async () => {
        try {
          const token = await window.grecaptcha!.execute(siteKey, { action });
          resolve(token);
        } catch (err) {
          console.warn("[reCAPTCHA] execute failed:", err);
          resolve(null);
        }
      });
    } catch (err) {
      console.warn("[reCAPTCHA] unexpected execution error:", err);
      resolve(null);
    }
  });
}
