import { HttpError } from "../lib/errors.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  const header = req.get("X-CSRF-Token");
  const cookie = req.cookies?.edmo_csrf;
  if (!header || !cookie || header !== cookie) {
    return next(new HttpError(403, "Invalid CSRF token"));
  }
  return next();
}
