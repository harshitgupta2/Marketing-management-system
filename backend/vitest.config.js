import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    fileParallelism: false,
    maxWorkers: 1,
    setupFiles: ["./tests/setup.js"],
    globalSetup: "./tests/globalSetup.js",
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
