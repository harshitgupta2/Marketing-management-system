import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { HttpError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { serializeUser } from "../lib/serializers.js";

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.edmo_session;
    if (!token) throw new HttpError(401, "Authentication required");
    const payload = jwt.verify(token, env.jwtSecret);
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.tokenVersion !== payload.tokenVersion) {
      throw new HttpError(401, "Authentication required");
    }
    req.user = serializeUser(user);
    return next();
  } catch (error) {
    if (error instanceof HttpError) return next(error);
    return next(new HttpError(401, "Authentication required"));
  }
}

export function requireMarketing(req, res, next) {
  if (req.user?.role !== "MARKETING_USER") {
    return next(new HttpError(403, "You do not have access to campaign planning."));
  }
  return next();
}
