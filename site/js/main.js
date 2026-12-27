import { MAX, SAMPLE, clean, pack, unpack } from './words.js';
import { smooth } from './rose.js';
import { nearestStop, stopAfter, toward } from './camera.js';
import { fontsReady } from './print.js';
import { createScene } from './scene.js';
import { setUpSaving } from './save.js';
import { play } from './sound.js';

const $ = (id) => document.getElementById(id), STORE = 'rose-letter';
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, online = location.protocol === 'https:' && !/^(localhost|127\.)/.test(location.hostname);
const GATHER = still ? 0.01 : 2.6, BLOOM = still ? 0.01 : 6, TURNING = still ? 0 : 0.16;

const received = unpack(location.hash);
const remembered = () => { try { return clean(JSON.parse(localStorage.getItem(STORE))); } catch { return clean(null); } };
const mine = received ? null : remembered();
const gift = received ?? (mine.letter ? mine : SAMPLE);

let scene = null;
try { scene = createScene($('rose')); } catch (e) { console.error(e); }

let begun = 0, close = 0, goal = 0, yaw = 0.5, tilt = 0, paper = [0, 0, 0, 0], before = 0, idle = 0, aim = null, paused = false, slow = 0;
const fingers = new Map();
const hint = (words, ms) => { $('hint').textContent = words; clearTimeout(hint.timer); if (ms) hint.timer = setTimeout(() => { $('hint').textContent = ''; }, ms); };

$('to').textContent = gift.to ? `For ${gift.to}` : '';
$('words').textContent = gift.letter;
$('sign').textContent = gift.from;
$('letter').classList.toggle('long', gift.letter.length > 110);
$('petals').replaceChildren(...gift.lines.map((line) => Object.assign(document.createElement('li'), { textContent: line })));

function frame(now) {
  requestAnimationFrame(frame);
  const gap = now - before, dt = Math.min(0.05, gap / 1000), t = begun ? (now - begun) / 1000 : 0, near = goal > 0.6;
  before = now;
  if (paused) return;
  idle += dt;
  close = still ? goal : close + (goal - close) * Math.min(1, dt * 2.2);
  if (!fingers.size) {
    if (near) { const to = toward(yaw, aim ?? nearestStop(yaw)); yaw = still ? to : yaw + (to - yaw) * Math.min(1, dt * 2.8); } else if (idle > 2.5) yaw += dt * TURNING;
  }
  // A phone that cannot keep up gets a slightly softer picture instead of a jerky one.
  slow = !begun || t < GATHER + BLOOM + 1 ? 0 : gap > 30 && gap < 200 ? slow + 1 : Math.max(0, slow - 1);
  if (slow > 45) { slow = 0; scene.ease(); }
  const bloom = Math.round(smooth((t - GATHER - 0.3) / BLOOM) * 240) / 240;
  scene.draw({ bloom, shown: smooth((t - GATHER * 0.8) / (GATHER * 0.35)), gather: begun ? t / GATHER : 0, paper, close, yaw, tilt, time: still ? 20 : now / 1000 });
}

function openIt() {
  if (document.body.dataset.step !== 'sealed') return;
  const b = $('letter').getBoundingClientRect(); // where it must move to end up in the middle of the screen
  $('letter').style.setProperty('--rest', `${Math.round(innerHeight / 2 - (b.top + b.height / 2))}px`);
  document.body.dataset.step = 'letter'; document.body.classList.add('open-envelope');
  $('seal').disabled = true;
  setTimeout(() => { $('letter').disabled = false; $('letter').focus({ preventScroll: true }); }, still ? 50 : 3500);
  setTimeout(() => { if (document.body.dataset.step === 'letter') hint('Tap the letter when you have read it'); }, 6000);
}
function turnToRose() {
  if (document.body.dataset.step !== 'letter') return;
  const b = $('letter').getBoundingClientRect();
  paper = [(b.left / innerWidth) * 2 - 1, 1 - (b.bottom / innerHeight) * 2, (b.right / innerWidth) * 2 - 1, 1 - (b.top / innerHeight) * 2];
  document.body.dataset.step = 'rose'; hint('');
  $('letter').disabled = true;
  begun = performance.now();
  setTimeout(() => { document.body.dataset.step = 'open'; $('petals').hidden = false; measureTools(); $('closer').focus({ preventScroll: true }); }, (GATHER + BLOOM * 0.75) * 1000);
}

