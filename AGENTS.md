# AGENTS.md

This repo publishes one Agent Skill, `autodemo`, which records demo videos of
web features.

- `skills/autodemo/` is the skill: what gets installed. `SKILL.md` is what an
  agent follows; `scripts/` is the Node recorder; `references/` is loaded on
  demand.
- `.claude-plugin/` makes the repo a Claude Code plugin marketplace.
- `examples/` holds a sample app and its storyboard; CI records it.
- `docs/demo.gif` is the README's demo, recorded from the sample.

Rules for changes:

- Keep `SKILL.md` frontmatter to the Agent Skills spec fields (`name`,
  `description`, `license`, `compatibility`, `metadata`, `allowed-tools`): other
  fields break claude.ai and API uploads. `name` must stay `autodemo`, the
  folder's name.
- Keep the skill dependency-free apart from Playwright and ffmpeg.
- Bump the version in `.claude-plugin/plugin.json`, `skills/autodemo/SKILL.md`
  (`metadata.version`) and `skills/autodemo/package.json` together, and add a
  CHANGELOG entry.
- After changing the recorder, run the sample:
  `node skills/autodemo/scripts/record.mjs examples/sample-app.storyboard.json --gif`
  and look at the contact sheet it prints.
