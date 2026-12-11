import type { NextFunction, Request, Response } from "express";
import { moduleLogger } from "../util/logger";

const webAccessLogger = moduleLogger("middleware/webAccess", {
  devOnly: false,
});

const DEFAULT_PROD_ORIGINS = [
  "https://stephenparsons.dev",
  "https://www.stephenparsons.dev",
] as const;

const DEFAULT_DEV_ORIGINS = [
  ...DEFAULT_PROD_ORIGINS,
  "http://localhost:5173",
  "http://127.0.0.1:5173",
] as const;

function parseAllowedOrigins(): ReadonlySet<string> {
  const raw = process.env.WEB_ALLOWED_ORIGINS?.trim();
  if (raw) {
    const origins = raw
      .split(",")
      .map((origin) => origin.trim().replace(/\/$/, ""))
      .filter((origin) => origin.length > 0);
    return new Set(origins);
  }
  if (process.env.NODE_ENV !== "production") {
    return new Set(DEFAULT_DEV_ORIGINS);
  }
  return new Set(DEFAULT_PROD_ORIGINS);
}

const allowedOrigins: ReadonlySet<string> = parseAllowedOrigins();

const DISALLOWED_NON_BROWSER_UA =
  /\b(curl|wget|postmanruntime|insomnia|httpie|python-requests|python-urllib|aiohttp|node-fetch|undici|axios|got|okhttp|cfnetwork|dalvik|expo|reactnative|go-http-client|java\/|libwww-perl|ruby|php|bot|crawler|spider|scraper|headlesschrome|phantomjs|puppeteer|playwright|selenium)\b/i;

const DISALLOWED_MOBILE_TABLET_UA =
  /\b(iphone|ipad|ipod|android|mobile|tablet|crios|fxios|edgios|opios|opera mini|iemobile|windows phone|blackberry|bb10|kindle|silk|playbook|webos|bada|tizen)\b/i;

const DESKTOP_BROWSER_ENGINE_UA =
  /Mozilla\/5\.0\s*\([^)]*\).*(Chrome\/|Firefox\/|Safari\/|Edg\/|OPR\/)/i;

export function isAllowedWebOrigin(origin: string | undefined): boolean {
  if (!origin) {
    return false;
  }
  const normalized = origin.trim().replace(/\/$/, "");
  return allowedOrigins.has(normalized);
}

export function isDesktopWebBrowser(userAgent: string | undefined): boolean {
  if (!userAgent) {
    return false;
  }
  const trimmed = userAgent.trim();
  if (trimmed.length === 0) {
    return false;
  }
  if (DISALLOWED_NON_BROWSER_UA.test(trimmed)) {
    return false;
  }
  if (DISALLOWED_MOBILE_TABLET_UA.test(trimmed)) {
    return false;
  }
  return DESKTOP_BROWSER_ENGINE_UA.test(trimmed);
}

export function requireDesktopWebClient(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const origin = req.headers.origin;
  const userAgent = req.headers["user-agent"];

  if (!isAllowedWebOrigin(origin)) {
    webAccessLogger.warn("Blocked request with disallowed origin:", origin);
    res.status(403).json({ error: "Forbidden origin" });
    return;
  }

  if (!isDesktopWebBrowser(userAgent)) {
    webAccessLogger.warn(
      "Blocked request with unsupported User-Agent:",
      userAgent,
    );
    res.status(403).json({ error: "Desktop web browser required" });
    return;
  }

  next();
}
