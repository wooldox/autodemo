# autodemo

**Ask your AI coding agent for a demo video of a feature. Get an MP4.**

<p align="center">
  <img src="docs/demo.gif" width="720" alt="autodemo recording a leaderboard: the cursor glides to a tab, clicks with a ripple, types a search and opens a player, with captions explaining each step">
</p>

Tell your agent *"make me a demo video of the new leaderboard"*. It opens your
app in a real browser and clicks through the flow the way you would. You get a
crisp MP4 with a visible cursor, click ripples and captions, ready to drop into
a GitHub PR, Slack, Linear, Notion or anywhere else that plays video. Add a GIF
for READMEs and docs.

No screen recorder, no window to keep still, nothing uploaded anywhere.

Works with Claude Code, Codex, Cursor, GitHub Copilot, Gemini CLI, OpenCode and
any other agent that reads [Agent Skills](https://agentskills.io).

## What you get

- **Looks hand-made:** the cursor glides along an eased curve, every press shows
  a ripple, and the pacing gives viewers time to read
- **Crisp and smooth:** rendered at 2x, 30 fps, H.264 with fast start; a
  20-second demo is usually 1–5 MB
- **Honest:** the agent rehearses the flow first, and a step that fails stops
  the run, so you never get a video of a broken feature
- **Desktop, mobile and dark mode:** phone-size runs show a touch dot instead of
  a cursor
- **Demo data built in:** mock API responses, saved sign-in sessions, a static
  file server for builds
- **Re-runnable:** the flow is saved as a short JSON storyboard, so recording it
  again after a change is one command
- **Private:** everything runs on your machine

## Install

**Any agent** ([skills.sh](https://skills.sh)):

```bash
npx skills add wooldox/autodemo
```

Add `-a claude-code`, `-a codex`, `-a cursor` (and so on) to pick the agent, and
`-g` to install it for all your projects.

<details>
<summary><b>Claude Code</b> (plugin)</summary>

```
/plugin marketplace add wooldox/autodemo
/plugin install autodemo@autodemo
```

Then just ask, or type `/autodemo:autodemo`. Or copy `skills/autodemo` into `~/.claude/skills/`.
</details>

<details>
<summary><b>Codex</b></summary>

```bash
npx skills add wooldox/autodemo -a codex
```

Or copy `skills/autodemo` into `~/.agents/skills/`.
</details>

<details>
<summary><b>Gemini CLI</b></summary>

```bash
gemini skills install https://github.com/wooldox/autodemo --path skills/autodemo
```
</details>

<details>
<summary><b>Copilot, Cursor, OpenCode and others</b></summary>

```bash
npx skills add wooldox/autodemo -a <agent>
```

Or copy `skills/autodemo` into your agent's skills folder: `.github/skills/`,
`.cursor/skills/`, `~/.agents/skills/`…
</details>

### Requirements

- Node 18 or newer
- ffmpeg: `brew install ffmpeg`, `sudo apt install ffmpeg` or `winget install ffmpeg`
- Playwright 1.64+ with Chromium. autodemo uses your project's Playwright when
  it has one. Otherwise, run once in the skill's folder:

  ```bash
  npm install && npx playwright install chromium
  ```

Check everything with `node scripts/doctor.mjs` (in the skill's folder): it
prints the fix for anything missing.

autodemo needs a real browser, so it runs in local coding agents. It won't run
on claude.ai or the Claude API, which have no browser.

## Use it

Just ask:

> make a demo video of the checkout flow
>
> record the settings page on mobile, in dark mode, with a GIF
>
> /autodemo the new leaderboard

The agent finds the page and shows you a shot list. It rehearses, records,
checks a strip of frames for anything private, and gives you the file. Videos
go to `~/Movies/autodemo` on macOS and `~/Videos/autodemo` elsewhere.

You can ask for mobile or desktop size, dark mode, captions or none, title
cards, slower or faster pacing, a GIF, a size cap (GitHub and Discord allow
10 MB on free plans), or a PR attachment.

## Run it yourself

The agent writes the storyboard, but you can run one directly:

```bash
node skills/autodemo/scripts/record.mjs examples/sample-app.storyboard.json --gif
```

| Flag | Does |
| --- | --- |
| `--dry-run` | Rehearse every step fast, no video |
| `--out <file.mp4>` | Where to save it |
| `--gif` | Also write a GIF |
| `--viewport desktop\|laptop\|mobile` | Screen size |
| `--color-scheme light\|dark` | Light or dark mode |
| `--headed` | Watch the browser while it records |

The storyboard format, every step and every option:
[references/storyboard.md](skills/autodemo/references/storyboard.md). Demo data,
sign-in and PR uploads: [references/recipes.md](skills/autodemo/references/recipes.md).

## How it works

A small Node script reads the storyboard and drives Chromium through
Playwright. It draws the cursor, ripples and captions inside the page, so a
headless browser still shows a pointer. The browser's frames are piped straight
into ffmpeg, which avoids Playwright's built-in recorder (VP8 at 1 Mbps, which
blurs text). Chromium runs headless with the GPU on, so canvas-heavy pages stay
smooth.

```
skills/autodemo/
├── SKILL.md              instructions your agent follows
├── scripts/record.mjs    the recorder
├── scripts/overlay.js    cursor, ripples, captions, title cards
├── scripts/doctor.mjs    checks Node, ffmpeg, Playwright, Chromium
└── references/           storyboard format and recipes
```

## License

[MIT](LICENSE)
