// Renders the brand mark into the PNGs that @capacitor/assets expects, plus
// the web icon.  node scripts/render-brand.mjs [chromePath]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = process.argv[2] ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const mark = readFileSync('assets/logo-mark.svg', 'utf8');
const markUri = `data:image/svg+xml;base64,${Buffer.from(mark).toString('base64')}`;
const BG = 'radial-gradient(120% 90% at 50% 20%, #5a48d6 0%, #3a2f9a 45%, #1b1f4b 100%)';

const b = await puppeteer.launch({ executablePath: CHROME, headless: true });
const page = await b.newPage();
async function render(file, size, html) {
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  await page.setContent(`<html><body style="margin:0">${html}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file, omitBackground: true });
}
mkdirSync('assets', { recursive: true });
// Full-bleed legacy icon
await render('assets/icon-only.png', 1024, `<div style="width:1024px;height:1024px;background:${BG};display:grid;place-items:center">
  <img src="${markUri}" style="width:1024px;height:1024px"></div>`);
// Adaptive icon: foreground scaled so Pip + hand fill the launcher mask (hand may crop at the bottom, as in the full-bleed icon)
await render('assets/icon-foreground.png', 1024, `<div style="width:1024px;height:1024px;display:grid;place-items:center">
  <img src="${markUri}" style="width:1000px;height:1000px;margin-top:40px"></div>`);
await render('assets/icon-background.png', 1024, `<div style="width:1024px;height:1024px;background:${BG}"></div>`);
// Splash (light and dark identical: the game is always dark-themed)
const splash = `<div style="width:2732px;height:2732px;background:#14163a;display:grid;place-items:center">
  <img src="${markUri}" style="width:900px;height:900px"></div>`;
await render('assets/splash.png', 2732, splash);
await render('assets/splash-dark.png', 2732, splash);
await b.close();

// Web favicon/app icon: mark on the gradient tile, as SVG.
writeFileSync('public/icon.svg', mark
  .replace('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs><radialGradient id="tile" cx="50%" cy="20%" r="90%"><stop offset="0" stop-color="#5a48d6"/><stop offset=".45" stop-color="#3a2f9a"/><stop offset="1" stop-color="#1b1f4b"/></radialGradient></defs><rect width="1024" height="1024" rx="224" fill="url(#tile)"/>`));
console.log('Brand assets rendered.');
