/** Letzte Tafel der Demo: wie weit die Kopie ist, was im ganzen Spiel wartet, und die Bitte um die Wunschliste. */
import { STEAM_PAGE } from '../platform/demo';
import { btn, el } from './dom';
import { t } from './i18n';

export interface DemoEndOptions {
  completeness: number;
  pick(choice: 'again' | 'title'): void;
  /** Nur im Programm, im Browser gibt es nichts zu beenden. */
  exit?: () => void;
  page?: string | null;
}

export function buildDemoEnd({ completeness, pick, exit, page = STEAM_PAGE }: DemoEndOptions): HTMLElement {
  const n = Math.round(completeness);
  const p = el('div', 'panel demo-ende');
  p.append(
    el('p', 'hint', t('demo.end')),
    el('h2', '', t(n >= 100 ? 'demo.full' : 'demo.percent', { n })),
    el('p', '', t('demo.more')),
    el('p', 'demo-wunsch', t('demo.wish')),
  );
  if (page) p.append(btn(t('demo.wish.open'), '', () => { window.open(page, '_blank', 'noopener'); }));
  p.append(btn(t('demo.title'), '', () => pick('title')), btn(t('demo.again'), '', () => pick('again')));
  if (exit) p.append(btn(t('menu.exit'), '', exit));
  return p;
}
