---
name: autodemo
description: Record a demo video (MP4, optional GIF) of a web app feature, like a person screen-recording it. The agent drives a real browser through the flow (open, click, scroll, type, switch tabs) with a visible cursor, click ripples and optional captions, and saves a crisp video ready for a GitHub PR, Slack, Linear or Notion. Use when the user asks for a demo video, screen recording, walkthrough, screencast, GIF of a feature, or "record a video of" a page or flow. Not for still screenshots.
license: MIT
compatibility: Needs Node 18+, ffmpeg on PATH and Playwright 1.64+ with Chromium (the project's own, or installed in this skill's folder). Runs a local browser, so it works in local coding agents, not in sandboxes without network or a browser.
metadata:
  author: wooldox
  version: 0.1.0
---

# autodemo

Output: an H.264 MP4 (and a GIF on request) that plays inline in GitHub PRs,
Slack, Linear, Notion and most chat tools, plus a contact sheet to check before
sharing. The engine is `scripts/record.mjs` in this skill's folder: it reads a
JSON storyboard, drives Chromium through Playwright, draws a fake cursor, click
ripples and captions in the page (headless video has no real pointer), and pipes
the browser's frames into ffmpeg.

All script paths below are relative to the folder that contains this
SKILL.md. Run them with `node <that folder>/scripts/<file>`.

## Steps

1. **Check the tools once:** `node scripts/doctor.mjs [project-dir]`. It
   prints the exact fix for anything missing (ffmpeg, Playwright, Chromium).
   Run installs only with the user's go-ahead.
2. **Find what to show.** From the user's words, the ticket or the branch diff
   (`git diff --name-only $(git merge-base origin/main HEAD)`), name the page
   and the 1–3 things a viewer must see. Lead with the result: what's new should
   be on screen within the first 3 seconds. Aim for 10–40 seconds.
3. **Get the app running with demo data.** Use a dev server that already
   answers, or start one the project's way, and stop only a server you started.
   For sign-in, seed data, mocked APIs and static builds, see
   `references/recipes.md`. Never use production data, real accounts' secrets
   or real credentials, and never type a password.
4. **Explore the live page.** Open it with your browser tools (or a quick
   Playwright script) and read the accessibility tree. Pick targets by role and
   name (`role=tab[name="Past"]`), then visible text, then test id; plain CSS
   last.
5. **Write the storyboard** to a scratch folder, e.g. `<tmp>/autodemo/<slug>.json`.
   Schema: `references/storyboard.md`. Put sign-in, seeding and the first page
   load in `setup` (off camera). Put an `expect` after each state change, so a
   broken flow fails instead of recording a misleading demo. A caption comes
   after its evidence is on screen, never before.
6. **Show the shot list** in chat (scenes, one line each, rough seconds) and go
   on unless the user wants changes. Don't wait when they asked for no questions.
7. **Rehearse:** `node scripts/record.mjs <storyboard> --dry-run`. No video, no
   pacing; every step must pass, and it saves a screenshot per scene. Fix and
   repeat until it passes.
8. **Record:** the same command without `--dry-run`. Add `--gif` for a GIF too,
   `--viewport mobile` for a phone-size run, `--color-scheme dark`, or
   `--out <file.mp4>`. A failure prints the step and saves `error.png`; nothing
   is delivered.
9. **Check before sharing.** Look at the contact sheet it prints (an image).
   Confirm the flow is visible, nothing private shows (real names, emails,
   balances, keys), and no error toast or dev overlay slipped in. Keep the MP4
   under 10 MB (the free-plan limit on GitHub and Discord): raise `crf` to
   22–24 or shorten. To check one moment:
   `ffmpeg -ss <seconds> -i out.mp4 -frames:v 1 frame.png`.
10. **Deliver:** give the absolute path, and reveal it if the user is local
    (`open -R <file>` on macOS, `explorer /select,<file>` on Windows,
    `xdg-open <folder>` on Linux). Mention the storyboard path: re-recording
    after a change is one command.

Only when asked, attach the video to a pull request: see "Pull requests" in
`references/recipes.md`. Never upload to third-party hosts.
