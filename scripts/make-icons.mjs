// Renders the PWA icons from the logo (option 11, "Five stones"). Run: npm run icons
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // dev-only, uses the machine's Playwright
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../public/', import.meta.url));
const art = (scale, square) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">
  <rect width="100" height="100" rx="${square ? 0 : 23}" fill="#EFE9DC"/>
  <g transform="translate(50 50) scale(${scale}) translate(-50 -50)">
    <path d="M25 12V88M50 12V88M75 12V88M12 25H88M12 50H88M12 75H88" stroke="#C9C0AE" stroke-width="2.5"/>
    <g fill="#1D1B17"><circle cx="25" cy="25" r="11"/><circle cx="50" cy="25" r="11"/><circle cx="75" cy="25" r="11"/><circle cx="50" cy="50" r="11"/><circle cx="50" cy="75" r="11"/></g>
    <g fill="#fff" opacity=".2"><circle cx="21.5" cy="21.5" r="3"/><circle cx="46.5" cy="21.5" r="3"/><circle cx="71.5" cy="21.5" r="3"/><circle cx="46.5" cy="46.5" r="3"/><circle cx="46.5" cy="71.5" r="3"/></g>
  </g>
</svg>`;
const jobs = [
  ['icon-192.png', 192, 1, false],
  ['icon-512.png', 512, 1, false],
  ['icon-maskable-512.png', 512, 0.78, true],
  ['apple-touch-icon.png', 180, 0.9, true],
];
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, scale, square] of jobs) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${art(scale, square)}</body></html>`);
  await page.screenshot({ path: out + name, omitBackground: true });
}
await browser.close();
console.log('icons written');
