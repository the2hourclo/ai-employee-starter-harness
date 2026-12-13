# My Business — AI Employee Harness

Read this file first before starting any job in this workspace.

## How This Workspace Works

Every repeatable job follows four steps inside this harness:

1. **Read Skills & Business Brain first** — Before writing anything, open the matching skill in `.claude/skills/<job>/SKILL.md` and read the relevant files in `business-brain/` (`about-my-business.md`, `offers.md`, `voice-and-rules.md`, and `examples/`). Never guess the owner's voice, pricing, or rules.
2. **Do the job into `outputs/`** — Save finished drafts inside `outputs/` using clear dated filenames (for example `outputs/2026-12-13-client-follow-up.md`).
3. **Run the Review Loop before showing the owner:**
   - **Countable checks (code):** Run the job's check script in `checks/` (for example `node checks/check_follow_up.mjs <file>`). If it fails, fix the exact issue it reports and re-run until it prints `VERDICT: CLEAN`.
   - **Taste & clarity check (fresh eyes):** Spawn the `fresh-eyes-reviewer` subagent (`.claude/agents/fresh-eyes-reviewer.md`) to review the finished draft against `business-brain/voice-and-rules.md`. If it returns `VERDICT: FIX`, apply the fixes, re-run the check script, and confirm `VERDICT: PASS`.
4. **Stop for the owner's yes** — Present the finished work clearly. Never send external emails, publish posts, or change live customer records without an explicit yes from the owner.

## Compounding Rule (Save Corrections Back)

Whenever the owner corrects something in your output and asks you to remember it, write that rule back into the relevant file in `business-brain/` or `.claude/skills/` right away so the same mistake never returns.

## Available Jobs

| Job | Skill | Check Script |
|---|---|---|
| Client follow-up email from call notes | `.claude/skills/client-follow-up/SKILL.md` | `checks/check_follow_up.mjs` |
| Live harness trace viewer | `/trace` (`.claude/commands/trace.md`) | — |
