import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const distDir = resolve(import.meta.dirname, "../dist");

function readAllFiles(dir: string): string[] {
  const files: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      files.push(...readAllFiles(full));
    } else {
      files.push(full);
    }
  }
  return files;
}

describe("playground-react built output", () => {
  it("has no node-only module names or real provider scripts", () => {
    const files = readAllFiles(distDir);
    const textFiles = files.filter((file) => /\.(js|html|css|json)$/.test(file));
    const content = textFiles.map((file) => readFileSync(file, "utf8")).join("\n");
    expect(content).not.toContain("node:crypto");
    expect(content).not.toContain("node:buffer");
    expect(content).not.toContain("node:assert");
    expect(content).not.toContain("postgres");
    expect(content).not.toContain("pg-native");
    expect(content).not.toContain("PGHOST");
    expect(content).not.toContain("googlesyndication");
    expect(content).not.toContain("googletagmanager");
    expect(content).not.toContain("js.paystack.co");
    expect(content).not.toContain("sdk.monnify.com");
    expect(content).toContain("Test playground. Fake data. Not a product.");
    expect(content).toContain("Fake network ad (stand-in for AdSense)");
    expect(content).toContain("Signature check is covered by the unit tests.");
  });

  it("includes Cloudflare Pages files", () => {
    for (const file of ["_headers", "robots.txt", "_redirects"]) {
      expect(existsSync(join(distDir, file)), file).toBe(true);
    }
    const headers = readFileSync(join(distDir, "_headers"), "utf8");
    expect(headers).toContain("Content-Security-Policy");
    expect(headers).toContain("X-Robots-Tag: noindex, nofollow");
    expect(headers).toContain("X-Content-Type-Options: nosniff");
    expect(headers).toContain("Referrer-Policy");
    expect(readFileSync(join(distDir, "robots.txt"), "utf8")).toContain("Disallow: /");
  });
});
