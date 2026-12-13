---
name: client-follow-up
description: Draft a clear, on-voice client follow-up email from raw call notes using your Business Brain, verify it with the countable check script and fresh-eyes reviewer, and bring it back ready for your yes. USE WHEN user asks to draft a follow-up email, write a recap email from call notes, or run the starter demo job.
---

# Client Follow-Up Email

Turn raw client call notes into a concise, ready-to-send follow-up email that matches the business's voice, offers, and rules — without sending anything until the owner says yes.

## Step 1: Read Business Brain First
Before writing a single line, read these files:
1. `business-brain/about-my-business.md`
2. `business-brain/offers.md`
3. `business-brain/voice-and-rules.md`
4. `business-brain/examples/sample-follow-up-email.md`
5. The call notes file the user provided (if none was named, ask which file or use `business-brain/examples/sample-call-notes.md`).

## Step 2: Write the Draft Into `outputs/`
Save the draft to `outputs/client-follow-up-draft.md` using this format:

```markdown
Subject: <specific, plain subject line — no hype>

Hi <First Name>,

<1-2 sentences mirroring their exact problem from the call notes>

<1-2 sentences connecting only the matching offer from business-brain/offers.md>

<1 concrete next-step question matching the agreed next step>

<Owner First Name>
```

Keep every claim grounded strictly in the call notes and `business-brain/offers.md`. Do not invent metrics, discounts, or timelines.

## Step 3: Run the Review Loop (Code Check + Fresh Eyes)
Do not show the draft to the owner yet. Run both checks in order:

1. **Countable rules check (script):**
   ```bash
   node checks/check_follow_up.mjs outputs/client-follow-up-draft.md
   ```
   - If the script exits non-zero, read every `FAIL` line, edit `outputs/client-follow-up-draft.md` to fix it, and re-run until it prints `VERDICT: CLEAN`.

2. **Taste & clarity check (second Claude):**
   - Spawn the `fresh-eyes-reviewer` subagent and pass it the paths to `outputs/client-follow-up-draft.md`, the call notes file, and `business-brain/voice-and-rules.md`.
   - If the reviewer returns `VERDICT: FIX`, apply every fix to `outputs/client-follow-up-draft.md`, re-run `node checks/check_follow_up.mjs outputs/client-follow-up-draft.md` to confirm `VERDICT: CLEAN`, and re-check with `fresh-eyes-reviewer` until `VERDICT: PASS`.

## Step 4: Present for the Owner's Yes
Show the finished Subject + email body clearly, note that both Review Loop checks passed, and ask:
- *"Ready to send as-is, or want any tweak? If you want a change to stick for future emails, say the word and I'll save that rule back into `business-brain/voice-and-rules.md`."*

Never send an email automatically without explicit approval.
