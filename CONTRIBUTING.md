# Contributing

Issues and pull requests are welcome.

1. Fork and clone, then set up the skill's own runtime once:
   ```bash
   cd skills/autodemo && npm install && npx playwright install chromium
   node scripts/doctor.mjs
   ```
2. Make your change. Keep it small and dependency-free (Playwright and ffmpeg
   are the only runtime needs).
3. Record the sample and look at the result:
   ```bash
   node skills/autodemo/scripts/record.mjs examples/sample-app.storyboard.json --gif
   ```
4. If you changed `SKILL.md`, validate it:
   ```bash
   pip install "git+https://github.com/agentskills/agentskills#subdirectory=skills-ref"
   skills-ref validate skills/autodemo
   ```
5. Add a line to `CHANGELOG.md` and open the PR. CI rehearses and records the
   sample on Ubuntu.

A recording bug is easiest to fix with the storyboard, the command you ran and
the `timeline.json` from the `.…-work` folder beside the video.
