import { useEffect, useRef } from 'react';

/**
 * Keyboard shortcuts on the play screens: Ctrl/⌘+Z undo, Ctrl/⌘+Shift+Z or
 * Ctrl+Y redo, H hint, C check, ? how to play, Esc closes a panel, and
 * Space or R throws the dice in dice games.
 */
export function useShortcuts(h: Partial<Record<'undo' | 'redo' | 'hint' | 'check' | 'escape' | 'help' | 'roll', () => void>>) {
  const ref = useRef(h);
  ref.current = h;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === ' ' && t?.tagName === 'BUTTON') return;
      const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
      const f = ref.current;
      let fn: (() => void) | undefined;
      if (mod && k === 'z') fn = e.shiftKey ? f.redo : f.undo;
      else if (mod && k === 'y') fn = f.redo;
      else if (mod || e.altKey) return;
      else if (k === 'escape') fn = f.escape;
      else if (k === 'h') fn = f.hint;
      else if (k === 'c') fn = f.check;
      else if (e.key === '?') fn = f.help;
      else if (k === ' ' || k === 'r') fn = f.roll;
      if (!fn) return;
      e.preventDefault();
      fn();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
}

/** Whether this device has a mouse or trackpad, so the computer tips are worth showing. */
export const finePointer = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: fine)').matches;
