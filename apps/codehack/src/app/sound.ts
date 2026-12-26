let context: AudioContext | null = null;

/** Sound packs from the shop: how they change every tone. */
const packs: Record<string, { type?: OscillatorType; pitch: number; length: number; volume: number }> = {
  classic: { pitch: 1, length: 1, volume: 1 },
  chip: { type: 'square', pitch: 1, length: 0.6, volume: 0.4 },
  bell: { type: 'sine', pitch: 2, length: 2.5, volume: 0.8 },
};
let pack = packs['classic']!;

function tone(frequency: number, at: number, length: number, type: OscillatorType = 'triangle', volume = 0.12): void {
  if (!context) return;
  const start = context.currentTime + at;
  const oscillator = new OscillatorNode(context, { type: pack.type ?? type, frequency: frequency * pack.pitch });
  const gain = new GainNode(context, { gain: 0 });
  gain.gain.linearRampToValueAtTime(volume * pack.volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length * pack.length);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + length * pack.length);
}

const sounds = {
  /** Rises with every passed test. */
  pass: (step: number) => tone(330 * 2 ** ((step * 3) / 12), 0, 0.18),
  fail: () => tone(150, 0, 0.3, 'sine', 0.2),
  win: () => [523, 659, 784].forEach((frequency, i) => tone(frequency, i * 0.09, 0.35)),
  levelUp: () => [523, 659, 784, 1047].forEach((frequency, i) => tone(frequency, 0.35 + i * 0.09, 0.5)),
  start: () => [110, 110, 165].forEach((frequency, i) => tone(frequency, i * 0.16, 0.25, 'sawtooth', 0.06)),
  door: () => {
    tone(55, 0, 0.7, 'sine', 0.3);
    [262, 392, 523, 784].forEach((frequency, i) => tone(frequency, 0.25 + i * 0.1, 0.7));
  },
  hurry: () => tone(880, 0, 0.07, 'square', 0.03),
};

/** Sound is an extra. If the browser refuses it, the game goes on in silence. */
export function play(name: keyof typeof sounds, enabled: boolean, step = 0, packId = 'classic'): void {
  if (!enabled) return;
  try {
    pack = packs[packId] ?? packs['classic']!;
    context ??= new AudioContext();
    void context.resume();
    sounds[name](step);
  } catch {
    context = null;
  }
}
