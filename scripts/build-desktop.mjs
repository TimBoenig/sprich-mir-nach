// Baut das Spiel (vite) und kopiert es nach desktop/app, optional danach das Windows-Paket (--pack).
// Aufruf: npm run desktop:build   |   npm run desktop:pack   (Windows-ZIP in desktop/release)
import { execSync } from 'node:child_process';
import { cpSync, rmSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (cmd, cwd = root) => execSync(cmd, { cwd, stdio: 'inherit' });

run('npm run build');
const app = path.join(root, 'desktop', 'app');
rmSync(app, { recursive: true, force: true });
cpSync(path.join(root, 'dist'), app, { recursive: true });
// Source-Maps braucht die App nicht.
run(`find "${app}" -name "*.map" -delete`);

if (process.argv.includes('--pack')) {
  if (!existsSync(path.join(root, 'desktop', 'node_modules'))) run('npm install', path.join(root, 'desktop'));
  run('npx electron-builder --win zip --x64 --publish never', path.join(root, 'desktop'));
}
