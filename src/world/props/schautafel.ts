import { picture, put, rbox } from '../build/shapes';
import { papierGrund, sonne } from './druck';
import { rahmen } from './geraet';
import { registerProp } from './registry';
import { rng } from './rooms2';
import { tr } from '../../i18n/lang';

/**
 * Schautafel „So entsteht Ihr Andenken“: die ganze Geschichte in vier Bildern (docs/story.md, Abschnitt 33).
 * Für Gäste klebt über dem vierten Bild eine fröhliche Sonne. `offen`: die Fassung für das Personal, auf der es zu sehen ist.
 * Der Gast ist petrol, seine Kopie orange. params: w, offen
 */
type G = CanvasRenderingContext2D;
const TINTE = '#2b211a', GAST = '#28595d', KOPIE = '#c0602a', SCHILD = '"Helvetica Neue", Helvetica, Arial, sans-serif';

function mensch(g: G, x: number, y: number, h: number, farbe: string, o: { mund?: 'spricht' | 'lacht'; umriss?: number; geht?: boolean } = {}): void {
  const r = h * 0.145, form = (): void => {
    g.beginPath(); g.arc(x, y - h + r, r, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(x - h * 0.17, y - h * 0.34); g.quadraticCurveTo(x - h * 0.19, y - h * 0.68, x, y - h * 0.68); g.quadraticCurveTo(x + h * 0.19, y - h * 0.68, x + h * 0.17, y - h * 0.34);
    const s = o.geht ? h * 0.17 : h * 0.09;
    g.lineTo(x + s + h * 0.05, y); g.lineTo(x + s - h * 0.05, y); g.lineTo(x, y - h * 0.26); g.lineTo(x - s + h * 0.05, y); g.lineTo(x - s - h * 0.05, y); g.closePath(); g.fill(); g.stroke();
  };
  g.fillStyle = farbe; g.strokeStyle = farbe; g.lineWidth = h * 0.02; g.lineJoin = 'round';
  if (o.umriss !== undefined) { // erst teilweise gefüllt: So viel hat er schon gegeben
    g.save(); g.beginPath(); g.rect(x - h, y - h * o.umriss, h * 2, h * 2); g.clip(); form(); g.restore();
    g.fillStyle = 'rgba(0,0,0,0)'; g.setLineDash([h * 0.04, h * 0.03]); form(); g.setLineDash([]);
  } else form();
  if (o.mund) { g.strokeStyle = '#d3bf8c'; g.lineWidth = h * 0.022; g.beginPath(); if (o.mund === 'lacht') g.arc(x, y - h + r, r * 0.55, 0.3, Math.PI - 0.3); else g.arc(x + r * 0.55, y - h + r * 1.25, r * 0.2, 0, 7); g.stroke(); }
}
function pfeil(g: G, x0: number, x1: number, y: number, s: number): void {
  g.strokeStyle = g.fillStyle = TINTE; g.lineWidth = s * 0.3; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1 - s, y); g.stroke();
  g.beginPath(); g.moveTo(x1, y); g.lineTo(x1 - s * 1.2, y - s * 0.75); g.lineTo(x1 - s * 1.2, y + s * 0.75); g.fill();
}
/** Text in höchstens zwei Zeilen, so groß es geht. */
function satz(g: G, t: string, x: number, y: number, breit: number, px: number): void {
  const zeilen = t.split('\n');
  let s = px;
  for (const z of zeilen) { g.font = `800 ${px}px ${SCHILD}`; s = Math.min(s, (px * breit) / g.measureText(z).width); }
  g.font = `800 ${Math.floor(s)}px ${SCHILD}`; g.fillStyle = TINTE; g.textAlign = 'center'; g.textBaseline = 'middle';
  zeilen.forEach((z, i) => g.fillText(z, x, y + (i - (zeilen.length - 1) / 2) * px * 1.12));
}

