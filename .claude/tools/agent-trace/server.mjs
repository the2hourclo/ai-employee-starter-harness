#!/usr/bin/env node
/**
 * agent-trace — server.mjs
 * Tiny local-only static HTTP server (127.0.0.1) for the live Agent Trace viewer.
 * Serves only files inside this folder, with no-store headers on trace.jsonl.
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const DIR = path.dirname(__filename);
const PORT = Number(process.argv[2] || 8798);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".jsonl": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
};

const ALLOWED = new Set(["trace-chat.html", "trace-theme.css", "claude.svg", "trace.jsonl"]);

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  const pathname = url.pathname === "/" ? "/trace-chat.html" : url.pathname;

  if (pathname === "/__whoami") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    res.end(JSON.stringify({ dir: DIR, pid: process.pid }));
    return;
  }

  const name = pathname.replace(/^\/+/, "");
  if (!ALLOWED.has(name)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const filePath = path.join(DIR, name);
  if (!fs.existsSync(filePath)) {
    if (name === "trace.jsonl") {
      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
      res.end("");
      return;
    }
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const ext = path.extname(name);
  const headers = { "Content-Type": MIME[ext] || "application/octet-stream" };
  if (name === "trace.jsonl" || name === "trace-chat.html") {
    headers["Cache-Control"] = "no-store";
  }

  res.writeHead(200, headers);
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, "127.0.0.1");
