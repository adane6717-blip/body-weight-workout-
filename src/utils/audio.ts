import { SoundEffectId, SoundSettings } from '../types';

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let activeLastSoundAt: Record<string, number> = {};

function ensureContext(): { ctx: AudioContext; master: GainNode } | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;

  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.75;
      masterGain.connect(audioCtx.destination);
    } catch {
      return null;
    }
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => undefined);
  }

  if (!masterGain) return null;
  return { ctx: audioCtx, master: masterGain };
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.9);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Soft pink-ish filtered noise for a silky smooth whoosh
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.950 * b2 + white * 0.048;
    data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.12) * 1.4));
  }
  noiseBuffer = buffer;
  return buffer;
}

function throttle(key: string, minMs: number): boolean {
  const now = performance.now();
  const last = activeLastSoundAt[key] ?? 0;
  if (now - last < minMs) return false;
  activeLastSoundAt[key] = now;
  return true;
}

function scheduleBell(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  startAt: number,
  durationSec: number,
  peakGain: number,
  harmonicRatio = 2.0,
  harmonicGain = 0.18
): void {
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const g1 = ctx.createGain();
  const g2 = ctx.createGain();

  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(freq, startAt);

  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(freq * harmonicRatio, startAt);

  g1.gain.setValueAtTime(0.0001, startAt);
  g1.gain.exponentialRampToValueAtTime(peakGain, startAt + 0.012);
  g1.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);

  g2.gain.setValueAtTime(0.0001, startAt);
  g2.gain.exponentialRampToValueAtTime(peakGain * harmonicGain, startAt + 0.008);
  g2.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec * 0.52);

  osc1.connect(g1).connect(dest);
  osc2.connect(g2).connect(dest);

  osc1.start(startAt);
  osc2.start(startAt);
  osc1.stop(startAt + durationSec + 0.03);
  osc2.stop(startAt + durationSec * 0.55 + 0.03);
}

function scheduleWoodenTick(
  ctx: AudioContext,
  dest: AudioNode,
  startAt: number,
  freq: number,
  peakGain = 0.24
): void {
  // Resonant wooden marimba-block impulse
  const osc = ctx.createOscillator();
  const over = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, startAt);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.72, startAt + 0.045);

  over.type = 'sine';
  over.frequency.setValueAtTime(freq * 2.1, startAt);

  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq * 1.15, startAt);
  filter.Q.setValueAtTime(4.2, startAt);

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(peakGain, startAt + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.09);

  osc.connect(filter);
  over.connect(filter);
  filter.connect(gain);
  gain.connect(dest);

  osc.start(startAt);
  over.start(startAt);
  osc.stop(startAt + 0.11);
  over.stop(startAt + 0.11);
}

/**
 * Plays one of the 7 refined offline sound effects.
 * Respects master mute & volume, and prevents overlapping harsh bursts.
 */
