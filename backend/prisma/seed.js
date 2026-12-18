import bcrypt from "bcryptjs";
import "../src/config/loadEnv.js";
import { prisma } from "../src/lib/prisma.js";

const users = [
  {
    email: "maya@connected.example.edu",
    name: "Maya",
    role: "MARKETING_USER",
    password: process.env.DEMO_MARKETING_PASSWORD,
  },
  {
    email: "sam@connected.example.edu",
    name: "Sam",
    role: "ADMISSIONS_ADVISOR",
    password: process.env.DEMO_ADVISOR_PASSWORD,
  },
];

let passwordHashes = null;

export async function seedDemoUsers() {
  if (users.some((user) => !user.password)) {
    throw new Error("DEMO_MARKETING_PASSWORD and DEMO_ADVISOR_PASSWORD are required.");
  }
  if (!passwordHashes) {
    passwordHashes = {};
    for (const user of users) {
      passwordHashes[user.email] = await bcrypt.hash(user.password, 10);
    }
  }

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        role: user.role,
        passwordHash: passwordHashes[user.email],
      },
      create: {
        email: user.email,
        name: user.name,
        role: user.role,
        passwordHash: passwordHashes[user.email],
      },
    });
  }
}

const entry = process.argv[1] || "";
if (entry.endsWith("seed.js")) {
  seedDemoUsers()
    .then(async () => {
      await prisma.$disconnect();
    })
    .catch(async (error) => {
      console.error(error.message);
      await prisma.$disconnect();
      process.exit(1);
    });
}
