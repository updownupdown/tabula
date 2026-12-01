import { registerSW } from 'virtual:pwa-register';
let ready = false;
const subs = new Set();
const update = registerSW({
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
