import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireAuth } from "../middleware/auth.js";
import { csrfProtection } from "../middleware/csrf.js";
import { loginRateLimit } from "../middleware/rateLimit.js";
import { validate } from "../middleware/validate.js";
import { loginSchema } from "../validators/schemas.js";
import { login, logout, me } from "../controllers/authController.js";

export const authRouter = Router();

authRouter.post("/login", loginRateLimit, validate(loginSchema), asyncHandler(login));
authRouter.post("/logout", requireAuth, csrfProtection, asyncHandler(logout));
authRouter.get("/me", requireAuth, asyncHandler(me));
