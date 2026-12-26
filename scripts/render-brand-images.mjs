// Regenerates the app icons (public/assets/icons) and the social preview
// (public/og-image.jpg). Run with `npm run brand-images` while `npm run serve`
// is running; the output is committed so the site needs no build step.
// Icon: the logo's hangar, read from index.html, on HangarBook's navy tile.
// Social preview: the home page's own hero.
// Set CHROMIUM_PATH to use a browser other than Playwright's own.

import { chromium } from '@playwright/test';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const pub = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const icons = join(pub, 'assets/icons');
const base = process.env.BASE_URL ?? 'http://localhost:4173';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

// ---------------------------------------------------------------- icons
const mark = readFileSync(join(pub, 'index.html'), 'utf8').match(/<g id="mark"[^>]*>(.*?)<\/g>/)[1];

/**
 * HangarBook's icon tile. `margin` is the empty tile round the mark's 24-unit
 * grid, `weight` the outline added to the mark, both as a share of their size.
 */
const tile = ({ margin, weight, radius }) => {
  const scale = (64 * (1 - 2 * margin)) / 24;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><title>OptiSky</title>
<linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#113a5e"/><stop offset="1" stop-color="#0b2d4a"/></linearGradient>
<linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="22" y2="22"><stop offset="0" stop-color="#ebd6a6"/><stop offset=".55" stop-color="#c9a96b"/><stop offset="1" stop-color="#a88849"/></linearGradient>
<rect width="64" height="64" rx="${radius}" fill="url(#tile)"/>
<g transform="translate(${64 * margin} ${64 * margin}) scale(${scale.toFixed(5)})" fill="url(#gold)" stroke="url(#gold)" stroke-width="${24 * weight}" stroke-linejoin="round">${mark}</g></svg>\n`;
};

const rounded = tile({ margin: 0.07, weight: 0.011, radius: 14 });
const small = tile({ margin: 0.03, weight: 0.018, radius: 12 });
const square = tile({ margin: 0.07, weight: 0.014, radius: 0 }); // iOS rounds it itself
const maskable = tile({ margin: 0.22, weight: 0.009, radius: 0 }); // Android crops to its own shape
writeFileSync(join(icons, 'icon.svg'), rounded);

const page = await browser.newPage();
const png = async (svg, size) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}svg{display:block}body>svg{width:${size}px;height:${size}px}</style>${svg}`);
  return page.screenshot({ omitBackground: true });
};
for (const [name, svg, size] of [
  ['favicon-16', small, 16], ['favicon-32', small, 32], ['apple-touch-icon', square, 180],
  ['icon-192', rounded, 192], ['icon-512', rounded, 512], ['icon-1024', square, 1024], ['icon-maskable-512', maskable, 512],
]) writeFileSync(join(icons, `${name}.png`), await png(svg, size));

// An .ico is a small directory followed by the PNGs themselves.
const sizes = [16, 32, 48];
const images = [];
for (const size of sizes) images.push(await png(small, size));
const directory = Buffer.alloc(6 + 16 * sizes.length);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(sizes.length, 4);
let offset = directory.length;
sizes.forEach((size, i) => {
  const at = 6 + 16 * i;
  directory.writeUInt8(size, at);
  directory.writeUInt8(size, at + 1);
  directory.writeUInt16LE(1, at + 4);
  directory.writeUInt16LE(32, at + 6);
  directory.writeUInt32LE(images[i].length, at + 8);
  directory.writeUInt32LE(offset, at + 12);
  offset += images[i].length;
});
writeFileSync(join(icons, 'favicon.ico'), Buffer.concat([directory, ...images]));

// The same icons at the addresses browsers and older links try by themselves.
writeFileSync(join(pub, 'favicon.svg'), rounded);
for (const file of ['favicon.ico', 'favicon-32.png', 'apple-touch-icon.png', 'icon-512.png']) copyFileSync(join(icons, file), join(pub, file));

// ------------------------------------------------------- social preview
const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce', bypassCSP: true });
const home = await context.newPage();
await home.goto(base, { waitUntil: 'load' });
await home.addStyleTag({ content: `
  .primary-nav, .hero-foot { display: none !important; }
  .mark { width: 50px !important; height: 44px !important; }
  .wordmark { font-size: 34px !important; }
  .brand { gap: 14px !important; }
  .header-inner { height: 132px !important; max-width: none !important; padding: 0 68px !important; }
  .site-header { position: absolute !important; inset: 0 0 auto; }
  .hero { margin: 0 !important; min-height: 0 !important; height: 630px; padding: 128px 0 0 !important; }
  .hero .wrap { padding: 0 68px !important; }
  .hero h1 { font-size: 52px !important; }` });
await home.evaluate(() => document.fonts.ready);
await home.screenshot({ path: join(pub, 'og-image.jpg'), type: 'jpeg', quality: 88 });

await browser.close();
console.log('Icons and social preview written.');
