import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

dotenv.config({ path: path.join(root, ".env") });

if (process.env.VITEST) {
  dotenv.config({ path: path.join(root, ".env.test"), override: true });
  const testUrl = process.env.DATABASE_URL_TEST || "";
  if (!testUrl.includes("/edmo_test")) {
    throw new Error("Refusing to run tests unless DATABASE_URL_TEST points at the edmo_test database.");
  }
  process.env.DATABASE_URL = testUrl;
}

if (!process.env.VITEST && process.env.DATABASE_URL?.includes("/edmo_test")) {
  throw new Error("The development server is pointed at the test database.");
}
