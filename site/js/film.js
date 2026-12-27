// Records the letter, the bloom and a slow close look at the words as an upright video.
import { READ, smooth } from './rose.js';
import { STOPS, stopAfter, toward } from './camera.js';
import { deal, fit } from './words.js';

export const FILM = { w: 1080, h: 1920, fps: 30, gather: 2.6, bloom: 5.6, dive: 2.8, turn: 2, end: 0.7 };
const BITS = 4_500_000, CARD = { x: 110, y: 560, w: 860, h: 800, pad: 76 };
const TYPES = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp9', 'video/webm'];

// The first kind of video this browser can make, or undefined.
export const kindOfFilm = () => (typeof MediaRecorder === 'function' && HTMLCanvasElement.prototype.captureStream ? TYPES.find((t) => MediaRecorder.isTypeSupported(t)) : undefined);
export const fileName = (gift, type) => `rose${gift.to ? ` for ${gift.to.replace(/[^\p{L}\p{N} '-]/gu, '').trim()}` : ''}`.trimEnd() + (type.includes('mp4') ? '.mp4' : '.webm');
export const holdFor = (letter) => Math.min(9, 2.6 + letter.length * 0.045); // seconds needed to read the letter
// Seconds to stay on each petal: as many petals as it takes to show every line once, two at least.
export const reads = (lines) => {
  const pages = deal(lines, READ), own = (page) => page.filter((l) => !l.small), count = Math.max(2, Math.ceil(lines.length / own(pages[0]).length));
  return pages.slice(0, count).map((page) => Math.max(3.2, 1.2 + own(page).reduce((n, l) => n + l.text.length, 0) * 0.05));
};
const readingFor = (lines) => reads(lines).reduce((sum, s) => sum + s + FILM.turn, -FILM.turn);
export const filmLength = ({ letter, lines }) => holdFor(letter) + FILM.gather + FILM.bloom + FILM.dive * 0.7 + readingFor(lines) + FILM.end;

// Which way to face, t seconds after the first petal came into view.
function facing(t, lines) {
  let stop = STOPS[0], yaw = stop.yaw, leave = 0;
  for (const stay of reads(lines).slice(0, -1)) {
    const next = stopAfter(stop, 1), turn = toward(stop.yaw, next) - stop.yaw;
    leave += stay; yaw += turn * smooth((t - leave) / FILM.turn); leave += FILM.turn; stop = next;
  }
  return yaw;
}

// What the camera sees t seconds in.
export function shot(t, gift) {
  const hold = holdFor(gift.letter), g = t - hold, dive = FILM.gather + FILM.bloom - FILM.dive * 0.3, there = dive + FILM.dive;
  return {
    card: 1 - smooth(g / 0.6), gather: Math.max(0, g / FILM.gather), shown: smooth((g - FILM.gather * 0.8) / (FILM.gather * 0.35)), bloom: smooth((g - FILM.gather - 0.2) / FILM.bloom),
    close: smooth((g - dive) / FILM.dive), yaw: facing(g - there, gift.lines) - 1.5 * (1 - smooth(Math.max(0, g) / there)), fade: 1 - smooth((filmLength(gift) - t) / FILM.end),
  };
}

function drawLetter(c, gift, grain) {
  const { x, y, w, h, pad } = CARD, font = (px) => `${px}px "Reenie Beanie", "Segoe Print", cursive`;
  c.save(); c.shadowColor = 'rgb(0 0 0 / .55)'; c.shadowBlur = 80; c.shadowOffsetY = 34; c.fillStyle = '#fbf3e2'; c.fillRect(x, y, w, h); c.restore();
  if (grain) { c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = c.createPattern(grain, 'repeat'); c.fillRect(x, y, w, h); c.restore(); }
  c.fillStyle = '#33211f'; c.textBaseline = 'middle';
  const rows = fit(gift.letter.split('\n').filter((l) => l.trim()).map((text) => ({ text })), { top: y + pad, bottom: y + h - pad - (gift.from ? 90 : 0), room: () => w - pad * 2, biggest: 104 }, (t, px) => { c.font = font(px); return c.measureText(t).width; });
  c.textAlign = 'left';
  for (const r of rows) { c.font = font(r.size); c.fillText(r.text, x + pad, r.y); }
  if (gift.from) { c.textAlign = 'right'; c.font = font(84); c.fillText(gift.from, x + w - pad, y + h - pad - 10, w - pad * 2); }
}

const picture = (src) => new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; }); // plain paper if it does not load

// Draws the film in real time while recording it. The scene must not be used by anyone else until this ends.
export async function record({ scene, from, gift, track, show, progress, signal }) {
  const type = kindOfFilm(), screen = Object.assign(document.createElement('canvas'), { width: FILM.w, height: FILM.h }), c = screen.getContext('2d', { alpha: false }), grain = await picture('paper.svg');
  const card = Object.assign(document.createElement('canvas'), { width: FILM.w, height: FILM.h }), long = filmLength(gift), { x, y, w, h } = CARD;
  drawLetter(card.getContext('2d'), gift, grain);
  const paper = [(x / FILM.w) * 2 - 1, 1 - ((y + h) / FILM.h) * 2, ((x + w) / FILM.w) * 2 - 1, 1 - (y / FILM.h) * 2];
  const paint = (t) => {
    const s = shot(t, gift);
    scene.draw({ ...s, bloom: Math.round(s.bloom * 400) / 400, paper, tilt: 0, time: 3 + t });
    c.globalAlpha = 1; c.drawImage(from, 0, 0);
    if (s.card > 0) { c.globalAlpha = s.card; c.drawImage(card, 0, 0); }
    if (s.fade > 0) { c.globalAlpha = s.fade; c.fillStyle = '#060b0a'; c.fillRect(0, 0, FILM.w, FILM.h); }
  };
  scene.size(FILM.w, FILM.h); paint(0); show(screen);
  const stream = screen.captureStream(FILM.fps), parts = [];
  if (track) stream.addTrack(track);
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: BITS });
  try {
    await new Promise((done, fail) => {
      let begun = 0, last = 0;
      const step = (now) => {
        if (signal.aborted) { fail(signal.reason); return; }
        begun ||= now;
        const t = (now - begun) / 1000;
        if (t >= long) { done(); return; }
        if (now - last > 1000 / FILM.fps - 4) { last = now; paint(t); progress(t / long, long - t); }
        requestAnimationFrame(step);
      };
      // A hidden page stops drawing, which would leave a frozen picture in the middle of the film.
      document.addEventListener('visibilitychange', () => { if (document.hidden) fail(new Error('hidden')); }, { once: true, signal });
      signal.addEventListener('abort', () => fail(signal.reason), { once: true });
      recorder.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      recorder.onerror = (e) => fail(e.error ?? new Error('recorder'));
      recorder.start(1000); requestAnimationFrame(step);
    });
  } finally {
    if (recorder.state !== 'inactive') { const ended = new Promise((done) => { recorder.onstop = done; }); recorder.stop(); await ended; }
    for (const t of stream.getTracks()) t.stop();
  }
  if (!parts.length) throw new Error('empty');
  return new File(parts, fileName(gift, type), { type: type.split(';')[0] });
}
