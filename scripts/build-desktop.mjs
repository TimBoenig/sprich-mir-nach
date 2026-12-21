// Baut das Spiel (vite) und kopiert es nach desktop/app, optional danach die Pakete (--pack).
// Aufruf: npm run desktop:build   |   npm run desktop:pack [-- --win --linux --mac]   (Ergebnis in desktop/release)
// Ohne Angabe entsteht das Paket für das eigene System. Von Linux aus gehen Windows und Linux; für den Mac siehe docs/desktop.md.
import { execSync } from 'node:child_process';
import { cpSync, rmSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const desktop = path.join(root, 'desktop');
const run = (cmd, cwd = root) => execSync(cmd, { cwd, stdio: 'inherit' });

run('npm run build');
const app = path.join(desktop, 'app');
rmSync(app, { recursive: true, force: true });
// Source-Maps braucht die App nicht.
cpSync(path.join(root, 'dist'), app, { recursive: true, filter: (f) => !f.endsWith('.map') });

if (process.argv.includes('--pack')) {
  if (!existsSync(path.join(desktop, 'node_modules'))) run('npm ci', desktop);
  const own = { win32: '--win', darwin: '--mac', linux: '--linux' }[process.platform];
  const wanted = ['--win', '--mac', '--linux'].filter((x) => process.argv.includes(x));
  // Ohne Apple-Zertifikat „ad hoc“ signieren, sonst startet die App auf M-Macs gar nicht.
  const adhoc = process.platform === 'darwin' && !process.env.CSC_LINK ? ' -c.mac.identity=-' : '';
  run(`npx electron-builder ${(wanted.length ? wanted : [own]).join(' ')} --publish never${adhoc}`, desktop);
}
