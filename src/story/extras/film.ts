/** Filmsequenz an einer Story-Stelle (src/film). Kehrt zurück, wenn sie vorbei oder übersprungen ist. */
import type { Script } from '../script';
import type {} from '../../film'; // Dienst film
import type { WallScene } from '../../film/wand';
import { FILM, type FilmId } from '../../film/list';

export async function film(s: Script, id: FilmId, scene?: WallScene): Promise<void> {
  const player = s.ctx.services.tryGet('film');
  if (!player) return;
  let over = false;
  s.cue('situation.on:film'); // Ruhe im Haus, solange man nichts tun kann
  try {
    void player.play(id, scene).then(() => { over = true; });
    await s.until(() => over, FILM[id].seconds + 8);
  } finally {
    if (!over) player.stop();
    s.cue('situation.off:film');
  }
}
