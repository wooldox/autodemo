#!/usr/bin/env node
// autodemo doctor: checks everything the recorder needs and prints the fix
// for anything missing. Exit 0 when ready to record.
//
//   node scripts/doctor.mjs [project-dir]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { findPlaywright, ffmpegHint, versionOk, MIN_PLAYWRIGHT, SKILL_DIR } from './playwright.mjs';

let ok = true;
const pass = msg => console.log(`  ok    ${msg}`);
const fail = (msg, fix) => {
  ok = false;
  console.log(`  FAIL  ${msg}\n        fix: ${fix}`);
};

console.log('autodemo doctor\n');

const [major] = process.versions.node.split('.').map(Number);
if (major >= 18) pass(`Node ${process.versions.node}`);
else fail(`Node ${process.versions.node} is too old`, 'install Node 18 or newer');

for (const tool of ['ffmpeg', 'ffprobe']) {
  const r = spawnSync(tool, ['-version']);
  if (r.status === 0) pass(`${tool}: ${r.stdout.toString().split('\n')[0].slice(0, 60)}`);
  else fail(`${tool} not on PATH`, ffmpegHint());
}

const found = findPlaywright(process.argv[2] || process.cwd());
const installFix = `cd "${SKILL_DIR}" && npm install && npx playwright install chromium`;
if (found.error) fail('Playwright not found', installFix);
else if (!versionOk(found.version))
  fail(`Playwright ${found.version} (from ${found.from}) is older than ${MIN_PLAYWRIGHT.join('.')}`, installFix);
else {
  pass(`Playwright ${found.version} (from ${found.from})`);
  const exe = found.pw.chromium.executablePath();
  if (!fs.existsSync(exe)) fail('Chromium for this Playwright is not installed', `cd "${found.from}" && npx playwright install chromium`);
  else {
    try {
      const browser = await found.pw.chromium.launch({ channel: 'chromium' });
      const page = await browser.newPage();
      if (typeof page.screencast?.start !== 'function') fail('this Playwright has no page.screencast', installFix);
      else pass('Chromium launches headless, with screencast');
      await browser.close();
    } catch (error) {
      try {
        const browser = await found.pw.chromium.launch();
        await browser.close();
        pass('Chromium headless shell launches (full Chromium missing: slower on heavy pages)');
      } catch (inner) {
        fail(`Chromium won't launch: ${(inner ?? error).message.split('\n')[0]}`, `cd "${found.from}" && npx playwright install --with-deps chromium`);
      }
    }
  }
}

console.log(ok ? '\nReady to record.' : '\nFix the items above, then run the doctor again.');
process.exit(ok ? 0 : 1);
