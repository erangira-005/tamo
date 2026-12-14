import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Each database test file boots its own in-memory Postgres.
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});
