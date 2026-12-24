import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const page = readFileSync('index.html', 'utf8');
const markup = /<div id="laden"[\s\S]*?\n {4}<\/div>/.exec(page)[0], script = /<script>([\s\S]*?)<\/script>/.exec(page)[1];

/** Baut den Ladebildschirm wie index.html, mit den gespeicherten Angaben im Browser. */
async function open(settings = {}, save = false) {
  vi.resetModules();
  localStorage.clear();
  localStorage.setItem('horrorgame.settings.v1', JSON.stringify(settings));
  if (save) localStorage.setItem('horrorgame.save.v1', '{}');
  document.body.innerHTML = markup;
  new Function(script)();
  return import('../src/core/loading');
}
const box = () => document.getElementById('laden');
const words = () => [...box().querySelectorAll('.worte p')].map((p) => p.textContent);

describe('Ladebildschirm', () => {
  beforeEach(() => { vi.useFakeTimers(); });

  it('spricht die eingestellte Sprache, mit gleich vielen Sätzen', async () => {
    await open({ language: 'de' });
    const de = words();
    expect(box().querySelector('b').textContent).toBe('SPRICH MIR NACH');
    await open({ language: 'en' });
    expect(box().querySelector('b').textContent).toBe('SAY IT BACK');
    expect(words()).toHaveLength(de.length);
    expect(words().filter((w) => de.includes(w))).toEqual([]);
  });

  it('begrüßt anders, wenn schon ein Spielstand da ist', async () => {
    await open({ language: 'de' });
    const first = words()[0];
    await open({ language: 'de' }, true);
    expect(words()[0]).not.toBe(first);
  });

  it('läuft nie rückwärts', async () => {
    const l = await open();
    l.loadingProgress(0.8);
    l.loadingProgress(0.5);
    expect(box().style.getPropertyValue('--k')).toBe('0.8');
  });

  it('blendet aus und kommt wieder, auch mitten in der Blende', async () => {
    const l = await open();
    l.loadingDone();
    l.loadingAgain();
    vi.advanceTimersByTime(2000);
    expect(box().classList.contains('weg')).toBe(false);
    expect(words()).toHaveLength(1);
    l.loadingDone();
    vi.advanceTimersByTime(2000);
    expect(box()).toBeNull();
    l.loadingAgain();
    expect(box()).not.toBeNull();
  });
});
