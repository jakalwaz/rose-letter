import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX, clean, deal, fit, pack, rows, unpack } from '../site/js/words.js';
import { CORNERS, MOVING, PETALS, READ, mesh, skin, triangles } from '../site/js/rose.js';
import { PAGE, STOPS, camera } from '../site/js/camera.js';
import { FILM, fileName, filmLength, reads, shot } from '../site/js/film.js';
import { clearFrom, gridOf } from './clear.js';

test('a letter survives its link, accents, emoji and all', () => {
  const gift = clean({ to: 'Zoë', from: 'J', letter: 'hello 🌹\nline two', lines: ['one', ' ', '愛してる'] });
  assert.deepEqual(unpack(pack(gift)), gift); assert.deepEqual(gift.lines, ['one', '愛してる']);
});
test('links made by the first version still open', () => {
  assert.deepEqual(unpack('#rose=WyJBIiwiQiIsImhlbGxvIixbIm9uZSJdXQ'), { to: 'A', from: 'B', letter: 'hello', lines: ['one'] });
});
test('broken and oversized links are refused or trimmed', () => {
  const good = pack({ letter: 'hello there' });
  for (const bad of ['', '#rose=', '#rose=%%', good.slice(0, -4), pack({ letter: ' ' }), `#rose=${'A'.repeat(30_000)}`]) assert.equal(unpack(bad), null, bad.slice(0, 20));
  assert.equal(clean({ letter: 'x', lines: Array(99).fill('y') }).lines.length, MAX.lines);
  assert.deepEqual(clean({ to: 5, lines: 'no' }), { to: '', from: '', letter: '', lines: [] });
});
test('small print holds your own lines, and rows never overflow', () => {
  const made = rows(['mine'], 32, () => 1000, (t) => t.length * 20);
  assert.ok(made.every(({ row, gap }) => row.some((w) => w.own) && gap >= 0));
  assert.ok(rows(['x'.repeat(60)], 4, () => 1000, () => 1200).every(({ row }) => row.length === 1), 'a very long line still ends');
});
test('every line you write gets a petal you can read', () => {
  for (const n of [1, 3, 5, 11, 40]) {
    const lines = Array.from({ length: n }, (_, i) => `line ${i}`), dealt = deal(lines, READ);
    assert.equal(dealt.length, READ); assert.deepEqual(new Set(dealt.flat().filter((l) => !l.small).map((l) => l.text)), new Set(lines));
    assert.ok(dealt.every((texts) => texts.some((l) => lines.includes(l.text))));
  }
  assert.ok(deal([], READ).every((texts) => texts.length > 1), 'with none of yours there is still something to read');
});
test('lines on a petal stay whole, inside the shape, and lose no letters', () => {
  const width = (t, size) => t.length * size * 0.45, room = (y) => 700 - y * 0.6;
  for (const texts of [['a short one'], Array(8).fill('word '.repeat(12).trim()), ['x'.repeat(60)], ['愛してる'.repeat(15)]]) {
    const made = fit(texts.map((text) => ({ text })), { top: 100, bottom: 550, room, biggest: 118 }, width);
    assert.equal(made.map((r) => r.text).join('').replaceAll(' ', ''), texts.join('').replaceAll(' ', ''));
    assert.ok(made.every((r) => width(r.text, r.size) <= room(r.y) + r.size && r.y > 100 && r.y < 550), JSON.stringify(made.at(-1)));
  }
});
test('nothing covers the words on any petal you can read', () => {
  assert.equal(STOPS.length, READ);
  for (const stop of STOPS) for (const s of [-0.4, 0, 0.4]) assert.ok(clearFrom(stop, s) <= PAGE.from + 0.03, `petal ${stop.id} at ${s}: ${clearFrom(stop, s)}`);
});
test('the words read the right way up from where you stand', () => {
  for (const stop of STOPS) {
    const m = camera(1, stop.yaw, 0, 0.5).matrix, see = ([x, y, z]) => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w]; };
    const g = gridOf(stop.id), at = (s, v) => see(g.at(Math.round(((s + 1) / 2) * g.nu), Math.round(v * g.nv)));
    assert.ok(at(0, PAGE.from)[1] > at(0, PAGE.to)[1], 'first line above last'); assert.ok(at(-0.5, 0.8)[0] < at(0.5, 0.8)[0], 'not mirrored');
    for (const [s, v] of [[-0.5, 0.7], [0.5, 0.7], [0, PAGE.from], [0, PAGE.to]]) assert.ok(at(s, v).every((c) => Math.abs(c) < 1), 'in the picture');
  }
});
test('the shape is whole at every stage of the bloom', () => {
  for (const b of [0, 0.3, 0.7, 1]) { const m = mesh(b); assert.ok(m.every(Number.isFinite)); assert.equal(m.length / 6, CORNERS); }
  assert.equal(skin().length / 6, CORNERS); assert.ok(CORNERS < 65536 && triangles().reduce((a, b) => Math.max(a, b)) < CORNERS);
  const reach = (b) => { const m = mesh(b, MOVING.slice(0, PETALS)); let r = 0; for (let i = 0; i < m.length; i += 6) r = Math.max(r, Math.hypot(m[i], m[i + 2])); return r; };
  assert.ok(reach(1) > reach(0) * 2, 'it opens');
});
test('the video stays on every petal that carries a line of yours', () => {
  for (const n of [0, 1, 2, 3, 4, 5, 8, 10, 11, 12, 40]) {
    const lines = Array.from({ length: n }, (_, i) => `line number ${i}`), stays = reads(lines), seen = new Set(deal(lines, READ).slice(0, stays.length).flat().map((l) => l.text));
    assert.ok(lines.every((l) => seen.has(l)), `${n} lines`); assert.ok(stays.length >= 2 && stays.length <= READ);
    const gift = { letter: 'hi', lines }, long = filmLength(gift), end = shot(long - FILM.end - 0.5, gift).yaw, last = STOPS[(stays.length - 1) % READ].yaw;
    assert.ok(Math.abs(Math.sin((end - last) / 2)) < 1e-6, `${n} lines end facing petal ${stays.length}`);
  }
});
test('the camera works all the way in and all the way round', () => { for (const c of [0, 0.45, 0.6, 1]) for (let yaw = -7; yaw < 7; yaw += 0.37) assert.ok(camera(c, yaw, 0, 0.5).matrix.every(Number.isFinite), `${c} ${yaw}`); });
test('the video starts on the letter, ends on the words, and its name is safe', () => {
  const gift = { letter: 'x'.repeat(280), lines: [] }, long = filmLength(gift), start = shot(1, gift), end = shot(long - 1, gift);
  assert.equal(start.card, 1); assert.equal(start.shown, 0); assert.equal(end.card, 0); assert.equal(end.close, 1); assert.equal(end.bloom, 1); assert.ok(long < 35);
  assert.equal(fileName({ to: 'Zoë/../<x>' }, 'video/mp4;codecs=avc1'), 'rose for Zoëx.mp4'); assert.equal(fileName({ to: '' }, 'video/webm'), 'rose.webm');
});
