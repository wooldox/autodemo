#!/usr/bin/env node
// autodemo: record a demo video of a web flow from a JSON storyboard.
//
//   node scripts/record.mjs <storyboard.json> [options]
//
//   --dry-run            rehearse: run every step fast, no video, a screenshot per scene
//   --out <file.mp4>     output path (default ~/Movies/autodemo or ~/Videos/autodemo)
//   --gif                also write a GIF next to the MP4
//   --viewport <name>    desktop | laptop | mobile (overrides the storyboard)
//   --color-scheme <s>   light | dark (overrides the storyboard)
//   --headed             show the browser window while it runs
//
// Engine: Playwright's page.screencast frames piped into ffmpeg at a fixed
// frame rate, then encoded to an H.264 MP4 that plays inline almost anywhere.
// Recording starts only after the storyboard's `setup` steps, so there is no
// blank or loading start. A failed step aborts and delivers no video.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findPlaywright, ffmpegHint, versionOk, MIN_PLAYWRIGHT } from './playwright.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = name => args.includes(name);
const opt = name => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const sbPath = args.find(a => a.endsWith('.json'));
if (!sbPath) {
  console.error('usage: record.mjs <storyboard.json> [--dry-run] [--out file.mp4] [--gif] [--viewport desktop|laptop|mobile] [--color-scheme light|dark] [--headed]');
  process.exit(2);
}
const sb = JSON.parse(fs.readFileSync(sbPath, 'utf8'));
const sbDir = path.dirname(path.resolve(sbPath));
const DRY = flag('--dry-run');
const slug = (sb.title || path.basename(sbPath, '.json'))
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '')
  .slice(0, 60);
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const defaultDir = path.join(os.homedir(), process.platform === 'darwin' ? 'Movies' : 'Videos', 'autodemo');
const outFile = path.resolve(opt('--out') || (sb.out ? path.resolve(sbDir, sb.out) : path.join(defaultDir, `${slug}-${stamp}.mp4`)));
const work = path.join(path.dirname(outFile), `.${slug}-work`);
fs.mkdirSync(work, { recursive: true });

// ---------- tools ----------
const found = findPlaywright(sb.playwright_from ? path.resolve(sbDir, sb.playwright_from) : process.cwd());
if (found.error) {
  console.error(found.error);
  process.exit(2);
}
const { pw } = found;
if (!versionOk(found.version)) {
  console.error(`Playwright ${found.version} at ${found.from} is too old: autodemo needs ${MIN_PLAYWRIGHT.join('.')} or newer (page.screencast).`);
  process.exit(2);
}
for (const tool of ['ffmpeg', 'ffprobe']) {
  if (spawnSync(tool, ['-version']).status !== 0) {
    console.error(`${tool} not found on PATH. Install ffmpeg: ${ffmpegHint()}`);
    process.exit(2);
  }
}

// ---------- settings ----------
const PRESETS = {
  desktop: { width: 1440, height: 900 },
  laptop: { width: 1280, height: 800 },
  mobile: { width: 390, height: 844, mobile: true }
};
const vpName = opt('--viewport') || sb.viewport;
const vp = { ...(PRESETS[vpName] || PRESETS.desktop), ...(typeof vpName === 'object' ? vpName : {}) };
const dsf = sb.device_scale_factor ?? 2;
const fps = sb.fps ?? 30;
const pace = {
  glide_ms: 650,
  dwell_ms: 400,
  after_click_ms: 1200,
  after_step_ms: 600,
  typing_delay_ms: 45,
  start_hold_ms: 1200,
  end_hold_ms: 2000,
  ...(sb.pace || {})
};
if (DRY)
  Object.assign(pace, {
    glide_ms: 0,
    dwell_ms: 0,
    after_click_ms: 150,
    after_step_ms: 0,
    typing_delay_ms: 0,
    start_hold_ms: 0,
    end_hold_ms: 0
  });
