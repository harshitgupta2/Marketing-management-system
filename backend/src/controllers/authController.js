import { serializeUser } from "../lib/serializers.js";
import { authenticate, invalidateSession } from "../services/authService.js";
import { clearAuthCookies, createCsrfToken, setAuthCookies, signToken } from "../lib/cookies.js";

export async function login(req, res) {
  const { email, password } = req.validated.body;
  const user = await authenticate(email, password);
  setAuthCookies(res, signToken(user), createCsrfToken());
  res.json({ user: serializeUser(user) });
}

export async function logout(req, res) {
  await invalidateSession(req.user.id);
  clearAuthCookies(res);
  res.json({ message: "Signed out" });
}

export async function me(req, res) {
  res.json({ user: req.user });
}
