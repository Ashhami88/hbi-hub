import { defineConfig } from "vitest/config";

/**
 * Access tests that run against the real (test-data-only) Supabase project.
 * Run with `npm run test:db` after `npm run db:push` and `npm run seed`.
 */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/db/**/*.test.ts"],
    testTimeout: 20000,
    fileParallelism: false,
  },
});
