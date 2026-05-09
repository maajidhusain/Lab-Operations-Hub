import crypto from "crypto";
import type { Request, Response, NextFunction } from "express";

const CSRF_HEADER = "x-csrf-token";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function ensureCsrfToken(req: Request): string {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString("hex");
  }
  return req.session.csrfToken;
}

export function csrfProtection(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const sessionToken = req.session.csrfToken;
  if (!sessionToken) {
    res.status(403).json({ error: "CSRF token missing — please reload the page." });
    return;
  }

  const requestToken = req.headers[CSRF_HEADER];
  if (!requestToken || requestToken !== sessionToken) {
    res.status(403).json({ error: "Invalid CSRF token." });
    return;
  }

  next();
}
