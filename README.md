# AI Employee Starter Harness (Claude Code)

A clean, plain-folder starter harness for **Claude Code** — built to accompany **"How to Get Dangerously Good With Claude Code"**.

```
AI Employee = AI Model (Engine) + Harness (Rest of the Car)
```

Everything inside this folder is plain markdown and one small check script. You own it, you can read every line, and the exact same folder moves with you if you ever switch models or tools (like Codex or Antigravity).

---

## What's Inside (The 4 Harness Pieces)

| Folder / File | Harness Piece | What It Does |
|---|---|---|
| `CLAUDE.md` | **Harness Map** | Tells Claude Code how your workspace works and which rules to follow before starting any job. |
| `.claude/skills/client-follow-up/SKILL.md` | **Skills** | Step-by-step instructions for one repeatable job: turning raw client call notes into a clean follow-up email. |
| `business-brain/` | **Business Brain** | Your company context (`about-my-business.md`), offers (`offers.md`), voice & rules (`voice-and-rules.md`), and real examples (`examples/`). |
| `checks/check_follow_up.mjs` + `.claude/agents/fresh-eyes-reviewer.md` | **Review Loop** | Two checks before you ever see the draft: a **script** for countable rules (word count, next-step question, banned phrases) and a **second Claude** with fresh eyes for tone and clarity. |
| `.mcp.json.example` | **Tools & Outputs** | Safe starter template for connecting one real tool (like Gmail or Notion) when you are ready. |
| `.claude/tools/agent-trace/` + `/trace` | **Live Trace Viewer** | Watch Claude Code read your Skill, pull your Business Brain, run the Review Loop, and retry in real time on your own computer. |

---

## Quick Start (3 Minutes · Zero Coding)

### 1. Clone this folder with Claude Code
1. Create a new empty folder on your computer (for example `my-ai-employee`).
2. Open the **Claude Desktop app** (Mac or Windows), click the **Code** tab at the top, and select that empty folder.
3. Paste this prompt into Claude Code:

```text
Clone https://github.com/the2hourclo/ai-employee-starter-harness.git directly into this folder (not a subfolder).
```

4. Once Claude finishes cloning, **start a new chat** in that same folder so Claude Code loads the `/trace` command and live hooks from `.claude/settings.json`.

*(Prefer manual download? Click the green **Code** button above -> **Download ZIP**, unzip it, and open the unzipped folder in Claude Desktop's **Code** tab. Requires [Node.js](https://nodejs.org) installed for the check script and `/trace` viewer.)*

### 2. Turn on the Live Trace Viewer
In Claude Code, type:

```text
/trace
```

A local browser window opens showing your harness live (runs 100% locally on your computer; API keys and email addresses are masked automatically).

### 3. Run the Included Demo Job
Paste this single sentence into Claude Code:

```text
Draft a client follow-up email from business-brain/examples/sample-call-notes.md
```

Watch the trace window as Claude Code:
1. Reads `CLAUDE.md` and the `client-follow-up` **Skill**
2. Pulls your voice, offers, and example from **Business Brain**
3. Writes the draft into `outputs/`
4. Runs `checks/check_follow_up.mjs` — if any countable rule fails, it fixes the draft and retries automatically
5. Hands the draft to **fresh-eyes-reviewer** (a second Claude) for tone and clarity
6. Brings the finished email back ready for your yes

### 4. Make It Yours (5 Minutes)
1. Fill in the three short templates in `business-brain/`:
   - `business-brain/about-my-business.md`
   - `business-brain/offers.md`
   - `business-brain/voice-and-rules.md`
2. Replace `business-brain/examples/sample-follow-up-email.md` with 2–3 of your own real sent emails.
3. Whenever you spot something you want done differently, tell Claude Code:
   > *"Save that rule back into `business-brain/voice-and-rules.md` so you follow it every time."*

---

## Build Your Own Skills (Using Anthropic's Official `skill-creator`)

When you are ready to create a skill for your own weekly job, install Anthropic's official `skill-creator` directly inside Claude Code:

```text
/plugin install skill-creator@claude-plugins-official
```

*(If your Claude Code install does not have the official marketplace added yet, run `/plugin marketplace add anthropics/claude-plugins-official` first.)*

Then describe one repeatable job in plain English and ask Claude Code to use `skill-creator` to build your next skill inside `.claude/skills/`.

---

## Connecting Your First Tool (Optional)

Look at `.mcp.json.example` for a safe starter template. Copy it to `.mcp.json` (which is already listed in `.gitignore` so your keys stay private) or connect Gmail, Notion, or Google Drive through Claude Code's MCP settings so Claude can pull real inputs instead of waiting for copy-paste.

---

## Moving Beyond Claude Code

Because this entire harness is plain markdown and standard folders on your computer, you are never locked into one app or model. Your `business-brain/`, `.claude/skills/`, and `checks/` move straight into tools like **Codex** or **Antigravity** whenever you want.

---

## Ready to Go Beyond One Skill?

Once your first skill is running and you want to build a full one-person business on owned AI Employees across **Marketing, Sales, and Delivery** (so you can take on twice the clients without adding hours or payroll), join the early-access waitlist for **AI Employee Business** at [aiemployeebuilders.com/ai-employee-business](https://aiemployeebuilders.com/ai-employee-business) — joining also unlocks the free **Business Owner's AI Playbook** and **AI Employee Map**.
