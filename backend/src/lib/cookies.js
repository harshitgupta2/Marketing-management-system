import crypto from "crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

function cookieBase() {
  return {
    sameSite: "lax",
    secure: env.nodeEnv === "production",
    path: "/",
  };
}

export function setAuthCookies(res, token, csrfToken) {
  const base = cookieBase();
  res.cookie("edmo_session", token, { ...base, httpOnly: true, maxAge: 8 * 60 * 60 * 1000 });
  res.cookie("edmo_csrf", csrfToken, { ...base, httpOnly: false, maxAge: 8 * 60 * 60 * 1000 });
}

export function clearAuthCookies(res) {
  const base = cookieBase();
  res.clearCookie("edmo_session", { ...base, httpOnly: true });
  res.clearCookie("edmo_csrf", { ...base, httpOnly: false });
}

export function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, tokenVersion: user.tokenVersion },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn },
  );
}

export function createCsrfToken() {
  return crypto.randomBytes(32).toString("hex");
}
