import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

if (process.env.CI === "true") {
  process.exit(0);
}

if (!existsSync(".git")) {
  process.exit(0);
}

try {
  execFileSync("git", ["config", "core.hooksPath", ".githooks"], {
    stdio: "ignore",
  });
} catch {
  console.warn("Could not set core.hooksPath to .githooks.");
}
