// Collects the licenses of the app and of everything shipped inside it into public/licenses.txt.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').trim();
const parts = [['Pursebook', read('LICENSE')]];
for (const font of ['Figtree', 'Gabarito']) parts.push([`${font} font`, read(`src/fonts/${font}-OFL.txt`)]);

// npm ls also exits with an error for a peer version warning, the list is complete either way
const { stdout } = spawnSync('npm ls --omit=dev --all --parseable', { encoding: 'utf8', shell: true });
const folders = stdout.trim().split(/\r?\n/).slice(1).filter((folder) => !folder.includes('@types'));
const missing = [];
for (const folder of [...new Set(folders)].sort()) {
  const { name, version, license } = JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8'));
  const file = fs.readdirSync(folder).find((f) => /^licen[cs]e/i.test(f));
  if (!file) missing.push(name);
  parts.push([`${name} ${version}`, file ? read(path.join(folder, file)) : `License: ${license}`]);
}
fs.writeFileSync('public/licenses.txt', parts.map(([title, text]) => `${title}\n${'='.repeat(title.length)}\n\n${text}\n`).join('\n\n'));
console.log(`${parts.length} licenses written`, missing.length ? `(no license file: ${missing.join(', ')})` : '');
