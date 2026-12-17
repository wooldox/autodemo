// Find Playwright: the project's own copy first (it matches the project's
// browsers), then the one installed next to this skill (`npm install` in the
// skill folder). Returns { pw, from, version } or { error }.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MIN_PLAYWRIGHT = [1, 64];

const tryFrom = dir => {
  const req = createRequire(path.join(dir, 'package.json'));
  for (const name of ['playwright', '@playwright/test', 'playwright-core']) {
    try {
      const pw = req(name);
      if (!pw?.chromium) continue;
      let version = '0.0.0';
      try {
        version = req(`${name}/package.json`).version;
      } catch {
        // ignore: some installs hide package.json from exports; the API check below still runs
      }
      return { pw, from: dir, name, version };
    } catch {
      // ignore: not installed under this name here, try the next one
    }
  }
  return null;
};

export const findPlaywright = (projectDir = process.cwd()) => {
  const candidates = [projectDir, SKILL_DIR].filter(
    (d, i, all) => d && fs.existsSync(d) && all.indexOf(d) === i
  );
  for (const dir of candidates) {
    const found = tryFrom(dir);
    if (found) return found;
  }
  return {
    error:
      `Playwright not found (looked in ${candidates.join(' and ')}).\n` +
      `Install it once next to the skill:\n` +
      `  cd "${SKILL_DIR}" && npm install && npx playwright install chromium`
  };
};

export const versionOk = v => {
  const [maj, min] = v.split('.').map(Number);
  return maj > MIN_PLAYWRIGHT[0] || (maj === MIN_PLAYWRIGHT[0] && min >= MIN_PLAYWRIGHT[1]);
};

export const ffmpegHint = () =>
  process.platform === 'darwin'
    ? 'brew install ffmpeg'
    : process.platform === 'win32'
      ? 'winget install ffmpeg'
      : 'sudo apt install ffmpeg  (or your distro’s package manager)';
