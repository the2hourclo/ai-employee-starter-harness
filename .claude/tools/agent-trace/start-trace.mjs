#!/usr/bin/env node
/**
 * agent-trace — start-trace.mjs (launched by /trace)
 *
 * 1) Resets trace.jsonl + start clock + session ownership pin
 * 2) Finds or starts the local viewer server (127.0.0.1:8798..8810) for THIS folder
 * 3) Opens trace-chat.html?live=1&folder=<your-folder> in your default browser
 *
 * Cross-platform: macOS, Windows, and Linux. Zero external dependencies.
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const DIR = path.dirname(__filename);
const REPO_ROOT = path.resolve(DIR, "..", "..", "..");
const REPO_NAME = path.basename(REPO_ROOT) || "ai-employee-starter-harness";

const TRACE_FILE = path.join(DIR, "trace.jsonl");
const START_FILE = path.join(DIR, ".start");
const SESS_FILE = path.join(DIR, ".session");
const SERVER_SCRIPT = path.join(DIR, "server.mjs");

const PORT_START = 8798;
const PORT_END = 8810;

function probePort(port) {
  return new Promise((resolve) => {
    const req = http.get(
      { host: "127.0.0.1", port, path: "/__whoami", timeout: 400 },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            const parsed = JSON.parse(data);
            if (parsed && parsed.dir) {
              const same =
                process.platform === "win32"
                  ? parsed.dir.toLowerCase() === DIR.toLowerCase()
                  : parsed.dir === DIR;
              resolve(same ? "ours" : "other");
              return;
            }
          } catch {
            // another HTTP server responded
          }
          resolve("other");
        });
      }
    );
    req.on("error", () => resolve("free"));
    req.on("timeout", () => {
      req.destroy();
      resolve("other");
    });
  });
}

function startDetachedServer(port) {
  const nodeExe = process.execPath;
  if (process.platform === "win32") {
    // Use WMI on Windows so the viewer survives when Claude Code tears down the tool job tree
    const cmdLine = `"${nodeExe}" "${SERVER_SCRIPT}" ${port}`.replace(/'/g, "''");
    const ps = spawnSync(
      "powershell",
      ["-NoProfile", "-Command", `$null = ([wmiclass]"Win32_Process").Create('${cmdLine}')`],
      { stdio: "ignore", windowsHide: true, timeout: 5000 }
    );
    if (ps.status === 0) return;
  }
  const child = spawn(nodeExe, [SERVER_SCRIPT, String(port)], {
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  child.unref();
}

function openBrowser(url) {
  if (process.platform === "win32") {
    spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore", windowsHide: true }).unref();
  } else if (process.platform === "darwin") {
    spawn("open", [url], { detached: true, stdio: "ignore" }).unref();
  } else {
    spawn("xdg-open", [url], { detached: true, stdio: "ignore" }).unref();
  }
}

async function waitForServer(port) {
  for (let i = 0; i < 25; i++) {
    const state = await probePort(port);
    if (state === "ours") return true;
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

async function main() {
  // 1. Fresh trace + clock + session pin
  fs.writeFileSync(TRACE_FILE, "", "utf8");
  fs.writeFileSync(START_FILE, String(Date.now()), "utf8");
  if (process.env.CLAUDE_CODE_SESSION_ID) {
    fs.writeFileSync(SESS_FILE, String(process.env.CLAUDE_CODE_SESSION_ID), "utf8");
  } else if (fs.existsSync(SESS_FILE)) {
    fs.unlinkSync(SESS_FILE);
  }

  // 2. Reuse our running server if already up, otherwise pick the first free port
  let chosenPort = null;
  let alreadyUp = false;
  for (let p = PORT_START; p <= PORT_END; p++) {
    const state = await probePort(p);
    if (state === "ours") {
      chosenPort = p;
      alreadyUp = true;
      break;
    }
    if (state === "free" && chosenPort === null) {
      chosenPort = p;
    }
  }

  if (chosenPort === null) {
    console.error(`agent-trace: no free port between ${PORT_START} and ${PORT_END}`);
    process.exit(1);
  }

  if (!alreadyUp) {
    startDetachedServer(chosenPort);
    const ready = await waitForServer(chosenPort);
    if (!ready) {
      console.error(`agent-trace: viewer server did not start on 127.0.0.1:${chosenPort}`);
      process.exit(1);
    }
  }

  const url = `http://127.0.0.1:${chosenPort}/trace-chat.html?live=1&folder=${encodeURIComponent(REPO_NAME)}`;
  if (!process.argv.includes("--no-open")) {
    openBrowser(url);
  }
  console.log(`agent-trace: watching this session -> ${url}`);
}

main();
