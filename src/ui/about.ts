/** Seite „Mitwirkende“ im Hauptmenü: wer das Spiel gemacht hat, womit, und unter welchen Lizenzen. */
import { version } from '../../package.json';
import { el } from './dom';
import { t } from './i18n';

export const VERSION: string = version;

export function buildAbout(back: HTMLElement): HTMLElement {
  const p = el('div', 'panel wide about');
  const rows = (list: [string, string][]): HTMLElement => el('dl', '', ...list.flatMap(([a, b]) => [el('dt', '', a), el('dd', '', b)]));
  p.append(
    el('h2', '', t('about.title')),
    el('div', 'about-by', el('span', '', t('about.by')), el('b', '', 'Tim Bönig')),
    el('div', 'about-scroll',
      el('h3', '', t('about.made')),
      rows([
        [t('about.voices'), 'ElevenLabs'],
        [t('about.pictures'), 'ElevenLabs'],
        [t('about.figures'), 'MakeHuman (CC0)'],
      ]),
      el('h3', '', t('about.licences')),
      rows([
        ['three.js', 'MIT · three.js authors'],
        ['MediaPipe', 'Apache 2.0 · Google'],
        ['VT323', 'SIL OFL 1.1 · Peter Hull'],
        ['Alfa Slab One', 'SIL OFL 1.1 · JM Solé'],
        ['Kalam', 'SIL OFL 1.1 · Indian Type Foundry'],
        ['Special Elite', 'Apache 2.0 · Astigmatic'],
      ]),
      el('p', 'hint', t('about.fiction')),
      el('p', 'hint', t('about.version', { v: VERSION })),
    ),
    back,
  );
  return p;
}
