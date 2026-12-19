import { execSync } from "node:child_process";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export default async function globalSetup() {
  dotenv.config({ path: path.join(root, ".env") });
  dotenv.config({ path: path.join(root, ".env.test"), override: true });
  const url = process.env.DATABASE_URL_TEST || "";
  if (!url.includes("/edmo_test")) {
    throw new Error("DATABASE_URL_TEST must point at the edmo_test database.");
  }

  try {
    execSync('docker exec edmo-postgres psql -U edmo -d postgres -c "CREATE DATABASE edmo_test"', {
      stdio: "pipe",
    });
  } catch {
    // Already created on a repeat run.
  }

  execSync("npx prisma migrate deploy", {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: url },
  });
}