export function playSound(
  id: SoundEffectId,
  settings: SoundSettings,
  options?: { step?: 1 | 2 | 3; forceUnmuted?: boolean; previewSequence?: boolean }
): void {
  if (!options?.forceUnmuted && (settings.muted || settings.volume <= 0.001)) return;
  const setup = ensureContext();
  if (!setup) return;

  const { ctx, master } = setup;
  const targetVolume = Math.max(0, Math.min(1, settings.volume));
  master.gain.setTargetAtTime(targetVolume * 0.85, ctx.currentTime, 0.015);
  const now = ctx.currentTime + 0.01;

  try {
    switch (id) {
      case 'countdownTick': {
        if (options?.previewSequence) {
          if (!throttle('countdownTick-seq', 900)) return;
          scheduleWoodenTick(ctx, master, now, 780, 0.22);
          scheduleWoodenTick(ctx, master, now + 0.55, 860, 0.24);
          scheduleWoodenTick(ctx, master, now + 1.1, 980, 0.27);
          return;
        }
        if (!throttle('countdownTick', 180)) return;
        const step = options?.step ?? 3;
        const pitch = step === 3 ? 780 : step === 2 ? 860 : 980;
        scheduleWoodenTick(ctx, master, now, pitch, 0.24);
        break;
      }

      case 'exerciseStart': {
        // Bright warm marimba bell major chord (C5 + E5 + G5 + C6 shimmer)
        if (!throttle('exerciseStart', 250)) return;
        scheduleBell(ctx, master, 523.25, now, 0.62, 0.17, 4.0, 0.12);
        scheduleBell(ctx, master, 659.25, now + 0.045, 0.62, 0.15, 4.0, 0.10);
        scheduleBell(ctx, master, 783.99, now + 0.09, 0.68, 0.15, 4.0, 0.10);
        break;
      }

      case 'exerciseFinish': {
        // Ascending double-chime (G5 -> C6)
        if (!throttle('exerciseFinish', 250)) return;
        scheduleBell(ctx, master, 783.99, now, 0.42, 0.18, 2.0, 0.16);
        scheduleBell(ctx, master, 1046.5, now + 0.14, 0.68, 0.20, 2.0, 0.14);
        break;
      }

      case 'transitionWhoosh': {
        // Soft smooth filtered noise sweep
        if (!throttle('transitionWhoosh', 260)) return;
        const src = ctx.createBufferSource();
        src.buffer = getNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(260, now);
        filter.frequency.exponentialRampToValueAtTime(1150, now + 0.26);
        filter.frequency.exponentialRampToValueAtTime(340, now + 0.56);
        filter.Q.setValueAtTime(1.15, now);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.18, now + 0.18);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);

        src.connect(filter).connect(gain).connect(master);
        src.start(now);
        src.stop(now + 0.66);
        break;
      }

      case 'halfwayDing': {
        // Subtle single ding at 50%
        if (!throttle('halfwayDing', 300)) return;
        scheduleBell(ctx, master, 880, now, 0.72, 0.14, 2.76, 0.10);
        break;
      }

      case 'workoutComplete': {
        // Short celebratory chime fanfare (C5 - E5 - G5 - B5 - C6)
        if (!throttle('workoutComplete', 500)) return;
        scheduleBell(ctx, master, 523.25, now, 0.75, 0.16, 2.0, 0.14);
        scheduleBell(ctx, master, 659.25, now + 0.12, 0.75, 0.16, 2.0, 0.14);
        scheduleBell(ctx, master, 783.99, now + 0.24, 0.85, 0.18, 2.0, 0.14);
        scheduleBell(ctx, master, 987.77, now + 0.36, 0.90, 0.16, 2.0, 0.12);
        scheduleBell(ctx, master, 1046.5, now + 0.48, 1.25, 0.22, 2.0, 0.16);
        break;
      }

      case 'uiClick': {
        // Soft tactile click
        if (!throttle('uiClick', 60)) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(280, now + 0.022);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.08, now + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
        osc.connect(gain).connect(master);
        osc.start(now);
        osc.stop(now + 0.035);
        break;
      }
    }
  } catch {
    // Ignore autoplay/device restrictions silently
  }
}

export const SOUND_EFFECT_CATALOG: Array<{
  id: SoundEffectId;
  label: string;
  description: string;
}> = [
  { id: 'countdownTick', label: 'Countdown', description: 'Three soft wooden ticks (3–2–1)' },
  { id: 'exerciseStart', label: 'Exercise start', description: 'Bright marimba bell chord' },
  { id: 'exerciseFinish', label: 'Exercise finish', description: 'Ascending double-chime' },
  { id: 'transitionWhoosh', label: 'Transition', description: 'Soft, smooth filtered whoosh' },
  { id: 'halfwayDing', label: 'Halfway milestone', description: 'Subtle single ding at 50%' },
  { id: 'workoutComplete', label: 'Workout completion', description: 'Short chime fanfare' },
  { id: 'uiClick', label: 'Interface click', description: 'Soft tactile button feedback' },
];
