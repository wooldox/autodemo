# Changelog

## 0.1.0 (unreleased)

First release.

- Record a web flow from a JSON storyboard to an H.264 MP4, with an optional GIF
- Fake cursor with eased, arched glides; click ripples; captions; title cards
- Rehearsal (`--dry-run`) that fails on a missing target, so a broken flow never records
- Desktop, laptop and mobile (touch) viewports; light and dark mode
- Demo data: mocked API routes, saved sign-in sessions, localStorage, a built-in static server
- Capture through `page.screencast` into ffmpeg, Chromium headless with the GPU on
- `doctor.mjs` checks Node, ffmpeg, Playwright and Chromium and prints fixes
- Packaged as an Agent Skill, a Claude Code plugin and for `npx skills add`
