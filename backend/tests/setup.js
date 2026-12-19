import { afterAll, beforeEach } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { seedDemoUsers } from "../prisma/seed.js";

beforeEach(async () => {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "AuditLog", "Asset", "Recommendation", "Campaign", "User" RESTART IDENTITY CASCADE',
  );
  await seedDemoUsers();
});

afterAll(async () => {
  await prisma.$disconnect();
});