const cursorKind = sb.cursor ?? (vp.mobile ? 'touch' : 'arrow');
const stepTimeout = sb.step_timeout_ms ?? 10000;
const colorScheme = opt('--color-scheme') || sb.color_scheme || 'light';
const gifOpts = flag('--gif') ? { ...(typeof sb.gif === 'object' ? sb.gif : {}) } : sb.gif ? (sb.gif === true ? {} : sb.gif) : null;

// ---------- optional static server: { "serve": "./dist" } ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
let server;
let baseUrl = sb.base_url || 'http://localhost:3000';
if (sb.serve) {
  const root = path.resolve(sbDir, sb.serve);
  server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = path.join(root, rel);
    if (!file.startsWith(root)) return res.writeHead(403).end();
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) file = path.join(root, 'index.html'); // single-page apps
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
}

// ---------- browser ----------
// Full Chromium's new headless mode with the GPU on (Metal through ANGLE on a
// Mac): the default headless shell renders in software, about half the frame
// rate on canvas-heavy pages. AUTODEMO_BROWSER=shell forces the shell; if full
// Chromium isn't installed we fall back to it with a warning.
const gpuArgs = ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])];
const launch = shell =>
  pw.chromium.launch({
    headless: !flag('--headed'),
    ...(shell ? {} : { channel: 'chromium' }),
    args: [`--force-device-scale-factor=${dsf}`, ...(shell ? [] : gpuArgs)]
  });
let browser;
if (process.env.AUTODEMO_BROWSER === 'shell') browser = await launch(true);
else {
  try {
    browser = await launch(false);
  } catch (error) {
    console.warn(`Full Chromium unavailable (${error.message.split('\n')[0]}); using the headless shell, which is slower on heavy pages.`);
    browser = await launch(true);
  }
}
const context = await browser.newContext({
  baseURL: baseUrl,
  viewport: { width: vp.width, height: vp.height },
  deviceScaleFactor: dsf,
  isMobile: !!vp.mobile,
  hasTouch: !!vp.mobile,
  colorScheme,
  ...(sb.storage_state ? { storageState: path.resolve(sbDir, sb.storage_state) } : {})
});
// Mocked responses for demo data: [{ url, json? | file? | body?, status?, content_type? }]
for (const r of sb.routes || []) {
  await context.route(r.url, route =>
    route.fulfill({
      status: r.status ?? 200,
      contentType: r.content_type ?? (r.json !== undefined ? 'application/json' : undefined),
      body: r.json !== undefined ? JSON.stringify(r.json) : r.body,
      path: r.file ? path.resolve(sbDir, r.file) : undefined
    })
  );
}
if (sb.local_storage) {
  await context.addInitScript(entries => {
    for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  }, sb.local_storage);
}
const overlaySrc = fs.readFileSync(path.join(here, 'overlay.js'), 'utf8');
await context.addInitScript(`${overlaySrc}(${JSON.stringify({ cursor: cursorKind, hideSelectors: sb.hide || [] })})`);

const pages = [await context.newPage()];
let page = pages[0];
let mouse = { x: vp.width / 2, y: vp.height / 2 };

