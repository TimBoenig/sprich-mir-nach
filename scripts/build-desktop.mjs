// Baut das Spiel (vite) und kopiert es nach desktop/app, optional danach die Pakete (--pack).
// Mit --demo entsteht die Demo als eigenes Programm: eigener Name, eigene Spielstände, eigene Steam-Nummer (docs/demo.md).
// Aufruf: npm run desktop:build   |   npm run desktop:pack [-- --win --linux --mac]   (Ergebnis in desktop/release)
// Ohne Angabe entsteht das Paket für das eigene System. Von Linux aus gehen Windows und Linux; für den Mac siehe docs/desktop.md.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const desktop = path.join(root, 'desktop');
const run = (cmd, cwd = root) => execSync(cmd, { cwd, stdio: 'inherit' });

const demo = process.argv.includes('--demo');
run(demo ? 'npm run build:demo' : 'npm run build');
const app = path.join(desktop, 'app');
rmSync(app, { recursive: true, force: true });
// Source-Maps braucht die App nicht.
cpSync(path.join(root, demo ? 'dist-demo' : 'dist'), app, { recursive: true, filter: (f) => !f.endsWith('.map') });

if (process.argv.includes('--pack')) {
  if (!existsSync(path.join(desktop, 'node_modules'))) run('npm ci', desktop);
  const own = { win32: '--win', darwin: '--mac', linux: '--linux' }[process.platform];
  const wanted = ['--win', '--mac', '--linux'].filter((x) => process.argv.includes(x));
  // Ohne Apple-Zertifikat „ad hoc“ signieren, sonst startet die App auf M-Macs gar nicht.
  const adhoc = process.platform === 'darwin' && !process.env.CSC_LINK ? ' -c.mac.identity=-' : '';
  const { build, steamDemoAppId } = JSON.parse(readFileSync(path.join(desktop, 'package.json'), 'utf8'));
  // Der Name im Paket bestimmt den Benutzerordner: Demo und ganzes Spiel liegen nebeneinander, ohne sich Stände oder Einstellungen zu teilen.
  const config = path.join(desktop, 'demo-builder.json');
  if (demo) {
    const productName = `${build.productName} Demo`;
    writeFileSync(config, JSON.stringify({
      ...build, productName, appId: `${build.appId}.demo`, artifactName: build.artifactName.replace('SprichMirNach', 'SprichMirNach-Demo'),
      linux: { ...build.linux, executableName: `${build.linux.executableName}-demo` },
      extraMetadata: { name: 'sprich-mir-nach-demo', productName, steamAppId: steamDemoAppId },
    }));
  }
  try { run(`npx electron-builder ${(wanted.length ? wanted : [own]).join(' ')} --publish never${adhoc}${demo ? ' --config demo-builder.json' : ''}`, desktop); }
  finally { if (demo) rmSync(config, { force: true }); }
}
