# Recipes

## Getting the app up

- **A dev server already running:** check it answers (`curl -sI <url>`), then
  set `base_url`.
- **Start one the project's way:** `npm run dev`, `pnpm dev`, `yarn dev`,
  `bin/rails s`, `python manage.py runserver`… Wait until it answers, run it in
  the background, and stop only the process you started (by its PID, never by
  killing whatever holds a port).
- **A static build or plain HTML** (`dist/`, `build/`, `out/`,
  `storybook-static/`): set `"serve": "./dist"` and leave out `base_url`. The
  recorder serves the folder itself and falls back to `index.html` for
  single-page apps.
- **Dev overlays** (Next.js, Vite, webpack, Astro) are hidden automatically.
  Hide anything else on camera with `"hide": ["#cookie-banner", ".intercom-launcher"]`.

## Demo data

Prefer, in order:

1. **The project's own fixtures or seed** (a seed script, a fixtures route,
   Storybook stories, a demo mode).
2. **Mocked API responses** in the storyboard:
   ```json
   "routes": [
     { "url": "**/api/leaderboard*", "json": { "rows": [{ "name": "Ada", "score": 1200 }] } },
     { "url": "**/api/me", "file": "./fixtures/me.json" }
   ]
   ```
   Globs match full URLs. Mock only what the demo needs; let the rest hit the
   dev server.
3. **A temporary harness page** with fake data, kept out of the commit.

Never record production data, other people's real data, or secrets.

## Signing in

- **Saved session:** create a Playwright storage state once and point
  `storage_state` at it. Let the user sign in by hand:
  ```bash
  npx playwright codegen --save-storage=.autodemo/auth.json http://localhost:3000/login
  ```
  They log in in the window that opens and close it. Keep the file out of git
  (it holds session cookies).
- **A test-login route or seeded test user** the project already has: call it
  in `setup` with a `js` step (`fetch('/api/test-login', { method: 'POST' })`)
  or drive its form off camera.
- **Flags in localStorage** (tour seen, terms accepted): `local_storage`.
- Never type a real password. If sign-in needs one, ask the user to create the
  storage state themselves.

## Mobile and dark mode

`--viewport mobile` (390×844, touch-dot cursor, captions scaled down) and
`--color-scheme dark`. One run per variant; name them with `--out`.

## Sizes and formats

| Where | Limit | Tip |
| --- | --- | --- |
| GitHub PR or issue | 10 MB free plans, 100 MB paid | MP4 plays inline when uploaded to GitHub itself |
| Slack | 1 GB | Plays inline |
| Discord | 10 MB free | Raise `crf` or shorten |
| README, docs, places without video | n/a | `--gif`; keep it short (under 15 s) |

## Pull requests (only when asked)

Upload the MP4 to GitHub itself so it plays inline; a link to a file elsewhere
won't. With GitHub CLI 2.99 or newer:

```bash
gh pr comment <number> --body "Demo" --attach /abs/path/demo.mp4
```

With an older `gh`, tell the user to drag the file into the PR description.
Never upload to third-party file hosts: a private repo's UI would leak.

## Troubleshooting

- **Choppy motion:** check `captureFps` in `timeline.json` (55–60 is healthy).
  Low values usually mean software rendering: make sure full Chromium is
  installed (`npx playwright install chromium`) and `AUTODEMO_BROWSER` isn't
  `shell`.
- **A step can't find its target:** run `--dry-run`, open the scene
  screenshots, and read the accessibility tree again. Prefer role and name.
- **Strict mode error (many matches):** add `"nth": 0` or a more exact name
  (`[name="Farm"s]`).
- **Blank or loading frames at the start:** move the first `open` and its
  `wait_for` into `setup`.
