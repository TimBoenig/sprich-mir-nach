import { fill, line } from '../lines';

/** Text einer Zeile aus docs/story-lines.json (Ziele, Notizen, Tafeln), mit Platzhaltern. */
export function T(id: string, vars: Record<string, string | number> = {}): string {
  return fill(line(id).text, vars);
}
