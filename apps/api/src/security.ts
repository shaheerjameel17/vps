import type { Config } from "@vps/server-platform/kernel";
import type { MiddlewareHandler } from "hono";

/**
 * ARC-007 §5: one place for the headers of the API and the web app. Scripts come from our own
 * files only. Styles may also be set on an element, which the design system does to place
 * menus and overlays.
 */
const contentSecurityPolicy = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "style-src-attr 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

export function secureHeaders(config: Config): MiddlewareHandler {
  const isHttps = config.baseUrl.startsWith("https://");
  return async (context, next) => {
    await next();
    context.header("Content-Security-Policy", contentSecurityPolicy);
    context.header("X-Content-Type-Options", "nosniff");
    context.header("Referrer-Policy", "strict-origin-when-cross-origin");
    context.header("Cross-Origin-Opener-Policy", "same-origin");
    context.header("Cross-Origin-Resource-Policy", "same-origin");
    context.header(
      "Permissions-Policy",
      "camera=(), geolocation=(), microphone=(), payment=(), usb=()",
    );
    // Staging is on a public address, and no search engine should list it.
    if (config.mode === "staging") context.header("X-Robots-Tag", "noindex");
    if (isHttps) {
      context.header("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
  };
}
