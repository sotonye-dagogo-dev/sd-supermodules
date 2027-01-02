import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const appRoot = resolve(import.meta.dirname, "..");
const dist = join(appRoot, "dist");
const repoRoot = resolve(appRoot, "../..");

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

describe("playground-cdn built output", () => {
  it("copies the real built ads CDN script", () => {
    const source = readFileSync(join(repoRoot, "modules/ads/dist/cdn/sd-ads-cdn.js"), "utf8");
    const copied = readFileSync(join(dist, "sd-ads-cdn.js"), "utf8");
    expect(copied).toBe(source);
    expect(copied).toContain("/api/ads/fill");
    expect(copied).toContain("/api/ads/events");
  });

  it("has all three pages and the index copy", () => {
    for (const file of ["index.html", "blog.html", "feed.html", "gallery.html"]) {
      expect(existsSync(join(dist, file)), file).toBe(true);
    }
    for (const file of ["blog.html", "feed.html", "gallery.html"]) {
      const html = readFileSync(join(dist, file), "utf8");
      expect(html).toContain("Test playground. Fake data. Not a product.");
      expect(html).toContain("Fake network ad (stand-in for AdSense)");
      expect(html).toContain('src="/fake-data.js"');
      expect(html).toContain('src="/shim.js"');
      expect(html).toContain('src="/playground.js"');
      expect(html).toContain('src="/sd-ads-cdn.js"');
      expect(html).not.toMatch(/https?:\/\//);
      expect(html).not.toContain("onclick=");
    }
  });

  it("has Cloudflare Pages files and no outside URLs or provider scripts", () => {
    for (const file of ["_headers", "robots.txt"]) {
      expect(existsSync(join(dist, file)), file).toBe(true);
    }
    const headers = readFileSync(join(dist, "_headers"), "utf8");
    expect(headers).toContain("Content-Security-Policy");
    expect(headers).toContain("X-Robots-Tag: noindex, nofollow");
    expect(headers).toContain("X-Content-Type-Options: nosniff");
    expect(headers).toContain("Referrer-Policy");
    expect(readFileSync(join(dist, "robots.txt"), "utf8")).toContain("Disallow: /");
    const textFiles = readAllFiles(dist).filter((file) => /\.(js|html|css)$/.test(file));
    const content = textFiles.map((file) => readFileSync(file, "utf8")).join("\n");
    expect(content).not.toMatch(/https?:\/\//);
    expect(content).not.toContain("googlesyndication");
    expect(content).not.toContain("googletagmanager");
    expect(content).not.toContain("js.paystack.co");
    expect(content).not.toContain("sdk.monnify.com");
  });
});
