// The Save picture button and the Save a video window.
import { fileName, filmLength, kindOfFilm, record } from './film.js';
import { play } from './sound.js';

const $ = (id) => document.getElementById(id);
const download = (blob, name) => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000); };

export function setUpSaving({ scene, gift, canvas, pause, resume }) {
  $('save').addEventListener('click', () => canvas.toBlob((blob) => {
    if (blob) download(blob, fileName(gift, '').replace(/\.webm$/, '.png')); else $('save').textContent = 'Could not save';
  }, 'image/png'));

  let stop = null, address = '';
  const only = (...ids) => { for (const id of ['tune', 'roll', 'reel', 'share', 'keep']) $(id).hidden = !ids.includes(id); };
  const say = (words) => { $('news').textContent = words; };
  const clear = () => { $('screen').replaceChildren(); if (address) URL.revokeObjectURL(address); address = ''; };

  $('film').addEventListener('click', () => {
    clear(); $('cut').textContent = 'Close';
    if (kindOfFilm()) { only('tune', 'roll'); $('roll').textContent = 'Start recording'; say(`An upright video, about ${Math.round(filmLength(gift))} seconds: the letter, the rose opening, then a close look at the words. It is made on this device while you watch.`); } else { only(); say('This browser cannot record video. Chrome, Edge, Firefox or a recent Safari can. You could also record your screen while the rose opens.'); }
    $('cinema').showModal();
  });
  $('roll').addEventListener('click', async () => {
    const leave = new AbortController(), music = $('with-sound').checked ? play({ aloud: false }) : null;
    clear(); stop = leave; pause(); only('reel'); $('cut').textContent = 'Cancel'; $('cut').focus();
    let told = -1;
    say('Recording. Keep this page open.');
    try {
      const file = await record({ scene, from: canvas, gift, track: music?.track, signal: leave.signal, show: (screen) => $('screen').replaceChildren(screen), progress: (part, left) => {
        $('reel').value = part; const s = Math.ceil(left / 5) * 5; // said every five seconds, not every frame
        if (s !== told) { told = s; say(`Recording, about ${s} seconds left. Keep this page open.`); }
      } });
      address = URL.createObjectURL(file);
      $('screen').replaceChildren(Object.assign(document.createElement('video'), { src: address, controls: true, playsInline: true, loop: true }));
      Object.assign($('keep'), { href: address, download: file.name });
      const shareable = Boolean(navigator.canShare?.({ files: [file] }));
      $('share').onclick = () => navigator.share({ files: [file] }).catch((e) => { if (e.name !== 'AbortError') say('Sharing did not work. Use Save to this device.'); });
      only('keep', ...(shareable ? ['share'] : [])); say(`Ready: ${file.name}, ${(file.size / 1e6).toFixed(1)} MB.`); $('keep').focus();
    } catch (e) {
      $('screen').replaceChildren(); only('tune', 'roll'); $('roll').textContent = 'Try again';
      if (leave.signal.aborted) say('Cancelled.'); else if (e.message === 'hidden') say('The recording stopped because the page was hidden. Keep it in front until it is done.'); else { console.error(e); say('The recording did not work. Try again, or try another browser.'); }
    } finally { leave.abort(); music?.stop(); stop = null; $('cut').textContent = 'Close'; resume(); }
  });
  $('cut').addEventListener('click', () => { if (stop) stop.abort(new Error('cancelled')); else $('cinema').close(); });
  $('cinema').addEventListener('cancel', (e) => { if (stop) { e.preventDefault(); stop.abort(new Error('cancelled')); } });
  $('cinema').addEventListener('close', () => { stop?.abort(new Error('cancelled')); clear(); });
}
