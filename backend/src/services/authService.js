import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";
import { HttpError } from "../lib/errors.js";

export async function authenticate(email, password) {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user) throw new HttpError(401, "Invalid email or password.");
  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) throw new HttpError(401, "Invalid email or password.");
  return user;
}

export async function invalidateSession(userId) {
  await prisma.user.update({
    where: { id: userId },
    data: { tokenVersion: { increment: 1 } },
  });
}
