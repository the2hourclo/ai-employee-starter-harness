#!/usr/bin/env node
/**
 * agent-trace — emit.mjs (cross-platform Node.js hook emitter)
 *
 * Claude Code pipes hook payloads as JSON on stdin. This script normalizes each
 * event into one masked JSONL line appended to trace.jsonl beside this script.
 *
 * Rules:
 *   - Must print nothing to stdout or stderr and always exit 0.
 *   - Masks API keys, tokens, passwords, and email addresses before writing.
 *   - Zero external dependencies; works on macOS, Windows, and Linux.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const DIR = path.dirname(__filename);
const TRACE_FILE = path.join(DIR, "trace.jsonl");
const START_FILE = path.join(DIR, ".start");
const SESS_FILE = path.join(DIR, ".session");
const REPO_ROOT = path.resolve(DIR, "..", "..", "..");

function oneLine(s, max) {
  if (!s) return "";
  const clean = String(s).replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max).trimEnd() + "\u2026";
}

function mask(s) {
  if (!s) return "";
  try {
    let out = String(s);
    // user:password@ inside a URL
    out = out.replace(/(:\/\/)[^/\s:@"']+:[^/\s@"']+@/g, "$1***@");
    // Bearer / Basic auth headers
    out = out.replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, "$1 ***");
    // Known key prefixes (OpenAI, Anthropic, Stripe, GitHub, Slack, AWS, Google, JWT, npm, Kit, Notion, Firecrawl)
    out = out.replace(
      /\b(?:sk-[A-Za-z0-9_-]{16,}|[rsp]k_(?:live|test)_[A-Za-z0-9]{10,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}|whsec_[A-Za-z0-9]{16,}|npm_[A-Za-z0-9]{30,}|kit_[A-Za-z0-9]{20,}|ntn_[A-Za-z0-9]{20,}|secret_[A-Za-z0-9]{30,}|fc-[A-Za-z0-9]{20,})/g,
      "***"
    );
    // NAME=value or "name": "value" where name indicates a secret
    out = out.replace(
      /([A-Za-z0-9_-]*(?:token|secret|passw(?:or)?d|api[_-]?key|access[_-]?key|private[_-]?key|_key|authorization|credential|cookie|database_url|connection[_-]?string)[A-Za-z0-9_-]*["']?\s*[=:]\s*)("[^"]*"|'[^']*'|[^\s"';&|)]+)/gi,
      "$1***"
    );
    // CLI flags like --token value, --api-key=value
    out = out.replace(
      /(\s--?(?:token|api[-_]?key|apikey|password|passwd|secret|auth|pat|access[-_]?token|client[-_]?secret)(?:=|\s+))("[^"]*"|'[^']*'|[^\s"']+)/gi,
      "$1***"
    );
    // curl -u user:password
    out = out.replace(/(\s-u\s+["']?)[^\s:"']+:[^\s"']+/g, "$1***");
    // Query params like ?api_key=value
    out = out.replace(
      /([?&](?:key|sig|signature|code|auth|access_token|token|api_key|apikey|password|secret)=)[^&\s"']+/gi,
      "$1***"
    );
    // Long hex or mixed high-entropy tokens
    out = out.replace(/\b[A-Fa-f0-9]{32,}\b/g, "***");
    out = out.replace(
      /(?<![A-Za-z0-9+_=])(?=[A-Za-z0-9+_=]*[0-9])(?=[A-Za-z0-9+_=]*[A-Z])(?=[A-Za-z0-9+_=]*[a-z])[A-Za-z0-9+_=]{40,}/g,
      "***"
    );
    // Email addresses
    out = out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g, "***@***");
    return out;
  } catch {
    return "";
  }
}

function normalizeWinBashPath(p) {
  if (process.platform === "win32" && /^\/([A-Za-z])\/(.*)$/.test(p)) {
    return p.replace(/^\/([A-Za-z])\/(.*)$/, (_, d, rest) => `${d}:\\${rest.replace(/\//g, "\\")}`);
  }
  return p;
}

function inRoot(p) {
  if (!p) return false;
  try {
    const resolved = path.resolve(normalizeWinBashPath(p));
    const rel = path.relative(REPO_ROOT, resolved);
    return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
  } catch {
    return false;
  }
}

function relPath(p) {
  if (!p) return "";
  try {
    const resolved = path.resolve(normalizeWinBashPath(p));
    const rootSlash = REPO_ROOT.replace(/\\/g, "/");
    const resSlash = resolved.replace(/\\/g, "/");
    const matches =
      process.platform === "win32"
        ? resSlash.toLowerCase().startsWith(rootSlash.toLowerCase() + "/")
        : resSlash.startsWith(rootSlash + "/");
    if (matches) return resSlash.slice(rootSlash.length + 1);
    if (resSlash.toLowerCase() === rootSlash.toLowerCase()) return ".";
    return path.basename(p);
  } catch {
    return path.basename(String(p));
  }
}

function unroot(s) {
  if (!s) return "";
  let out = String(s);
  const forms = new Set([REPO_ROOT, REPO_ROOT.replace(/\\/g, "/")]);
  const m = REPO_ROOT.match(/^([A-Za-z]):\\(.*)$/);
  if (m) forms.add(`/${m[1].toLowerCase()}/${m[2].replace(/\\/g, "/")}`);
  for (const f of forms) {
    if (!f || f.length <= 3) continue;
    const escaped = f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`${escaped}(?=[\\\\/"'\\s;&|)]|$)`, "gi"), ".");
  }
  return out;
}

function cleanCmd(c) {
  if (!c) return "";
  const clipped = String(c).length > 4000 ? String(c).slice(0, 4000) : String(c);
  return oneLine(mask(unroot(clipped)), 400);
}

function outFile(c) {
  if (!c) return "";
  const m = String(c).match(
    /(?:^|\s)(?:--out(?:put)?(?:[-_]?(?:file|path))?|-o)(?:=|\s+)("[^"]+"|'[^']+'|[^\s"';&|]+)/
  );
  if (!m) return "";
  let v = m[1].replace(/^["']|["']$/g, "");
  if (!/\.[A-Za-z0-9]{2,5}$/.test(v)) return "";
  v = /^([A-Za-z]:[\\/]|[\\/])/.test(v) ? relPath(v) : v.replace(/\\/g, "/");
  return oneLine(mask(v), 160);
}

function verdict(msg) {
  if (!msg) return "";
  try {
    let m = String(msg);
    if (m.length > 16000) m = m.slice(0, 8000) + "\n" + m.slice(-8000);
    const neg =
      "NOT[ _-]READY|NOT[ _-]YET|NEEDS[ _-](?:WORK|FIX(?:ES)?|CHANGES)|CHANGES[ _-]REQUESTED|FAIL(?:ED|S)?|FIX(?:ES)?|REVISE|REJECT(?:ED)?|BLOCK(?:ED)?|HOLD";
    const pos = "PASS(?:ED|ES)?|APPROVED?|ACCEPT(?:ED)?|SHIP(?:[ _-]IT)?|CLEAN|READY|LGTM|EXEMPT";
    const word = `(?:${neg}|${pos})`;
    m = m.replace(new RegExp(`(?<![A-Za-z])(?:${word}\\s*(?:\\bor\\b|[/|])\\s*)+${word}(?![A-Za-z])`, "gi"), " ");
    const isNeg = new RegExp(`^(?:${neg})$`, "i");

    const labelled = [...m.matchAll(new RegExp(`\\b(?:verdict|result|decision|outcome)\\b[^A-Za-z0-9\\r\\n]{1,12}(${neg}|${pos})(?![A-Za-z])`, "gi"))];
    if (labelled.length > 0) {
      for (const h of labelled) if (isNeg.test(h[1])) return "fix";
      return "pass";
    }

    const caps = [...m.matchAll(new RegExp(`(?<![A-Za-z])(${neg}|${pos})(?![A-Za-z])`, "g"))];
    let anyPos = false;
    for (const h of caps) {
      const idx = h.index ?? 0;
      const before = m.slice(Math.max(0, idx - 10), idx);
      const after = m.slice(idx + h[0].length, idx + h[0].length + 6);
      if (isNeg.test(h[1])) {
        if (/\b(no|zero|0|without)\s+$/i.test(before)) continue;
        if (/^\s*[:=]\s*0\b/.test(after)) continue;
        return "fix";
      }
      if (/(\bnot|\bcannot|\bnever|\bno|n.t)\s+$/i.test(before)) return "fix";
      anyPos = true;
    }
    return anyPos ? "pass" : "";
  } catch {
    return "";
  }
}

function whyFromError(err) {
  if (!err) return "";
  try {
    let s = String(err).slice(0, 6000);
    s = s.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");
    const lines = s
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !/^Exit code \d+$/.test(l) && /[A-Za-z0-9]/.test(l));
    if (lines.length === 0) return "";
    const pick =
      lines.find((x) =>
        /\b(fail\w*|error\w*|missing|must|too|not|cannot|can.t|violation\w*|blocked|refus\w*|invalid|exceed\w*|unexpected|denied)\b/i.test(
          x
        )
      ) || lines[0];
    return oneLine(mask(unroot(pick)), 110);
  } catch {
    return "";
  }
}

function skillFile(name) {
  if (!name || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/.test(name) || name.includes("..")) return "";
  const p = path.join(REPO_ROOT, ".claude", "skills", name, "SKILL.md");
  return fs.existsSync(p) ? p : "";
}

function skillInfo(p) {
  const out = {};
  if (!p) return out;
  try {
    const full = path.resolve(normalizeWinBashPath(p));
    if (!/[\\/]skills[\\/][^\\/]+[\\/]SKILL\.md$/.test(full)) return out;
    if (!inRoot(full) || !fs.existsSync(full)) return out;
    if (fs.statSync(full).size > 400000) return out;
    const raw = fs.readFileSync(full, "utf8").replace(/^\uFEFF/, "");
    const lines = raw.split(/\r?\n/);
    let i = 0;
    let desc = "";

    if (lines.length > 0 && lines[0].trim() === "---") {
      i = 1;
      while (i < lines.length && lines[i].trim() !== "---") {
        const m = lines[i].match(/^description\s*:\s*(.*)$/);
        if (m && !desc) {
          let v = m[1].trim();
          if (/^[>|][+-]?\d*$/.test(v)) v = "";
          let k = i + 1;
          while (k < lines.length && lines[k].trim() !== "---" && (/^\s+\S/.test(lines[k]) || lines[k].trim() === "")) {
            v += " " + lines[k].trim();
            k++;
          }
          desc = v.trim();
        }
        i++;
      }
      i++;
    }

    if (desc.length >= 2 && ((desc.startsWith('"') && desc.endsWith('"')) || (desc.startsWith("'") && desc.endsWith("'")))) {
      desc = desc.slice(1, -1).trim();
    }
    const cut = desc.match(/\s+(?:USE WHEN|ALWAYS USE|Use when|Do NOT use|Do not use|Private:|Triggers on)/);
    if (cut && cut.index >= 25) desc = desc.slice(0, cut.index);
    desc = oneLine(mask(desc), 200);

    const heads = [];
    let total = 0;
    let fence = false;
    while (i < lines.length) {
      const l = lines[i++];
      if (/^\s{0,3}(```|~~~)/.test(l)) {
        fence = !fence;
        continue;
      }
      if (fence) continue;
      const m = l.match(/^##[ \t]+(.+?)[ \t#]*$/);
      if (!m) continue;
      let h = m[1].replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*`]/g, "");
      h = oneLine(mask(h), 60);
      if (!h) continue;
      total++;
      if (heads.length < 8) heads.push(h);
    }

    if (desc) out.desc = desc;
    if (heads.length > 0) {
      out.heads = heads.join("\n");
      out.nheads = total;
    }
    let body = mask(raw.replace(/\r\n?/g, "\n"));
    if (body.trim()) {
      if (body.length > 60000) {
        body = body.slice(0, 60000);
        out.cut = 1;
      }
      out.text = body;
    }
    return out;
  } catch {
    return {};
  }
}

function appendEvent(obj) {
  if (!obj) return;
  try {
    fs.appendFileSync(TRACE_FILE, JSON.stringify(obj) + "\n", "utf8");
  } catch {
    // Never throw in a hook
  }
}

function main() {
  let raw = "";
  try {
    raw = fs.readFileSync(0, "utf8");
  } catch {
    process.exit(0);
  }
  if (!raw || !raw.trim()) process.exit(0);

  let j;
  try {
    j = JSON.parse(raw);
  } catch {
    process.exit(0);
  }

  // Session ownership filter: keep only the session that ran /trace
  const sid = j.session_id ? String(j.session_id) : "";
  try {
    if (fs.existsSync(SESS_FILE)) {
      const owner = fs.readFileSync(SESS_FILE, "utf8").split(/\r?\n/)[0].trim();
      if (owner) {
        if (sid && sid !== owner) process.exit(0);
      } else if (sid) {
        fs.writeFileSync(SESS_FILE, sid, "utf8");
      }
    } else if (sid) {
      fs.writeFileSync(SESS_FILE, sid, "utf8");
    }
  } catch {
    // ignore
  }

  // Relative clock
  const nowMs = Date.now();
  let startMs = nowMs;
  try {
    if (!fs.existsSync(START_FILE)) {
      fs.writeFileSync(START_FILE, String(nowMs), "utf8");
    } else {
      const parsed = Number(fs.readFileSync(START_FILE, "utf8").trim());
      if (Number.isFinite(parsed) && parsed > 0) startMs = parsed;
    }
  } catch {
    // ignore
  }
  const t = Math.round(((nowMs - startMs) / 1000) * 10) / 10;

  // Actor lane key
  let actor = "orchestrator";
  if (j.agent_id) {
    const aid = String(j.agent_id);
    const atype = j.agent_type ? String(j.agent_type) : "agent";
    const suffix = aid.length >= 4 ? aid.slice(-4) : aid;
    actor = `${atype}#${suffix}`;
  }

  const evName = j.hook_event_name ? String(j.hook_event_name) : "";
  const input = j.tool_input && typeof j.tool_input === "object" ? j.tool_input : {};
  let out = null;

  switch (evName) {
    case "UserPromptSubmit": {
      out = { t, actor: "orchestrator", type: "prompt", label: "new request" };
      const askRaw = j.prompt ? String(j.prompt).slice(0, 4000) : "";
      const ask = oneLine(mask(askRaw), 150);
      if (ask) out.ask = ask;
      break;
    }
    case "SubagentStart": {
      appendEvent({ t, actor: "orchestrator", type: "spawn", target: actor, label: "dispatch" });
      out = { t, actor, type: "agent_start", label: "working" };
      break;
    }
    case "SubagentStop": {
      out = { t, actor, type: "agent_done", label: "done" };
      const vd = verdict(j.last_assistant_message || "");
      if (vd) out.verdict = vd;
      appendEvent(out);
      appendEvent({ t, actor: "orchestrator", type: "result", target: actor, label: "returned" });
      process.exit(0);
    }
    case "PreToolUse": {
      let tool = j.tool_name ? String(j.tool_name) : "";
      const rawCmd = input.command ? String(input.command) : "";

      if (tool === "Task" || tool === "Agent") {
        const role = String(input.name || input.subagent_type || "sub-agent");
        out = { t, actor, type: "tool", tool: "Agent", label: `\u2192 ${role}`, dur: 0.6 };
      } else if (tool === "Skill") {
        const sk = String(input.skill || input.name || input.command || "");
        out = { t, actor, type: "skill", label: sk };
        const si = skillInfo(skillFile(sk));
        if (si.desc) out.desc = si.desc;
        if (si.heads) {
          out.heads = si.heads;
          out.nheads = si.nheads;
        }
        if (si.text) {
          out.text = si.text;
          if (si.cut) out.cut = 1;
        }
      } else if (/([A-Za-z0-9_-]*(?:gate|scrub))\.(?:ps1|py|mjs|js|sh)\b/i.test(rawCmd)) {
        const m = rawCmd.match(/([A-Za-z0-9_-]*(?:gate|scrub))\.(?:ps1|py|mjs|js|sh)\b/i);
        out = { t, actor, type: "gate", label: m ? m[1] : "check" };
        const cmd = cleanCmd(rawCmd);
        if (cmd) out.cmd = cmd;
      } else {
        const fp = input.file_path ? String(input.file_path) : "";
        const leaf = fp ? path.basename(fp) : "";
        const rel = fp ? relPath(fp) : "";
        let op = "";
        if (/^(Read|Glob|Grep)$/.test(tool)) op = "read";
        else if (/Edit|Write|Notebook/.test(tool)) op = "write";

        if (leaf === "CLAUDE.md" || leaf === "BUSINESS-MAP.md") {
          out = { t, actor, type: "route", label: rel || leaf, file: rel || leaf };
        } else if (leaf === "MEMORY.md" || /[\\/]memory[\\/]/.test(fp)) {
          const verb = /Edit|Write/.test(tool) ? "saved" : "recalled";
          out = { t, actor, type: "memory", label: `${verb} memory` };
        } else {
          let lbl = "";
          if (fp) lbl = leaf;
          else if (input.pattern) lbl = mask(String(input.pattern));
          else if (rawCmd) lbl = mask(rawCmd.slice(0, 300)).slice(0, 24);
          else if (input.query) lbl = mask(String(input.query));

          let act = "";
          if (tool.startsWith("mcp__")) {
            const parts = tool.split("__");
            tool = "mcp:" + (parts[1] || "tool");
            if (!lbl) lbl = parts[1] || "tool";
            if (parts.length > 2) act = parts.slice(2).join("__");
          }

          out = { t, actor, type: "tool", tool, label: lbl, dur: 0.6 };
          if (op) out.op = op;
          if (rel) out.file = rel;
          if (fp) {
            const si = skillInfo(fp);
            if (si.desc) out.desc = si.desc;
            if (si.heads) {
              out.heads = si.heads;
              out.nheads = si.nheads;
            }
            if (si.text) {
              out.text = si.text;
              if (si.cut) out.cut = 1;
            }
          }
          if (!fp && op === "read" && input.path) out.file = relPath(String(input.path));
          if (act) out.action = oneLine(act, 80);
          if (rawCmd) {
            const cmd = cleanCmd(rawCmd);
            if (cmd) out.cmd = cmd;
            const made = outFile(rawCmd);
            if (made) out.out = made;
          }
          if (j.tool_name === "SubagentHandback") {
            const vd = verdict(input.message || "");
            if (vd) out.verdict = vd;
          }
        }
      }
      break;
    }
    case "PermissionRequest": {
      out = { t, actor, type: "approve", label: `you approved: ${j.tool_name || "tool"}` };
      break;
    }
    case "PostToolUseFailure": {
      out = { t, actor, type: "retry", label: `${j.tool_name || "tool"} retried` };
      const cmd = cleanCmd(input.command || "");
      if (cmd) out.cmd = cmd;
      if (!j.is_interrupt) {
        const why = whyFromError(j.error || "");
        if (why) out.why = why;
      }
      break;
    }
    case "Stop": {
      out = { t, actor: "orchestrator", type: "done", label: "session complete" };
      break;
    }
    default:
      break;
  }

  appendEvent(out);
  process.exit(0);
}

try {
  main();
} catch {
  process.exit(0);
}
