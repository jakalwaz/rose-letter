// Soft music made on the spot: slow chords and a few music box notes. Nothing plays until somebody asks for it.
const CHORDS = [[146.83, 220, 277.18, 369.99], [123.47, 185, 293.66, 369.99], [98, 196, 246.94, 369.99], [110, 220, 277.18, 329.63]]; // D, B minor, G, A
const BELLS = [587.33, 659.25, 739.99, 880, 987.77, 1174.66], BAR = 5.2, LOUD = 1.1;

function hall(ctx) { // an echo, from fading noise
  const long = ctx.sampleRate * 2.8, room = ctx.createBuffer(2, long, ctx.sampleRate);
  for (let c = 0; c < 2; c++) room.getChannelData(c).forEach((_, i, all) => { all[i] = (Math.random() * 2 - 1) * (1 - i / long) ** 3; });
  return new ConvolverNode(ctx, { buffer: room });
}
// Starts the music. With aloud false it goes only into the stream, for a recording. stop() fades it out.
export function play({ aloud }) {
  const ctx = new AudioContext(), out = new GainNode(ctx, { gain: 0 }), echo = hall(ctx), wet = new GainNode(ctx, { gain: 0.35 }), dry = new GainNode(ctx, { gain: 0.6 }), tape = ctx.createMediaStreamDestination();
  dry.connect(out); echo.connect(wet).connect(out); out.connect(aloud ? ctx.destination : tape);
  out.gain.linearRampToValueAtTime(LOUD, ctx.currentTime + 2);
  const note = (freq, at, rise, fall, loud, type = 'sine') => {
    const o = new OscillatorNode(ctx, { type, frequency: freq, detune: Math.random() * 8 - 4 }), g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + rise); g.gain.exponentialRampToValueAtTime(0.0001, at + rise + fall);
    o.connect(g); g.connect(dry); g.connect(echo); o.start(at); o.stop(at + rise + fall + 0.1);
  };
  let bar = 0;
  const write = () => {
    for (; bar * BAR < ctx.currentTime + 1.5; bar++) {
      const at = bar * BAR + 0.1;
      for (const f of CHORDS[bar % CHORDS.length]) { note(f, at, 1.8, 5, 0.085); note(f * 2, at + 0.3, 2.2, 4, 0.014, 'triangle'); }
      for (let k = 0; k < 5; k++) if (Math.random() < 0.7) { const f = BELLS[Math.floor(Math.random() * BELLS.length)], when = at + k * (BAR / 5) + Math.random() * 0.12; note(f, when, 0.008, 2.4, 0.07); note(f * 3, when, 0.004, 0.5, 0.012); }
    }
  };
  write();
  const timer = setInterval(write, 400);
  return { track: tape.stream.getAudioTracks()[0], stop() { clearInterval(timer); out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(0, ctx.currentTime, 0.25); setTimeout(() => ctx.close(), 1200); }, rest: (quiet) => (quiet ? ctx.suspend() : ctx.resume()) };
}
