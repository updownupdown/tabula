/** Soft, sparing sounds. Off unless the player turns them on. */
import { getData } from './store';
let ctx = null;
function tone(freq, dur, gain, type = 'sine', when = 0) {
    if (!getData().settings.sound)
        return;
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
    }
    catch {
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
export function haptic(ms = 8) {
    try {
        navigator.vibrate?.(ms);
    }
    catch {
        /* not supported */
    }
}
