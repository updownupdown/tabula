import { useState } from 'react';

/**
 * The one-line controls reminder under a board. It stays away once the
 * player already knows the controls, and fades out (rather than vanishing)
 * the moment they show that they do.
 */
export function HelpLine({ text, known }: { text: string; known: boolean }) {
  // Known when the screen opened: never show it.
  const [knownAtStart] = useState(known);
  if (knownAtStart) return null;
  return <p className={`muted help-line${known ? ' out' : ''}`} aria-hidden={known}>{text}</p>;
}