const measureTools = () => document.documentElement.style.setProperty('--tools', `${$('tools').offsetHeight}px`);
const canMove = () => document.body.dataset.step === 'open' && !document.querySelector('dialog[open]');
const zoom = (to) => {
  const was = goal > 0.6;
  goal = Math.min(1, Math.max(0, to)); idle = 0; aim = null; $('closer').textContent = goal > 0.6 ? 'Step back' : 'Read the petals';
  if (goal > 0.6 && !was) { tilt = 0; hint('Swipe for the next petal', 5000); } else if (was && goal <= 0.6) hint('');
};
const turnPage = (way) => { aim = stopAfter(aim ?? nearestStop(yaw), way); idle = 0; };
$('seal').addEventListener('click', openIt);
$('letter').addEventListener('click', turnToRose);
$('closer').addEventListener('click', () => zoom(goal > 0.6 ? 0 : 1));
addEventListener('wheel', (e) => { if (canMove()) zoom(goal - Math.sign(e.deltaY) * Math.min(0.12, Math.abs(e.deltaY) / 900)); }, { passive: true });
addEventListener('keydown', (e) => {
  const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!canMove()) return;
  if (way && goal > 0.6) turnPage(way); else if (way) { yaw += way * 0.15; idle = 0; } else if (e.key === 'ArrowUp') zoom(goal + 0.2); else if (e.key === 'ArrowDown') zoom(goal - 0.2);
});

const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
$('rose').addEventListener('pointerdown', (e) => { if (canMove()) { $('rose').setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, startX: e.clientX, stop: aim ?? nearestStop(yaw) }); } });
$('rose').addEventListener('pointermove', (e) => {
  const was = fingers.get(e.pointerId);
  if (!was) return;
  const wide = fingers.size === 2 ? spread() : 0;
  fingers.set(e.pointerId, { ...was, x: e.clientX, y: e.clientY }); idle = 0;
  if (fingers.size === 2) { zoom(goal + (spread() - wide) / 350); return; }
  const ease = 1 - 0.7 * close;
  yaw -= ((e.clientX - was.x) / innerHeight) * 4 * ease;
  tilt = Math.min(0.9, Math.max(-0.7, tilt + ((e.clientY - was.y) / innerHeight) * 2 * ease));
});
const lift = (e) => {
  const f = fingers.get(e.pointerId);
  if (f && fingers.size === 1 && goal > 0.6 && Math.abs(e.clientX - f.startX) > 40) aim = stopAfter(f.stop, e.clientX < f.startX ? 1 : -1); // a swipe turns to the next petal
  fingers.delete(e.pointerId);
};
for (const end of ['pointerup', 'pointercancel']) $('rose').addEventListener(end, lift);

let music = null;
$('sound').addEventListener('click', () => {
  if (music) { music.stop(); music = null; } else { try { music = play({ aloud: true }); } catch (e) { console.error(e); hint('This browser cannot play the music.', 4000); return; } }
  $('sound').textContent = music ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', String(Boolean(music)));
});
document.addEventListener('visibilitychange', () => music?.rest(document.hidden));

const form = $('form'), read = () => { const f = new FormData(form); return clean({ to: f.get('to'), from: f.get('from'), letter: f.get('letter'), lines: String(f.get('lines')).split('\n') }); };
const link = () => location.origin + location.pathname + pack(read());
function check() {
  const g = read(), ready = Boolean(g.letter);
  $('copy').disabled = !ready; $('try').disabled = !ready;
  $('count').textContent = g.lines.length ? `${g.lines.length} of ${MAX.lines} lines` : `Up to ${MAX.lines} lines, ${MAX.line} letters each`;
  try { localStorage.setItem(STORE, JSON.stringify(g)); } catch { /* private window: the words just are not kept */ }
}
$('write').addEventListener('click', () => {
  const g = remembered();
  for (const k of ['to', 'from', 'letter']) form.elements[k].value = g[k];
  form.elements.lines.value = g.lines.join('\n');
  check(); $('maker').showModal();
});
form.addEventListener('input', check);
form.addEventListener('submit', (e) => { e.preventDefault(); if (e.submitter?.id === 'try') window.open(link(), '_blank', 'noopener'); });
$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(link()); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Could not copy'; }
  setTimeout(() => { $('copy').textContent = 'Copy link'; }, 2000);
});
$('shut').addEventListener('click', () => $('maker').close());
$('where').textContent = online ? 'The words travel inside the link, so anyone who has it can read them.' : 'This page is only on your computer for now, so the link will not open on another phone. Save video makes a clip you can send now.';
$('write').hidden = Boolean(received);
addEventListener('hashchange', () => location.reload());

if (scene) {
  scene.size(); await fontsReady(); scene.print(gift.lines);
  addEventListener('resize', () => { if (!paused) scene.size(); measureTools(); });
  setUpSaving({ scene, gift, canvas: $('rose'), pause: () => { paused = true; music?.rest(true); }, resume: () => { paused = false; music?.rest(false); scene.size(); } });
  document.body.dataset.step = 'sealed';
  requestAnimationFrame(frame);
} else { document.body.dataset.step = 'letter'; document.body.classList.add('open-envelope'); hint('This browser cannot draw the rose, but here is the letter.'); }
