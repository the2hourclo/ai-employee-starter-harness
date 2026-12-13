#!/usr/bin/env node
/**
 * checks/check_follow_up.mjs — Countable Rules Check (Review Loop Part 1)
 *
 * Checks every mechanical rule you can count on a client follow-up draft:
 *   1. Starts with a non-empty `Subject:` line (under 70 characters)
 *   2. Body stays at or under 180 words
 *   3. No paragraph exceeds 4 sentences (keeps emails phone-skimmable)
 *   4. Zero banned AI clichés / corporate filler
 *   5. Ends with one clear next-step question (`?` in the final half of the body)
 *   6. No leftover template placeholders (`[REPLACE`, `<First Name>`, `TODO`)
 *
 * Exits 0 and prints `VERDICT: CLEAN` if all checks pass.
 * Exits 1 and prints every `FAIL:` line so Claude Code fixes and retries automatically.
 */

import fs from "node:fs";
import path from "node:path";

const MAX_WORDS = 180;
const MAX_SUBJECT_CHARS = 70;
const MAX_SENTENCES_PER_PARA = 4;

const BANNED_PHRASES = [
  "hope this finds you well",
  "hope this email finds you well",
  "i hope you are doing well",
  "delve",
  "leverage",
  "synergy",
  "circle back",
  "touch base",
  "game-changer",
  "game changer",
  "seamless",
  "don't hesitate to reach out",
  "do not hesitate to reach out",
  "just checking in",
  "per our conversation",
];

const target = process.argv[2];
if (!target) {
  console.error("Usage: node checks/check_follow_up.mjs <path-to-draft.md>");
  process.exit(1);
}

const fullPath = path.resolve(target);
if (!fs.existsSync(fullPath)) {
  console.error(`FAIL: File not found: ${target}`);
  process.exit(1);
}

const raw = fs.readFileSync(fullPath, "utf8").replace(/\r\n?/g, "\n").trim();
const lines = raw.split("\n");
const failures = [];

// 1. Subject line check
const subjIndex = lines.findIndex((l) => /^subject\s*:/i.test(l.trim()));
let subject = "";
let bodyLines = lines;

if (subjIndex === -1) {
  failures.push("Missing `Subject:` line at the top of the draft.");
} else {
  subject = lines[subjIndex].replace(/^subject\s*:/i, "").trim();
  if (!subject) {
    failures.push("`Subject:` line is empty.");
  } else if (subject.length > MAX_SUBJECT_CHARS) {
    failures.push(`Subject line is ${subject.length} chars (max ${MAX_SUBJECT_CHARS}). Tighten it.`);
  }
  bodyLines = lines.slice(subjIndex + 1);
}

const body = bodyLines.join("\n").trim();
if (!body) {
  failures.push("Email body is empty.");
}

// 2. Word count check (body only)
const words = body.match(/[A-Za-z0-9''-]+/g) || [];
if (words.length > MAX_WORDS) {
  failures.push(`Body is ${words.length} words (max ${MAX_WORDS}). Cut ${words.length - MAX_WORDS} words.`);
}

// 3. Paragraph sentence-count check
const paragraphs = body
  .split(/\n\s*\n/)
  .map((p) => p.trim())
  .filter(Boolean);

paragraphs.forEach((para, idx) => {
  const sentences = para
    .replace(/https?:\/\/\S+/g, "LINK")
    .split(/[.!?]+(?:\s|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length > MAX_SENTENCES_PER_PARA) {
    failures.push(
      `Paragraph ${idx + 1} has ${sentences.length} sentences (max ${MAX_SENTENCES_PER_PARA}). Split it for readability.`
    );
  }
});

// 4. Banned AI cliché check (subject + body)
const fullLower = `${subject}\n${body}`.toLowerCase();
for (const phrase of BANNED_PHRASES) {
  if (fullLower.includes(phrase)) {
    failures.push(`Contains banned cliché "${phrase}". Rewrite in plain English.`);
  }
}

// 5. Clear next-step question check (in the closing half of paragraphs)
const closingHalf = paragraphs.slice(Math.floor(paragraphs.length / 2)).join("\n");
if (!closingHalf.includes("?")) {
  failures.push("Missing a concrete next-step question (`?`) near the end of the email.");
}

// 6. Leftover template placeholder check
const placeholderMatch = raw.match(/(\[REPLACE[^\]]*\]|<[A-Za-z][A-Za-z0-9 _-]{1,30}>|\bTODO\b|\bTBD\b)/);
if (placeholderMatch) {
  failures.push(`Leftover placeholder found: ${placeholderMatch[0]}. Replace with real details.`);
}

if (failures.length > 0) {
  for (const f of failures) {
    console.error(`FAIL: ${f}`);
  }
  process.exit(1);
}

console.log(`VERDICT: CLEAN (${words.length}/${MAX_WORDS} words · Subject ${subject.length} chars · 0 banned phrases · next-step question present)`);
process.exit(0);
