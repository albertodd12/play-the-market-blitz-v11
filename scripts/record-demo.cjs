// Demo recorder: plays a real 15s local round vs live SOL price and records
// video + screenshot. Run: node scripts/record-demo.cjs (server on :5173)
const { chromium } = require(process.env.HOME + '/workspace/makefun/shot-tool/node_modules/playwright-core');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
    args: ['--no-sandbox'],
  });
  const ctx = await b.newContext({
    viewport: { width: 1280, height: 800 },
    recordVideo: { dir: 'demo', size: { width: 1280, height: 800 } },
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto('http://localhost:5173', { timeout: 20000 });
  await p.waitForFunction(() => document.getElementById('price').textContent.startsWith('$5')
    || document.getElementById('price').textContent.includes('.'), { timeout: 15000 });
  await p.waitForTimeout(2500);
  await p.selectOption('#duration', '15');
  await p.click('#btn-start');
  await p.waitForTimeout(1500);
  await p.click('#btn-long');
  await p.waitForTimeout(4000);
  await p.screenshot({ path: 'demo/screenshot-round.png' });
  await p.click('#btn-short');
  await p.waitForTimeout(4000);
  await p.click('#btn-flat');
  await p.waitForTimeout(2500);
  await p.click('#btn-long');
  // wait for round end + result
  await p.waitForFunction(() => document.getElementById('result').textContent.length > 0,
    { timeout: 20000 });
  await p.waitForTimeout(2000);
  const state = await p.evaluate(() => ({
    price: document.getElementById('price').textContent,
    src: document.getElementById('price-src').textContent,
    event: document.getElementById('event-name').textContent,
    result: document.getElementById('result').textContent,
    badgeEr: document.getElementById('badge-er').textContent,
    badgeChain: document.getElementById('badge-chain').textContent,
    lb: document.getElementById('leaderboard').textContent.trim().slice(0, 160),
  }));
  console.log(JSON.stringify({ state, errors }, null, 1));
  await ctx.close();
  await b.close();
  const webm = fs.readdirSync('demo').filter((f) => f.endsWith('.webm'));
  console.log('videos:', webm);
})().catch((e) => { console.error('DEMO FAIL', e); process.exit(1); });
