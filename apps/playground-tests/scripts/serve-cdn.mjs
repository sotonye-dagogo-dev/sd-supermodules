import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, "../../playground-cdn/dist");
const port = Number(process.env.CDN_TEST_PORT ?? 4174);
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};

const server = createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") pathname = "/index.html";
  const target = resolve(join(dist, pathname));
  if (!target.startsWith(dist)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }
  const file = existsSync(target) && statSync(target).isFile() ? target : join(dist, "index.html");
  response.writeHead(200, {
    "content-type": contentTypes[extname(file)] ?? "application/octet-stream",
    "x-content-type-options": "nosniff",
  });
  response.end(readFileSync(file));
});
server.listen(port, "127.0.0.1", () => {
  console.log(`Serving playground-cdn at http://127.0.0.1:${port}`);
});
