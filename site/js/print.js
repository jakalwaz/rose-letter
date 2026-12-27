// The sheet the petals are printed from: a page for each petal you can read, and four pages of small print for the rest.
import { PETALS, READ, girth, petal } from './rose.js';
import { PAGE, STOPS } from './camera.js';
import { deal, fit, rows } from './words.js';

export const SHEET = { w: 2048, h: 4096, read: { w: 1024, h: 608, from: 0.5, to: 1 }, fill: { w: 1024, h: 832 } };
const HAND = '"Reenie Beanie", "Segoe Print", cursive', PRINT = 'Overlock, "Segoe UI", sans-serif';
const FILLROWS = 15, INSIDE = 0.6; // INSIDE: how much of the petal's width words may use

// Red holds the small print, green holds your own lines, so they can shine brighter.
export function printSheet(lines, scale = 1) {
  const canvas = Object.assign(document.createElement('canvas'), { width: SHEET.w * scale, height: SHEET.h * scale }), c = canvas.getContext('2d');
  c.scale(scale, scale); c.fillStyle = '#000'; c.fillRect(0, 0, SHEET.w, SHEET.h); c.textBaseline = 'middle'; c.textAlign = 'center'; c.globalCompositeOperation = 'lighter';
  const { read, fill } = SHEET, span = read.to - read.from;
  deal(lines, READ).forEach((texts, stop) => { // in order round the flower, so the next petal has the next lines
    const k = STOPS[stop].id - (PETALS - READ);
    // Pixels are not square on a petal, so letters are drawn stretched and come out right.
    const p = petal(PETALS - READ + k, 1), square = (read.h / (span * p.long)) / (read.w / 2 / p.wide), left = (k % 2) * read.w, top = Math.floor(k / 2) * read.h, y = (v) => ((v - read.from) / span) * read.h;
    const size = (px, small) => { c.font = small ? `italic ${px * 0.62}px ${PRINT}` : `${px}px ${HAND}`; };
    const made = fit(texts, { top: y(PAGE.from), bottom: y(PAGE.to), room: (at) => { const v = read.from + (at / read.h) * span; return read.w * girth(v) * INSIDE * (1 - 0.75 * Math.max(0, v - 0.7)) * square; }, biggest: 118 }, (t, px, small) => { size(px, small); return c.measureText(t).width; });
    for (const row of made) { size(row.size, row.small); c.fillStyle = row.small ? '#f00' : '#0f0'; c.save(); c.translate(left + read.w / 2, top + row.y); c.scale(1 / square, 1); c.fillText(row.text, 0, 0); c.restore(); }
  });
  const base = read.h * Math.ceil(READ / 2), high = fill.h / FILLROWS;
  for (let k = 0; k < 4; k++) {
    const left = (k % 2) * fill.w, top = base + Math.floor(k / 2) * fill.h, room = (i) => fill.w * girth(1 - (i + 0.5) / FILLROWS) * 0.86;
    c.textAlign = 'left';
    const type = (own, shrink = 1) => { c.font = own ? `${high * 0.95 * shrink}px ${HAND}` : `italic ${high * 0.62 * shrink}px ${PRINT}`; };
    rows(lines, FILLROWS, room, (t, own) => { type(own); return c.measureText(t).width; }, k * 5).forEach(({ row, gap }, i) => {
      let x = left + (fill.w - room(i)) / 2 + gap / 2;
      for (const { text, own, w } of row) { type(own, Math.min(1, room(i) / w)); c.fillStyle = own ? '#0c0' : '#f00'; c.fillText(text, x, top + (i + 0.5) * high); x += w + gap; } // a line too long for its row is set smaller
    });
  }
  return canvas;
}
export const fontsReady = () => Promise.all([document.fonts.load(`40px ${HAND}`), document.fonts.load(`40px ${PRINT}`)]).catch(() => {}); // without them the next font in the list is used