const BILDER: [string, (g: G, s: number) => void][] = [
  [tr('Sie geben uns\nIhre Stimme.'), (g, s) => {
    mensch(g, s * 0.28, s * 0.94, s * 0.8, GAST, { mund: 'spricht' });
    g.strokeStyle = TINTE; g.lineWidth = s * 0.02; for (const r of [0.07, 0.13, 0.19]) { g.beginPath(); g.arc(s * 0.4, s * 0.3, s * r, -0.6, 0.6); g.stroke(); }
    g.fillStyle = TINTE; g.beginPath(); g.ellipse(s * 0.75, s * 0.33, s * 0.075, s * 0.11, 0, 0, 7); g.fill(); g.fillRect(s * 0.74, s * 0.4, s * 0.022, s * 0.52); g.fillRect(s * 0.64, s * 0.91, s * 0.22, s * 0.03);
  }],
  [tr('Sie geben uns\nIhr Gesicht.'), (g, s) => {
    mensch(g, s * 0.28, s * 0.94, s * 0.8, GAST, { mund: 'lacht' });
    g.fillStyle = TINTE; g.fillRect(s * 0.66, s * 0.22, s * 0.22, s * 0.2); g.fillRect(s * 0.56, s * 0.27, s * 0.11, s * 0.1);
    g.strokeStyle = TINTE; g.lineWidth = s * 0.022; for (const d of [-0.13, 0, 0.13]) { g.beginPath(); g.moveTo(s * 0.77, s * 0.42); g.lineTo(s * (0.77 + d), s * 0.94); g.stroke(); }
  }],
  [tr('Daraus wird\nIhre Kopie.'), (g, s) => {
    mensch(g, s * 0.22, s * 0.94, s * 0.8, GAST, { mund: 'lacht' }); pfeil(g, s * 0.4, s * 0.58, s * 0.5, s * 0.07);
    mensch(g, s * 0.78, s * 0.94, s * 0.8, KOPIE, { umriss: 0.62 });
  }],
  [tr('Ihre Kopie geht.\nSie bleiben.'), (g, s) => {
    // Rechts die Tür mit der Morgensonne, davor die Kopie. Links der Gast im Regal bei den anderen
    g.fillStyle = '#d9a640'; g.fillRect(s * 0.6, s * 0.1, s * 0.36, s * 0.84); sonne(g, s * 0.78, s * 0.6, s * 0.15, '#8f2f1c');
    g.strokeStyle = TINTE; g.lineWidth = s * 0.028; g.strokeRect(s * 0.6, s * 0.1, s * 0.36, s * 0.84);
    mensch(g, s * 0.72, s * 0.94, s * 0.7, KOPIE, { mund: 'lacht', geht: true });
    for (const x of [0.07, 0.4]) mensch(g, s * x, s * 0.9, s * 0.62, '#85785a');
    mensch(g, s * 0.235, s * 0.94, s * 0.72, GAST);
    g.strokeStyle = TINTE; g.lineWidth = s * 0.022; for (let x = 0.01; x < 0.52; x += 0.083) { g.beginPath(); g.moveTo(s * x, s * 0.1); g.lineTo(s * x, s * 0.95); g.stroke(); }
  }],
];

registerProp('schautafel', (b) => {
  const w = b.p('w', 0.85), h = w * 1.14, offen = b.p('offen', false);
  put(b.group, rbox(w, h, 0.012, b.m('wood'), 0), 0, 0, 0.006); put(b.group, rahmen(w + 0.03, h + 0.03, w - 0.03, h - 0.03, 0.024, b.m('wood'), 0.002, 0.004), 0, 0, 0);
  put(b.group, picture(w - 0.03, h - 0.03, (g, W, H) => {
    papierGrund(g, W, H, rng(b.id), '#b3a274');
    g.fillStyle = offen ? '#7c2a1a' : GAST; g.fillRect(0, 0, W, H * 0.135);
    g.fillStyle = '#d8c79a'; g.font = `800 ${H * 0.056}px ${SCHILD}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(offen ? tr('Nur für das Personal') : tr('So entsteht Ihr Andenken'), W / 2, H * 0.07, W * 0.94);
    BILDER.forEach(([text, male], i) => {
      const x = W * (0.03 + (i % 2) * 0.485), y = H * (0.155 + Math.floor(i / 2) * 0.42), bw = W * 0.455, bh = H * 0.405, s = H * 0.275;
      g.fillStyle = 'rgba(232,214,165,.5)'; g.fillRect(x, y, bw, bh);
      g.save(); g.translate(x + (bw - s) / 2 + s * 0.05, y + bh * 0.02); male(g, s); g.restore();
      g.fillStyle = '#8f2f1c'; g.beginPath(); g.arc(x + W * 0.04, y + W * 0.04, W * 0.03, 0, 7); g.fill();
      g.fillStyle = '#d8c79a'; g.font = `800 ${W * 0.042}px ${SCHILD}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), x + W * 0.04, y + W * 0.042);
      satz(g, text, x + bw / 2, y + bh * 0.85, bw * 0.94, H * 0.043);
    });
  }, 1024), 0, 0, 0.0135);
  if (offen) return;
  // Aufkleber über dem vierten Bild
  const k = (w - 0.03) * 0.47;
  put(b.group, picture(k, k * 1.03, (g, W, H) => {
    g.fillStyle = '#c99a3c'; g.fillRect(0, 0, W, H); sonne(g, W / 2, H * 0.6, W * 0.33, '#8f2f1c');
    satz(g, tr('Lassen Sie sich\nüberraschen!'), W / 2, H * 0.79, W * 0.86, H * 0.1);
  }, 512), w * 0.242, -h * 0.283, 0.0155, 0, 0, -0.05);
});
