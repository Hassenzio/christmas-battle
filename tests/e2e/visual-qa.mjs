import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '../..');
const outDir = resolve(root, 'tests/e2e/screenshots');
mkdirSync(outDir, { recursive: true });

const execPath = resolve(
  os.homedir(),
  '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux-arm64/chrome-headless-shell',
);

const screens = [
  ['home', '#/'],
  ['join', '#/demo/join'],
  ['board', '#/demo/board'],
  ['prep', '#/demo/prep'],
  ['quiz', '#/demo/quiz'],
  ['reveal', '#/demo/reveal'],
  ['winner', '#/demo/winner'],
  ['power', '#/demo/power'],
  ['manga', '#/demo/manga-elvira'],
  ['podium', '#/demo/podium'],
  ['master', '#/demo/master'],
];

const port = 5199;
const server = spawn('node', [resolve(root, 'node_modules/vite/bin/vite.js'), '--port', String(port), '--strictPort'], {
  cwd: root,
  stdio: ['ignore', 'pipe', 'pipe'],
});

await new Promise((res, rej) => {
  const timeout = setTimeout(() => rej(new Error('Vite dev server timeout')), 15000);
  server.stdout.on('data', (chunk) => {
    if (chunk.toString().includes(String(port))) {
      clearTimeout(timeout);
      res();
    }
  });
  server.stderr.on('data', (chunk) => process.stderr.write(chunk));
});

const consoleErrors = [];
let browser;
try {
  browser = await chromium.launch({
    executablePath: execPath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (!txt.includes('logo.webp') && !txt.includes('backdrops/stage')) {
        consoleErrors.push(txt);
      }
    }
  });
  page.on('pageerror', (err) => consoleErrors.push(err.message));

  for (const [name, hash] of screens) {
    await page.goto(`http://127.0.0.1:${port}/christmas-battle/${hash}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(name === 'manga' ? 1900 : 750);
    await page.screenshot({ path: resolve(outDir, `${name}.png`), fullPage: false });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    console.log(`[390x844] ${name}: ok (overflow=${overflow})`);
  }

  // Quick 360x780 compact phone check
  await page.setViewportSize({ width: 360, height: 780 });
  for (const [name, hash] of [['board_360', '#/demo/board'], ['quiz_360', '#/demo/quiz'], ['power_360', '#/demo/power']]) {
    await page.goto(`http://127.0.0.1:${port}/christmas-battle/${hash}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await page.screenshot({ path: resolve(outDir, `${name}.png`), fullPage: false });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    console.log(`[360x780] ${name}: ok (overflow=${overflow})`);
  }

  console.log(`Console errors (excl. expected fallback assets): ${consoleErrors.length}`);
  if (consoleErrors.length) console.log(consoleErrors);
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
