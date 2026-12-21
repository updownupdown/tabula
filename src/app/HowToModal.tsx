import type { ReactNode } from 'react';
import { ComputerTips } from './ComputerTips';
import { HowToSheet } from './HowTo';
import { Instructions } from './icons';
import { Modal } from './Settings';

type Theme = { accent: string; tint: string; ink: string; pen?: string };
export const TENTS_THEME: Theme = { accent: 'var(--tents)', tint: 'var(--tents-tint)', ink: 'var(--tents-ink)' };

/**
 * The How to play panel used everywhere: tabs for the rules, a worked example
 * and the controls, drawn as cards on the page colour.
 */
export function HowToModal({ name, theme, kind, example, techniques, rulesExtra, controlsExtra, onClose, children }: { name: string; theme?: Theme; kind: 'puzzle' | 'game'; example: ReactNode; techniques?: ReactNode; rulesExtra?: ReactNode; controlsExtra?: ReactNode; onClose: () => void; children: ReactNode }) {
  const vars = theme && { ['--accent' as string]: theme.accent, ['--accent-tint' as string]: theme.tint, ['--accent-ink' as string]: theme.ink, ['--pen' as string]: theme.pen ?? theme.accent };
  return (
    <Modal className="howto-modal" onClose={onClose} title={`How to play ${name}`} heading={<span className="ht-head"><Instructions />{name}</span>}>
      <div style={vars || undefined}>
        <HowToSheet example={example} exampleExtra={techniques && <div className="ht-card ht-techs">{techniques}</div>} controlsExtra={<>{controlsExtra}<ComputerTips kind={kind} /></>} rulesExtra={rulesExtra}>
          {children}
        </HowToSheet>
      </div>
    </Modal>
  );
}