// ---------- recording: screencast frames -> fixed-rate ffmpeg pipe ----------
const raw = path.join(work, 'raw.mp4');
let ff, lastFrame, t0 = 0, pacer, firstFrameSize;
let written = 0, received = 0;
const onFrame = ({ data, viewportWidth, viewportHeight }) => {
  if (!firstFrameSize) firstFrameSize = { viewportWidth, viewportHeight, bytes: data.length };
  lastFrame = data;
  received++;
};
const pump = () => {
  if (!lastFrame) return;
  const due = Math.floor(((performance.now() - t0) * fps) / 1000);
  while (written < due) {
    ff.stdin.write(lastFrame);
    written++;
  }
};
// Capture at the delivery size, not the device-pixel size: Chrome renders at
// `dsf` (crisp text) and scales down before JPEG-encoding, the expensive step.
const maxW = sb.max_width ?? (vp.mobile ? 780 : 1920);
const capW = Math.min(maxW, vp.width * dsf);
const capture = { width: capW, height: Math.round((capW * vp.height) / vp.width / 2) * 2 };
const screencastOpts = () => ({ onFrame, size: capture, quality: 90, fps });
async function startRecording() {
  ff = spawn(
    'ffmpeg',
    ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-',
     '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '12', '-pix_fmt', 'yuv420p', raw],
    { stdio: ['pipe', 'inherit', 'inherit'] }
  );
  ff.stdin.on('error', () => {}); // ignore: a dying ffmpeg is reported by its exit code in stopRecording
  await page.screencast.start(screencastOpts());
  const until = Date.now() + 5000;
  while (!lastFrame && Date.now() < until) await page.waitForTimeout(20);
  if (!lastFrame) throw new Error('screencast produced no frames');
  t0 = performance.now();
  pacer = setInterval(pump, 1000 / fps / 2);
}
async function switchRecordingTo(next) {
  if (!DRY && t0) await page.screencast.stop();
  page = next;
  await page.bringToFront();
  if (!DRY && t0) await page.screencast.start(screencastOpts());
}
async function stopRecording() {
  clearInterval(pacer);
  pump();
  await page.screencast.stop().catch(error => console.warn('screencast stop:', error.message));
  ff.stdin.end();
  const code = await new Promise(r => ff.on('close', r));
  if (code !== 0) throw new Error(`ffmpeg exited ${code} while recording`);
}

// ---------- helpers ----------
const timeline = [];
const now = () => (t0 ? (performance.now() - t0) / 1000 : 0);
const sleep = ms => (ms > 0 ? page.waitForTimeout(ms) : null);
const abs = v => (/^[a-z]+:/i.test(v) ? v : new URL(v, baseUrl).href);
function loc(target) {
  if (typeof target === 'object') {
    const l = loc(target.target);
    return target.nth != null ? l.nth(target.nth) : l;
  }
  const m = /^(testid|label|placeholder|alt|title)=(.*)$/.exec(target);
  if (m) {
    const fn = { testid: 'getByTestId', label: 'getByLabel', placeholder: 'getByPlaceholder', alt: 'getByAltText', title: 'getByTitle' }[m[1]];
    return page[fn](m[2]);
  }
  return page.locator(target);
}
let bendSide = 1;
async function glide(x, y, ms = pace.glide_ms) {
  if (ms <= 0) {
    await page.mouse.move(x, y);
    mouse = { x, y };
    return;
  }
  // A slightly arched, eased path reads as a hand, not a robot. The overlay
  // animates it at the display's frame rate; one real mouse event lands at the end.
  const dx = x - mouse.x, dy = y - mouse.y, d = Math.hypot(dx, dy) || 1;
  const bend = Math.min(70, d * 0.12) * (bendSide = -bendSide);
  const cx = mouse.x + dx / 2 - (dy / d) * bend, cy = mouse.y + dy / 2 + (dx / d) * bend;
  await page.evaluate(a => window.__autodemo.glide(...a), [mouse.x, mouse.y, cx, cy, x, y, ms]);
  await page.mouse.move(x, y);
  mouse = { x, y };
}
async function pointAt(target) {
  const l = loc(target);
  await l.waitFor({ state: 'visible', timeout: stepTimeout });
  await l.scrollIntoViewIfNeeded({ timeout: stepTimeout });
  await sleep(DRY ? 0 : 250);
  const b = await l.boundingBox();
  if (!b) throw new Error(`no box for ${JSON.stringify(target)}`);
  await glide(b.x + b.width / 2, b.y + b.height / 2);
  return l;
}
async function demoClick(target, { double = false } = {}) {
  const l = await pointAt(target);
  if (!(await l.isEnabled())) throw new Error(`disabled: ${JSON.stringify(target)}`);
  await sleep(pace.dwell_ms);
  for (let i = 0; i < (double ? 2 : 1); i++) {
    await page.mouse.down();
    await page.waitForTimeout(70);
    await page.mouse.up();
  }
  await sleep(pace.after_click_ms);
}
const smoothScroll = (dy, ms) => page.evaluate(a => window.__autodemo.scroll(...a), [mouse.x, mouse.y, dy, DRY ? 1 : ms]);
const showCaption = text => page.evaluate(t => window.__autodemo?.caption(t), text);

