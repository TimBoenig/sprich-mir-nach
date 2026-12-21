import { describe, it, expect } from 'vitest';
import { speakable, pickVoice, PROFILES } from '../src/audio/speech';

const v = (name: string, lang: string, local = true) => ({ name, lang, localService: local }) as SpeechSynthesisVoice;

describe('speech', () => {
  it('räumt Text für die Stimme auf', () => {
    expect(speakable('Ba / ba [lacht] *hallo*')).toBe('Ba, ba hallo');
  });
  it('wählt Sprache und Geschlecht', () => {
    const list = [v('Microsoft Stefan', 'de-DE'), v('Microsoft Katja', 'de-DE'), v('Microsoft Zira', 'en-US'), v('Microsoft David', 'en-US')];
    expect(pickVoice(list, 'de', 'f')?.name).toContain('Katja');
    expect(pickVoice(list, 'de', 'm')?.name).toContain('Stefan');
    expect(pickVoice(list, 'en', 'm')?.name).toContain('David');
    expect(pickVoice([v('x', 'fr-FR')], 'de', 'f')).toBeNull();
  });
  it('bevorzugt natürliche Stimmen', () => {
    const list = [v('Microsoft Hedda', 'de-DE'), v('Microsoft Katja Online (Natural)', 'de-DE', false)];
    expect(pickVoice(list, 'de', 'f')?.name).toContain('Natural');
  });
  it('falsche Juna klingt wie Juna', () => {
    expect(PROFILES.FALSCHE_JUNA).toEqual(PROFILES.JUNA);
  });
});
