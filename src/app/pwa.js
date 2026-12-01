import { registerSW } from 'virtual:pwa-register';
let ready = false;
const subs = new Set();
const CHECK_EVERY = 30 * 60 * 1000;
const update = registerSW({
    // Look for a new version now and then, and whenever the app comes back to the foreground.
    onRegisteredSW(_url, reg) {
        if (!reg)
            return;
        const check = () => { if (navigator.onLine)
            void reg.update().catch(() => { }); };
        setInterval(check, CHECK_EVERY);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible')
            check(); });
    },
    onNeedRefresh() {
        ready = true;
        subs.forEach((s) => s());
    },
});
export function onUpdateReady(fn) {
    if (ready)
        fn();
    subs.add(fn);
    return () => { subs.delete(fn); };
}
export function applyUpdate() {
    void update(true);
}