// ---------- steps ----------
async function runStep(step) {
  const [kind] = Object.keys(step).filter(k => !['optional', 'note'].includes(k));
  const v = step[kind];
  switch (kind) {
    case 'open':
      await page.goto(abs(v), { waitUntil: 'domcontentloaded' });
      break;
    case 'wait_for':
      await loc(v).waitFor({ state: 'visible', timeout: v?.timeout_ms ?? stepTimeout });
      break;
    case 'wait_for_url':
      await page.waitForURL(v.startsWith('/') ? new URL(v, baseUrl).href : v, { timeout: stepTimeout });
      break;
    case 'expect': {
      const l = loc(v);
      await l.waitFor({ state: 'visible', timeout: stepTimeout });
      if (typeof v === 'object' && v.text) {
        const t = await l.innerText();
        if (!t.includes(v.text)) throw new Error(`expected "${v.text}" in ${JSON.stringify(v.target)}, got "${t.slice(0, 120)}"`);
      }
      break;
    }
    case 'click':
      await demoClick(v, { double: v?.double });
      break;
    case 'hover':
      await pointAt(v);
      await sleep(pace.after_step_ms);
      break;
    case 'move_to':
      await glide(v[0], v[1]);
      break;
    case 'type':
      await demoClick(v.target);
      await page.keyboard.type(v.text, { delay: v.delay_ms ?? pace.typing_delay_ms });
      await sleep(pace.after_step_ms);
      break;
    case 'fill':
      await loc(v.target).fill(v.text, { timeout: stepTimeout });
      break;
    case 'press':
      await page.keyboard.press(v);
      await sleep(pace.after_step_ms);
      break;
    case 'scroll':
      if (v.to) {
        await loc(v.to).evaluate(el => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
        await sleep(DRY ? 0 : (v.duration_ms ?? 900));
      } else {
        if (v.within) await pointAt(v.within);
        await smoothScroll(v.y, v.duration_ms ?? Math.min(2000, 400 + Math.abs(v.y)));
        await sleep(pace.after_step_ms);
      }
      break;
    case 'pause':
    case 'hold':
      await sleep(DRY ? 0 : v * 1000);
      break;
    case 'caption':
      await showCaption(v);
      break;
    case 'chapter': {
      const c = typeof v === 'string' ? { title: v } : v;
      await page.evaluate(([t, s]) => window.__autodemo?.chapter(t, s), [c.title, c.subtitle]);
      await sleep(DRY ? 0 : (c.duration_ms ?? 1800));
      await page.evaluate(() => window.__autodemo?.chapter(null));
      await sleep(DRY ? 0 : 400);
      break;
    }
    case 'js':
      await page.evaluate(v);
      break;
    case 'new_tab': {
      const p = await context.newPage();
      pages.push(p);
      await switchRecordingTo(p);
      await p.goto(abs(v), { waitUntil: 'domcontentloaded' });
      break;
    }
    case 'switch_tab':
      await switchRecordingTo(pages[v]);
      await sleep(pace.after_step_ms);
      break;
    case 'screenshot':
      await page.screenshot({ path: path.join(work, `${v}.png`) });
      break;
    default:
      throw new Error(`unknown step "${kind}"`);
  }
}
async function runSteps(steps, scene) {
  for (const [i, step] of steps.entries()) {
    const t = now();
    try {
      await runStep(step);
      timeline.push({ t: +t.toFixed(2), scene, step });
    } catch (error) {
      if (step.optional) {
        console.warn(`  optional step skipped (${scene} #${i + 1}): ${error.message.split('\n')[0]}`);
        continue;
      }
      error.where = `${scene} step ${i + 1}: ${JSON.stringify(step)}`;
      throw error;
    }
  }
}

// ---------- run ----------
let failed;
try {
  console.log(`${DRY ? 'Rehearsing' : 'Recording'} "${sb.title || slug}" at ${vp.width}x${vp.height}@${dsf}x, ${colorScheme}`);
  await runSteps(sb.setup || [], 'setup'); // off camera
  await page.mouse.move(mouse.x, mouse.y);
  if (!DRY) await startRecording();
  await sleep(pace.start_hold_ms);
  for (const scene of sb.scenes || []) {
    await runSteps(scene.steps || [], scene.name || 'scene');
    if (DRY) await page.screenshot({ path: path.join(work, `scene-${(scene.name || 'scene').replace(/\W+/g, '-')}.png`) });
  }
  await showCaption(null);
  await sleep(pace.end_hold_ms);
} catch (error) {
  failed = error;
  await page.screenshot({ path: path.join(work, 'error.png') }).catch(() => {}); // ignore: best-effort evidence; the failure itself is reported below
}
if (!DRY && t0) await stopRecording().catch(e => (failed ||= e));
await browser.close();
server?.close();
fs.writeFileSync(
  path.join(work, 'timeline.json'),
  JSON.stringify({ firstFrameSize, received, captureFps: t0 ? +(received / now()).toFixed(1) : 0, timeline }, null, 2)
);

if (failed) {
  console.error(`\nFAILED at ${failed.where || 'startup'}\n${failed.message.split('\n').slice(0, 4).join('\n')}`);
  console.error(`No video delivered. Evidence: ${path.join(work, 'error.png')}`);
  process.exit(1);
}
if (DRY) {
  console.log(`\nRehearsal passed. Scene screenshots: ${work}`);
  process.exit(0);
}

// ---------- final encode: H.264 MP4 that plays inline almost anywhere ----------
const run = argv => spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...argv], { stdio: 'inherit' }).status === 0;
if (!run(['-i', raw, '-vf', `scale='min(${maxW},iw)':-2:flags=lanczos`, '-c:v', 'libx264', '-preset', 'slow', '-crf', String(sb.crf ?? 20),
  '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', outFile])) {
  console.error('final encode failed; raw recording kept at', raw);
  process.exit(1);
}
const info = JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=width,height', '-of', 'json', outFile]).stdout.toString());
const dur = +info.format.duration;
const sheet = path.join(work, 'contact.png');
run(['-i', outFile, '-vf', `fps=8/${Math.max(dur, 1).toFixed(2)},scale=480:-2,tile=4x2`, '-frames:v', '1', sheet]);
fs.rmSync(raw, { force: true });
const mb = f => fs.statSync(f).size / 1e6;
console.log(`\nDone: ${outFile}`);
console.log(`  ${info.streams[0].width}x${info.streams[0].height}, ${dur.toFixed(1)} s, ${mb(outFile).toFixed(1)} MB${mb(outFile) > 10 ? ' (over 10 MB, the free-plan limit on GitHub and Discord: raise crf or shorten)' : ''}`);

// ---------- optional GIF, for READMEs and places that don't play video ----------
if (gifOpts) {
  const gif = outFile.replace(/\.mp4$/i, '') + '.gif';
  const gw = gifOpts.width ?? (vp.mobile ? 390 : 960);
  const gfps = gifOpts.fps ?? 12;
  // One palette for the whole clip; only changed rectangles are re-dithered, which keeps UI GIFs small.
  const ok = run(['-i', outFile, '-vf',
    `fps=${gfps},scale=${gw}:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=${gifOpts.colors ?? 128}:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`,
    '-loop', '0', gif]);
  if (ok) console.log(`  gif: ${gif} (${gw}px, ${gfps} fps, ${mb(gif).toFixed(1)} MB${mb(gif) > 10 ? ': over 10 MB, lower width, fps or colors' : ''})`);
  else console.error('  gif encode failed; the MP4 is fine');
}
console.log(`  contact sheet: ${sheet}\n  timeline: ${path.join(work, 'timeline.json')}`);
