import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = path.resolve(web, "..", "KotobaLabData");
const port = 4175;
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function inside(root, urlPath) {
  const target = path.resolve(root, decodeURIComponent(urlPath).replace(/^[/\\]+/, ""));
  const relative = path.relative(root, target);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return null;
  return target;
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url || "/", "http://127.0.0.1");
  const isData = url.pathname === "/data" || url.pathname.startsWith("/data/");
  const relative = isData ? url.pathname.slice("/data".length) : url.pathname;
  let target = inside(isData ? data : web, relative || "/");
  if (target && fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    target = path.join(target, "index.html");
  }
  if (!isData && (!target || !fs.existsSync(target) || !fs.statSync(target).isFile())) {
    if (path.extname(url.pathname)) {
      response.writeHead(404).end("not found");
      return;
    }
    target = path.join(web, "index.html");
  }
  if (!target || !fs.existsSync(target) || !fs.statSync(target).isFile()) {
    response.writeHead(404).end("not found");
    return;
  }
  response.writeHead(200, { "content-type": types[path.extname(target)] || "application/octet-stream" });
  fs.createReadStream(target).pipe(response);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`http://127.0.0.1:${port}`);
});
