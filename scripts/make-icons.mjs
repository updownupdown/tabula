// Renders the PWA icons from the logo (five-square T, chosen 2026-12-07). Run: npm run icons
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // dev-only, uses the machine's Playwright
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../public/', import.meta.url));
const tiles = [[13, 13, '#2FB09F'], [38.5, 13, '#D2563D'], [64, 13, '#9A4689'], [38.5, 38.5, '#337CA0'], [38.5, 64, '#EC9232']];
const art = (scale, square) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">
  <rect width="100" height="100" rx="${square ? 0 : 23}" fill="#FBF9F3"/>
  ${square ? '' : '<rect x="1" y="1" width="98" height="98" rx="22" fill="none" stroke="#E2DACA" stroke-width="2"/>'}
  <g transform="translate(50 50) scale(${scale}) translate(-50 -50)">
    ${tiles.map(([x, y, c]) => `<rect x="${x}" y="${y}" width="23" height="23" rx="5" fill="${c}"/>`).join('')}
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
