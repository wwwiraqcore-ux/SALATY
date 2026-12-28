let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctor();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

/**
 * Synthesizes a crisp mechanical peg-click sound when a wheel divider passes the pointer.
 * Intensity ranges roughly from 0 (slow tail) to 1 (fast initial spin).
 */
export function playWheelTick(intensity = 0.7): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const clamped = Math.max(0.15, Math.min(1, intensity));

  // Short wooden/plastic peg transient
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  const baseFreq = 540 + clamped * 360;
  osc.frequency.setValueAtTime(baseFreq, now);
  osc.frequency.exponentialRampToValueAtTime(160, now + 0.028);

  gain.gain.setValueAtTime(0.09 + clamped * 0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.032);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.035);

  // Subtle filtered click snap for tactile realism
  const bufSize = Math.floor(ctx.sampleRate * 0.015);
  const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufSize; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1800 + clamped * 900;
  filter.Q.value = 2.6;

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.06 + clamped * 0.04, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.015);

  noise.connect(filter);
  filter.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(now);
}

/**
 * Plays a gentle playful descending tone when the wheel stops on "Try Again".
 */
export function playTryAgainSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [
    { freq: 440, start: 0, dur: 0.14 },
    { freq: 349.23, start: 0.11, dur: 0.24 },
  ];

  for (const n of notes) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(n.freq, now + n.start);
    osc.frequency.exponentialRampToValueAtTime(n.freq * 0.94, now + n.start + n.dur);

    filter.type = 'lowpass';
    filter.frequency.value = 1400;

    gain.gain.setValueAtTime(0.001, now + n.start);
    gain.gain.linearRampToValueAtTime(0.11, now + n.start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + n.start + n.dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + n.start);
    osc.stop(now + n.start + n.dur + 0.02);
  }
}
