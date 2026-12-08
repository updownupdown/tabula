/** Soft, sparing sounds. Off unless the player turns them on. */
import { getData } from './store';

let ctx: AudioContext | null = null;

function tone(freq: number, dur: number, gain: number, type: OscillatorType = 'sine', when = 0) {
  if (!getData().settings.sound) return;
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  } catch {
    /* audio unavailable */
  }
}

export const sound = {
  place: () => tone(520, 0.09, 0.05, 'triangle'),
  soft: () => tone(380, 0.07, 0.03, 'sine'),
  solved: () => {
    tone(523.25, 0.6, 0.05, 'sine');
    tone(659.25, 0.6, 0.04, 'sine', 0.08);
    tone(783.99, 0.8, 0.04, 'sine', 0.16);
  },
};

/**
 * A light buzz on phones that support it (Android; iPhones ignore web
 * vibration). On unless the player turns Haptics off in Settings.
 */
export function haptic(ms: number | number[] = 8) {
  if (getData().settings.haptics === false) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
}

/** Patterns for the bigger moments. */
export const buzz = {
  /** The computer has moved: barely there, so you notice it's your turn. */
  theirs: () => haptic(5),
  /** A puzzle solved or a game won: two soft pulses. */
  win: () => haptic([14, 70, 22]),
  /** A game lost or drawn: one short pulse. */
  end: () => haptic(12),
};
