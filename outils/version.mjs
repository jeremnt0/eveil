// Lancé automatiquement à chaque mise en ligne (ou à la main : npm run version-app).
// Met à jour dans sw.js la liste des fichiers gardés hors ligne et leur empreinte : c'est ce qui
// déclenche le message « Nouvelle version prête » sur les téléphones.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('../app/', import.meta.url));
const files = readdirSync(app, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => `${f.parentPath}/${f.name}`.replaceAll('\\', '/').slice(app.length).replace(/^\//, ''))
  .filter((f) => f !== 'sw.js' && !f.startsWith('.') && !/^(captures|licences)\//.test(f))
  .sort();

const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(app + f));
const version = hash.digest('hex').slice(0, 10);

const list = ['./', ...files.filter((f) => f !== 'index.html')];
const sw = readFileSync(`${app}sw.js`, 'utf8')
  .replace(/const VERSION = '.*?';/, `const VERSION = '${version}';`)
  .replace(/const FILES = \[[\s\S]*?\];/, `const FILES = [\n${list.map((f) => `  '${f}',`).join('\n')}\n];`);
writeFileSync(`${app}sw.js`, sw);
console.log(`Version ${version}, ${list.length} fichiers gardés hors ligne.`);
