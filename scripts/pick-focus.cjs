/**
 * Picks where each thumbnail looks: the square of the board (a bit under half
 * its width) with the most going on, so a thumbnail shows pieces and clues
 * rather than empty cells. Needs the dev server running (npm run dev), since
 * the boards' colours come from the app's CSS. Writes "focus" into
 * src/app/art/boards.json. Run after npm run art: node scripts/pick-focus.cjs
 */
const { chromium } = require('playwright');
const fs = require('fs');
const FILE = 'src/app/art/boards.json';
const SIDE = 0.44;
const boards = JSON.parse(fs.readFileSync(FILE, 'utf8'));
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 1 });
  await p.goto(process.env.URL ?? 'http://localhost:5173/tabula/#/'); await p.waitForTimeout(1500);
  for (const [id, x] of Object.entries(boards)) {
    const [, , w, h] = x.vb.split(/[\s,]+/).map(Number);
    const W = 400, H = Math.round(400 * h / w);
    await p.evaluate(({ vb, svg, W, H }) => {
      document.getElementById('probe')?.remove();
      const d = document.createElement('div'); d.id = 'probe';
      d.style.cssText = 'position:fixed;left:0;top:0;z-index:9999;background:#808080';
      d.innerHTML = `<svg viewBox="${vb}" width="${W}" height="${H}">${svg}</svg>`;
      document.body.appendChild(d);
    }, { ...x, W, H });
    await p.setViewportSize({ width: W, height: Math.max(H, 10) });
    await p.waitForTimeout(60);
    const shot = (await p.screenshot()).toString('base64');
    x.focus = await p.evaluate(async ({ src, side, wf, hf }) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + src; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const { data, width, height } = g.getImageData(0, 0, c.width, c.height);
      const s = Math.round(Math.min(width, height) * side);
      let best = null;
      for (let cy = s / 2; cy <= height - s / 2; cy += 8) for (let cx = s / 2; cx <= width - s / 2; cx += 8) {
        let n = 0, sum = 0, sq = 0, sat = 0;
        for (let y = cy - s / 2; y < cy + s / 2; y += 3) for (let x = cx - s / 2; x < cx + s / 2; x += 3) {
          const i = (Math.floor(y) * width + Math.floor(x)) * 4;
          const r = data[i], gg = data[i + 1], bb = data[i + 2];
          const l = 0.3 * r + 0.59 * gg + 0.11 * bb, mx = Math.max(r, gg, bb), mn = Math.min(r, gg, bb);
          n++; sum += l; sq += l * l; sat += mx ? (mx - mn) / mx : 0;
        }
        const sd = Math.sqrt(Math.max(0, sq / n - (sum / n) ** 2));
        // Lean a little towards the middle, where boards look most like themselves.
        const off = Math.hypot(cx / width - 0.5, cy / height - 0.5);
        const score = sd + 30 * (sat / n) - 40 * off;
        if (!best || score > best.score) best = { score, cx, cy };
      }
      return best ? [+(best.cx / width).toFixed(3), +(best.cy / height).toFixed(3)] : [0.5, 0.5];
    }, { src: shot, side: SIDE, wf: w, hf: h });
    console.log(id.padEnd(16), x.focus.join(' '));
  }
  fs.writeFileSync(FILE, JSON.stringify(boards));
  await b.close();
})();
