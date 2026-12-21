/**
 * Titelbildschirm, der sich erinnert: "zuletzt gesehen"-Zeitstempel im
 * Videokassetten-Stil und ein Satz, der ab und zu für einen Augenblick durchflackert.
 */
import { dateStamp, tx, type Lang } from './lines';
import type { MetaStore } from './meta';

export class TitleOverlay {
  private root: HTMLDivElement | null = null;
  private flickerTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private meta: MetaStore, private lang: () => Lang) {}

  get visible(): boolean { return !!this.root; }

  show(): void {
    this.hide();
    const m = this.meta.data;
    const lang = this.lang();
    const root = document.createElement('div');
    root.className = 'xa-title';
    if (m.lastPlayed) {
      const osd = document.createElement('div');
      osd.className = 'xa-osd';
      osd.textContent = tx(lang, 'title.last', { date: dateStamp(lang, m.lastPlayed) });
      root.append(osd);
    }
    const w = this.meta.titleWhisper();
    if (w) {
      const wh = document.createElement('div');
      wh.className = 'xa-whisper';
      wh.textContent = tx(lang, w);
      root.append(wh);
      const flick = () => {
        wh.classList.add('on');
        setTimeout(() => wh.classList.remove('on'), 380 + Math.random() * 260);
        this.flickerTimer = setTimeout(flick, 6000 + Math.random() * 7000);
      };
      this.flickerTimer = setTimeout(flick, 3500 + Math.random() * 2500);
    }
    document.body.append(root);
    this.root = root;
  }

  hide(): void {
    if (this.flickerTimer) clearTimeout(this.flickerTimer);
    this.flickerTimer = undefined;
    this.root?.remove();
    this.root = null;
  }
}
