# Storyboard reference

A storyboard is a JSON file: off-camera `setup` steps, then `scenes` of
on-camera steps. The recorder runs it top to bottom.

```json
{
  "title": "Leaderboard: past weeks",
  "base_url": "http://localhost:3000",
  "viewport": "desktop",
  "setup": [
    { "open": "/leaderboard" },
    { "wait_for": "role=table" }
  ],
  "scenes": [
    {
      "name": "Rankings",
      "steps": [
        { "caption": "The new leaderboard" },
        { "scroll": { "y": 600, "within": "role=table" } },
        { "hold": 1 }
      ]
    },
    {
      "name": "Past weeks",
      "steps": [
        { "click": "role=tab[name=\"Past weeks\"]" },
        { "expect": { "target": "role=table", "text": "Week 49" } },
        { "caption": "Past weeks are one tab away" },
        { "hold": 2 }
      ]
    }
  ]
}
```

## Command line

```
node scripts/record.mjs <storyboard.json> [--dry-run] [--out file.mp4] [--gif]
                        [--viewport desktop|laptop|mobile] [--color-scheme light|dark] [--headed]
```

| Flag | Does |
| --- | --- |
| `--dry-run` | Rehearse: every step at full speed, no video, a screenshot per scene |
| `--out` | Output MP4 path (default `~/Movies/autodemo/` on macOS, `~/Videos/autodemo/` elsewhere) |
| `--gif` | Also write a GIF beside the MP4 |
| `--viewport` | Override the storyboard's viewport |
| `--color-scheme` | Override light or dark |
| `--headed` | Show the browser window while recording |

Environment: `AUTODEMO_BROWSER=shell` forces Playwright's headless shell (software
rendering) instead of full Chromium with the GPU.

## Top-level keys

| Key | Default | Meaning |
| --- | --- | --- |
| `title` | file name | Names the output file |
| `base_url` | `http://localhost:3000` | Relative `open` paths resolve against it |
| `serve` | none | A folder to serve over a built-in static server (relative to the storyboard); sets `base_url` for you. For static builds and plain HTML |
| `playwright_from` | current folder | A folder whose `package.json` resolves Playwright; relative to the storyboard. Falls back to the skill's own install |
| `viewport` | `desktop` | `desktop` 1440×900, `laptop` 1280×800, `mobile` 390×844 with touch, or `{width, height, mobile?}` |
| `device_scale_factor` | 2 | Render scale; 2 keeps text crisp |
| `fps` | 30 | Output frame rate |
| `cursor` | `arrow` (`touch` on mobile) | `arrow`, `touch` or `none` |
| `color_scheme` | `light` | `light` or `dark` (sets `prefers-color-scheme`) |
| `storage_state` | none | Playwright storage-state JSON (cookies, localStorage) for a signed-in session |
| `local_storage` | none | `{key: value}` set before every page load (dismiss tours, banners) |
| `routes` | none | Mocked responses: `[{ "url": "**/api/scores", "json": {...} }]`; also `file`, `body`, `status`, `content_type` |
| `hide` | none | CSS selectors hidden while recording (cookie banners, chat widgets) |
| `pace` | see below | Timing overrides |
| `step_timeout_ms` | 10000 | How long a step waits for its target |
| `max_width` | 1920 (780 mobile) | Video width cap |
| `crf` | 20 | MP4 quality: lower is sharper and bigger (18–24 is sensible) |
| `gif` | off | `true` or `{ width, fps, colors }` (defaults 960 or 390 on mobile, 12, 128) |
| `out` | see `--out` | Output file, relative to the storyboard |

`pace` defaults: `glide_ms` 650 (cursor travel), `dwell_ms` 400 (rest on the
target before pressing), `after_click_ms` 1200, `after_step_ms` 600,
`typing_delay_ms` 45, `start_hold_ms` 1200, `end_hold_ms` 2000. A viewer needs
about 1.5–2 s on each new state; use `hold` for longer looks.

## Targets

A Playwright selector string: `role=button[name="Buy"]`, `text=Past weeks`,
`[data-testid=x]`, or CSS. `[name="Farm"s]` matches the name exactly and
case-sensitively. Shorthands: `testid=…`, `label=…`, `placeholder=…`, `alt=…`,
`title=…`. A target matching more than one element is an error: pass
`{ "target": "…", "nth": 0 }` to pick one.

## Steps

Each step is an object with one action key. Any step may add
`"optional": true` (skipped with a warning if it fails: for cosmetic steps such
as closing a banner that may not appear) and a `"note"` for humans.

| Step | Value | Does |
| --- | --- | --- |
| `open` | path or URL | Navigate |
| `wait_for` | target | Wait until visible |
| `wait_for_url` | path or URL glob | Wait for a navigation |
| `expect` | target or `{target, text}` | Assert visible (and containing text); fails the run otherwise |
| `click` | target or `{target, nth?, double?}` | Glide the cursor there, rest, press with a ripple, wait |
| `hover` | target | Glide there and rest |
| `move_to` | `[x, y]` | Glide to CSS-pixel coordinates |
| `type` | `{target, text, delay_ms?}` | Click the field and type visibly |
| `fill` | `{target, text}` | Set instantly (use off camera: on camera it reads as a glitch) |
| `press` | key, e.g. `Escape`, `Enter` | Keyboard press |
| `scroll` | `{y, within?, duration_ms?}` or `{to: target, duration_ms?}` | Eased scroll of the pane under the cursor (`within` glides there first), or smooth-scroll a target into view |
| `hold` / `pause` | seconds | Wait |
| `caption` | text or `null` | Show or hide the caption (bottom centre) |
| `chapter` | text or `{title, subtitle?, duration_ms?}` | Full-screen title card, then fade out |
| `js` | JavaScript string | Run in the page (best kept in `setup`) |
| `new_tab` | path or URL | Open a tab; the recording follows it |
| `switch_tab` | index (0 = first) | Bring a tab to the front; the recording follows it |
| `screenshot` | name | Save a PNG to the work folder |

## Outputs

Beside the MP4, `.<slug>-work/` holds `contact.png` (8 frames across the
video), `timeline.json` (each step's time in the video, the first frame's size
and `captureFps`, about 55–60 when healthy), `error.png` on failure, and the
per-scene screenshots of a `--dry-run`.
