/** Aussehen des Buchs (`buch.ts`) und der losen Blätter (`mappe.ts`). Alle Maße hängen an der Seitenhöhe `--h`. */
export const BUCH_CSS = `
body.mappe-offen :is(.hud,.ipt,.toast,.caption,.overlay,.guide-mark,.mock-keys,.lesson){visibility:hidden}
#story-mappe{--h:min(83vh,48vw);--b:calc(var(--h)*.75);--sb:calc(var(--b)/9);--tinte:#1d2f45;--druck:#2a1a10;--rot:#b5382a;--papier:#f0e9d5;--fleck:0;
position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;flex-direction:column;gap:calc(var(--h)*.028);background:radial-gradient(ellipse at 50% 42%,rgba(12,10,9,.62),rgba(6,5,5,.9));font-size:calc(var(--h)*.0265);color:var(--tinte);user-select:none}
#story-mappe.on,#story-mappe.weg{display:flex}
#story-mappe.weg{pointer-events:none;opacity:0;transition:opacity .16s ease-in}
#story-mappe.weg .buch-buehne,#story-mappe.weg .blatt{transform:translateY(5vh);transition:transform .16s ease-in}
.buch-buehne{perspective:calc(var(--h)*5);perspective-origin:50% 30%}
.buch{position:relative;width:calc(var(--b)*2);height:var(--h);transform-style:preserve-3d;--links:0}
.decke{position:absolute;top:-1.6%;bottom:-1.6%;width:51.4%;background:repeating-linear-gradient(90deg,rgba(255,255,255,.05) 0 1px,transparent 1px 3px),repeating-linear-gradient(0deg,rgba(0,0,0,.13) 0 1px,transparent 1px 3px),#1f5459;box-shadow:0 1.4em 2.6em rgba(0,0,0,.6),inset 0 0 0 1px rgba(0,0,0,.35)}
.decke.l{right:50%;border-radius:.5em 0 0 .5em}.decke.r{left:50%;border-radius:0 .5em .5em 0}
.stapel{position:absolute;top:-.1%;bottom:-.5%;background:repeating-linear-gradient(90deg,#cfc4a6 0 1px,#a89c7d 1px 2px,#ddd3b8 2px 3px)}
.stapel.l{right:50%;width:calc(50% + 2px + var(--links)*.5em)}.stapel.r{left:50%;width:calc(50% + 2px + (1 - var(--links))*.5em)}
.seite{position:absolute;top:0;width:var(--b);height:var(--h);overflow:hidden;cursor:pointer}
.seite.l{left:0}.seite.r{left:var(--b)}.seite.ende{cursor:default}
.seite.messe{visibility:hidden;pointer-events:none;left:-300vw}
.papier{position:absolute;top:0;left:0;width:var(--b);height:var(--h);box-sizing:border-box;padding:calc(var(--h)*.058) calc(var(--b)*.095) calc(var(--h)*.07);display:flex;flex-direction:column;font-family:Kalam,'Segoe Print',cursive;line-height:1.38;
background:var(--spur,none),radial-gradient(ellipse at 50% 46%,transparent 52%,rgba(92,58,22,calc(.09 + var(--fleck)*.26))),var(--korn,none),
repeating-linear-gradient(0deg,rgba(47,111,116,.13) 0 1px,transparent 1px calc(var(--h)*.0215)),repeating-linear-gradient(90deg,rgba(47,111,116,.13) 0 1px,transparent 1px calc(var(--h)*.0215)),var(--papier)}
.papier.f1{--spur:radial-gradient(circle at 84% 86%,transparent 8%,rgba(92,58,22,calc(var(--fleck)*.34)) 8.8%,rgba(92,58,22,calc(var(--fleck)*.1)) 9.6%,transparent 10%)}
.papier .text{flex:1;min-height:0}
.papier.eng .text{font-size:.84em;line-height:1.28}
.papier h2{margin:0 0 .5em;font:400 1.62em/1.1 'Alfa Slab One',Georgia,serif;color:var(--druck);text-transform:none;letter-spacing:.01em;text-shadow:none}
.papier h3{margin:0 0 .35em;font:400 1.02em/1.2 'Alfa Slab One',Georgia,serif;color:#2b6166}
.papier p{margin:0 0 .72em}
.papier .nr{position:absolute;bottom:calc(var(--h)*.026);font:.78em 'Special Elite',monospace;color:var(--druck);opacity:.62}
.papier .nr.l{left:calc(var(--b)*.095)}.papier .nr.r{right:calc(var(--b)*.095)}
.papier .offen{opacity:.66}
.papier mark{background:linear-gradient(100deg,transparent 1%,rgba(245,196,40,.62) 3%,rgba(250,208,60,.5) 96%,transparent 99%);color:inherit;-webkit-box-decoration-break:clone;box-decoration-break:clone;padding:.05em .18em;margin:0 -.18em}
.papier .jetzt{position:relative;margin:.1em 0 1.15em;padding:.85em 1em .8em;background:linear-gradient(170deg,#f0c04e,#e3a936);color:#2b1a08;font-weight:700;font-size:1.1em;line-height:1.3;box-shadow:0 .35em .6em rgba(40,24,8,.32);transform:rotate(-.7deg)}
.papier .absatz{display:flex;gap:.8em;margin-bottom:.75em}
.papier .absatz>b{flex:none;width:1.45em;text-align:right;font:400 1.15em/1.2 'Alfa Slab One',Georgia,serif;color:var(--rot)}
.papier .wer b,.papier .rede b{font-weight:700;color:var(--rot)}
.papier .notiz{position:relative;padding-left:1.15em}
.papier .notiz::before{content:'';position:absolute;left:0;top:.62em;width:.62em;height:.13em;background:var(--rot);transform:rotate(-8deg)}
.papier .eintrag{cursor:pointer;margin-bottom:.6em}
.papier [data-bogen]:hover{text-decoration:underline;text-decoration-thickness:.07em;text-underline-offset:.18em}
.papier .zeile{display:flex;align-items:baseline;gap:.5em;margin:0;line-height:1.42;cursor:pointer}
.papier .zeile i{flex:1;border-bottom:.12em dotted rgba(42,26,16,.45)}
.papier .zeile .z{font:.86em 'Special Elite',monospace;color:var(--druck)}
.papier .felder{display:flex;flex-wrap:wrap;gap:.42em;margin:.2em 0 1.3em}
.papier .eintrag+h3,.papier p+h3{margin-top:1.1em}
.papier .felder span{width:1.3em;height:1.3em;box-sizing:border-box;border:.1em solid rgba(42,26,16,.4)}
.papier .felder span.da{background:#2b6166;border-color:#2b6166;cursor:pointer}
.papier .felder span.da.neu{background:#e0a52f;border-color:#b87d14}
.papier .fund{margin:0 0 1.3em}
.papier .beleg{position:relative;padding:1em 1.1em .85em;background:var(--korn,none),#f8f3e4;color:var(--druck);font:.88em/1.5 'Special Elite','Courier New',monospace;white-space:pre-line;box-shadow:0 .16em .5em rgba(40,24,8,.35);transform:rotate(-.5deg)}
.papier .fund:nth-child(even) .beleg{transform:rotate(.6deg)}
.papier .beleg::before,#story-mappe .blatt::before{content:'';position:absolute;top:-.6em;left:50%;width:5.6em;height:1.3em;margin-left:-2.8em;background:rgba(214,190,128,.72);box-shadow:0 1px 2px rgba(0,0,0,.18);transform:rotate(-1.6deg)}
.papier .beleg::after{content:'';display:block;clear:both}
.papier .beleg .foto{float:right;width:42%;aspect-ratio:4/3;margin:-.1em -.2em .5em .9em;border:.38em solid #fffdf6;border-bottom-width:1.1em;background:#3a322a;box-shadow:0 .15em .45em rgba(0,0,0,.42);transform:rotate(2deg);overflow:hidden}
.papier .beleg .foto canvas{width:100%;height:100%;object-fit:cover;display:block}
.papier .beleg.band{padding-left:4.6em;background:var(--korn,none),#dfe6dc}
.papier .beleg.band .spulen{position:absolute;left:.8em;top:1em;width:3em;height:1.9em;border-radius:.25em;background:radial-gradient(circle at 28% 50%,#dfe6dc 0 .24em,#8d8778 .25em .5em,transparent .52em),radial-gradient(circle at 72% 50%,#dfe6dc 0 .24em,#8d8778 .25em .5em,transparent .52em),#2b2622}
.papier .merk{margin:.7em .2em 0}
.wurf{position:absolute;top:0;width:var(--b);height:var(--h);opacity:0;pointer-events:none}
.wurf.l{left:0;background:linear-gradient(270deg,rgba(20,12,6,.62),rgba(20,12,6,.12) 80%)}.wurf.r{left:var(--b);background:linear-gradient(90deg,rgba(20,12,6,.62),rgba(20,12,6,.12) 80%)}
.falz{position:absolute;top:0;bottom:0;left:calc(var(--b)*.86);width:calc(var(--b)*.28);pointer-events:none;background:linear-gradient(90deg,transparent,rgba(48,30,14,.16) 34%,rgba(30,18,8,.5) 50%,rgba(255,250,232,.2) 53%,rgba(48,30,14,.13) 68%,transparent)}
.seite::after{content:'';position:absolute;bottom:0;width:0;height:0;transition:width .16s,height .16s}
.seite.r::after{right:0;background:linear-gradient(315deg,#1f5459 48%,rgba(30,18,8,.45) 50%,#d6caaa 56%,#f6f0dd 100%)}
.seite.l::after{left:0;background:linear-gradient(45deg,#1f5459 48%,rgba(30,18,8,.45) 50%,#d6caaa 56%,#f6f0dd 100%)}
.seite:not(.ende):hover::after{width:2.7em;height:2.7em}
.register{position:absolute;inset:0;pointer-events:none}
.blattmarke{position:absolute;top:calc(5% + var(--i)*9.4%);left:100%;height:7.4%;box-sizing:border-box;padding:0 .9em 0 1.3em;display:flex;align-items:center;white-space:nowrap;font:.8em 'Special Elite',monospace;color:#1c120a;background:linear-gradient(90deg,rgba(0,0,0,.34),transparent .9em),var(--f);border-radius:0 .5em .5em 0;box-shadow:0 .2em .5em rgba(0,0,0,.4);cursor:pointer;pointer-events:auto}
.blattmarke.links{left:auto;right:100%;padding:0 1.3em 0 .9em;border-radius:.5em 0 0 .5em;background:linear-gradient(270deg,rgba(0,0,0,.34),transparent .9em),var(--f)}
.blattmarke:not(.an){filter:brightness(.72)}
.blattmarke:hover{filter:brightness(1.08)}
.blattmarke.an{padding-left:1.6em;font-size:.86em}
.blattmarke.neu span::after{content:'';display:inline-block;width:.55em;height:.55em;margin-left:.6em;border-radius:50%;background:#c4281a}
.blatt-bewegt{position:absolute;top:0;left:var(--b);width:var(--b);height:var(--h);transform-style:preserve-3d;transform-origin:0 50%;pointer-events:none}
.streif{position:absolute;top:0;width:var(--sb);height:100%;transform-style:preserve-3d;transform-origin:0 50%}
.blatt-bewegt .s{position:absolute;top:0;bottom:0;left:0;right:-.7px;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden}
.blatt-bewegt .s.h{transform:rotateY(180deg)}
.sch{position:absolute;inset:0;pointer-events:none}
.blatt-bewegt.deckel .s{top:-1.6%;bottom:-1.6%;right:-2.8%;overflow:visible}
.einband{background:repeating-linear-gradient(90deg,rgba(255,255,255,.05) 0 1px,transparent 1px 3px),repeating-linear-gradient(0deg,rgba(0,0,0,.13) 0 1px,transparent 1px 3px),linear-gradient(90deg,rgba(0,0,0,.42),transparent 7%,rgba(255,255,255,.08) 8%,transparent 10%),#1f5459;border-radius:0 .5em .5em 0}
.einband.h{border-radius:.5em 0 0 .5em}
.einband .papier{top:1.55%;left:auto;right:0}
.praegung{position:absolute;top:17%;left:0;right:0;text-align:center;font:400 1.75em/1.1 'Alfa Slab One',Georgia,serif;color:#e2b04a;text-shadow:0 1px 0 rgba(0,0,0,.5)}
.praegung i{display:block;width:4.2em;height:2.1em;margin:0 auto .7em;border-radius:4.2em 4.2em 0 0;background:repeating-radial-gradient(circle at 50% 100%,#e2b04a 0 .36em,transparent .37em .6em)}
.praegung b{font-weight:400}
.etikett{position:absolute;left:21%;right:18%;top:58%;padding:.75em .4em .65em;text-align:center;background:var(--korn,none),#ece4cd;color:var(--druck);font:1.3em 'Special Elite',monospace;box-shadow:0 1px 3px rgba(0,0,0,.5);transform:rotate(-1.1deg)}
.geht-auf>.l,.geht-auf .register{visibility:hidden}
.geht-auf .falz{opacity:0}
#story-mappe .fuss{font:.92em 'Special Elite',monospace;color:#e9ddc0;text-align:center;text-shadow:0 1px 3px #000}
#story-mappe .blatt{position:relative;font-size:max(17px,1.95vh);width:min(43em,92vw);max-height:86vh;box-sizing:border-box;display:flex;flex-direction:column;padding:2em 2.3em 1.2em;background:var(--korn,none),linear-gradient(175deg,#f8f2e0,#e9dfc4);box-shadow:0 1.5em 3em rgba(0,0,0,.6);transform:rotate(-.6deg);color:var(--druck);font-family:'Special Elite','Courier New',monospace}
#story-mappe .blatt h2{margin:0 0 .7em;font:400 1.5em/1.15 'Alfa Slab One',Georgia,serif;color:var(--druck);text-transform:none;letter-spacing:.01em;text-shadow:none}
#story-mappe .blatt .inhalt{overflow:auto;line-height:1.55}
#story-mappe .blatt .dok{font-size:1.16em;white-space:pre-line}
#story-mappe .blatt .foto{float:right;width:min(46%,38vh);margin:.3em .4em 1em 1.3em;border:8px solid #fffdf6;border-bottom-width:24px;box-shadow:0 3px 10px rgba(0,0,0,.45);transform:rotate(1.6deg)}
#story-mappe .blatt .foto[hidden]{display:none}
#story-mappe .blatt .pruefung{font:1.12em/1.38 Kalam,cursive;color:var(--tinte)}
#story-mappe .pruefung p{margin:0 0 .3em;padding:.4em .7em;cursor:pointer}
#story-mappe .pruefung p.wahl{background:rgba(245,196,40,.5)}
#story-mappe .pruefung p.weg{text-decoration:line-through;text-decoration-color:var(--rot);text-decoration-thickness:.16em;opacity:.7;cursor:default}
#story-mappe .blatt .fuss{margin-top:1.1em;color:var(--druck);text-align:right;text-shadow:none;opacity:.8}
`;
