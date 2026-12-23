import { defineConfig } from "vitest/config";

export function definePackageVitestConfig() {
  return defineConfig({
    test: {
      environment: "node",
      include: ["tests/**/*.test.ts"],
      coverage: {
        provider: "v8",
        reporter: ["text", "lcov"],
      },
    },
  });
}
