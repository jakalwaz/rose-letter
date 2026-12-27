// The letter, the words printed on the petals, and how both travel inside a link.
export const MAX = { name: 40, letter: 280, line: 60, lines: 40 };
const KEY = '#rose=';

// SAMPLE words, shown until you write your own.
export const SAMPLE = { to: '', from: '', letter: 'I wanted to give you a flower that lasts.', lines: [] };

// Fills the petals when there are only a few lines of your own.
export const EVERYWHERE = ['I love you', 'Te amo', 'Je t’aime', 'Ich liebe dich', 'Ti amo', 'Eu te amo', 'Ik hou van jou', 'Jeg elsker deg', 'Jag älskar dig', 'Kocham cię', 'Seni seviyorum', 'Σ’ αγαπώ', 'Я тебя люблю', '愛してる', '사랑해', '我爱你', 'أحبك', 'Mahal kita', 'Te iubesc', 'Szeretlek', 'Miluji tě', 'Nakupenda'];

const text = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
export const clean = (v) => ({
  to: text(v?.to, MAX.name), from: text(v?.from, MAX.name), letter: text(v?.letter, MAX.letter),
  lines: (Array.isArray(v?.lines) ? v.lines : []).map((l) => text(l, MAX.line)).filter(Boolean).slice(0, MAX.lines),
});

export function pack(gift) {
  const { to, from, letter, lines } = clean(gift), bytes = new TextEncoder().encode(JSON.stringify([to, from, letter, lines]));
  return KEY + btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
// null unless there is a letter in it. Links get cut short and edited, so nothing in one is trusted.
export function unpack(hash) {
  if (!hash.startsWith(KEY) || hash.length > 20_000) return null;
  try {
    const bytes = Uint8Array.from(atob(hash.slice(KEY.length).replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
    const [to, from, letter, lines] = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)), gift = clean({ to, from, letter, lines });
    return gift.letter ? gift : null;
  } catch { return null; }
}

// Shares lines out between petals so that every petal gets some of yours and none is left out. With none of yours, "I love you" takes their place.
export function deal(lines, petals) {
  const mine = lines.length ? lines : EVERYWHERE, each = Math.min(mine.length, Math.max(2, Math.ceil(mine.length / petals)));
  return Array.from({ length: petals }, (_, k) => {
    const own = Array.from({ length: each }, (_, j) => ({ text: mine[(k * each + j) % mine.length] }));
    return lines.length && each < 3 ? own.flatMap((line, j) => [line, { text: EVERYWHERE[(k * 5 + j * 3) % EVERYWHERE.length], small: true }]) : own;
  });
}

// Breaks a line into rows no wider than room(y) allows. Long words, and writing without spaces, break between letters.
function wrap(text, y, step, room, width) {
  const out = [];
  let row = '', at = y;
  const push = () => { out.push({ text: row, y: at }); row = ''; at += step; };
  for (const word of text.split(/\s+/)) {
    if (width(row ? `${row} ${word}` : word) <= room(at)) { row = row ? `${row} ${word}` : word; continue; }
    if (row) push();
    for (const letter of word) { if (row && width(row + letter) > room(at)) push(); row += letter; }
  }
  if (row) push();
  return out;
}
// Lays texts out one under another, as big as they can be and still fit the shape. Always returns every word.
export function fit(texts, { top, bottom, room, biggest, smallest = 14 }, width) {
  const lay = (size, from) => texts.reduce(({ rows: all, y }, { text, small }) => {
    const step = size * (small ? 0.6 : 0.82), made = wrap(text, y + step / 2, step, room, (t) => width(t, size, small)).map((r) => ({ ...r, size, small }));
    return { rows: [...all, ...made], y: y + made.length * step + size * 0.34 };
  }, { rows: [], y: from });
  for (let size = biggest; ; size -= 3) {
    const tall = lay(size, top).y - size * 0.34 - top, spare = bottom - top - tall;
    if (spare < 0 && size > smallest) continue;
    const made = lay(size, top + Math.max(0, spare / 2)); // the shape is a little wider or narrower here, so check again
    if (made.y - size * 0.34 <= bottom + 1 || size <= smallest) return made.rows;
  }
}

// Rows of words for the small print. Your own lines come up at least every other time.
export function rows(lines, count, room, width, skip = 0) {
  let own = skip, other = skip;
  const next = (k) => { const mine = lines.length > 0 && (lines.length >= 12 || k % 2 === 0), text = mine ? lines[own++ % lines.length] : EVERYWHERE[(other++ * 7) % EVERYWHERE.length]; return { text, own: mine, w: width(text, mine) }; };
  let k = 0, word = next(k++);
  return Array.from({ length: count }, (_, i) => {
    const row = [], space = room(i);
    let used = 0;
    for (;;) {
      if (row.length && used + word.w + space * 0.03 * (row.length + 1) > space) return { row, gap: Math.max(0, space - used) / row.length };
      row.push(word); used += word.w; word = next(k++); // a word that did not fit starts the next row
    }
  });
}
