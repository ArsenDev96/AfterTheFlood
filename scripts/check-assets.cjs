// Asset check, both ways:
//  1. every script, stylesheet and image the game references exists in dist/;
//  2. every file in dist/art/ is referenced by the game (no unused runtime assets ship).
// Usage: node scripts/check-assets.cjs
'use strict';
const {readFileSync, existsSync, readdirSync} = require('node:fs');
const {resolve, relative, join, sep} = require('node:path');
const dist = resolve(__dirname, '../dist');
const missing = [];
const seen = new Set();
const need = (ref, from) => {
  const clean = ref.split('?')[0].split('#')[0];
  if (clean.endsWith('-') || seen.has(clean)) return;   // a name built at run time (listed below)
  seen.add(clean);
  if (!existsSync(resolve(dist, clean))) missing.push(clean + '  (from ' + from + ')');
};
// The page: scripts, stylesheet, manifest, icons and preloads.
const html = readFileSync(resolve(dist, 'index.html'), 'utf8');
for (const m of html.matchAll(/(?:src|href)="\.\/([^"#]+)"/g)) need(m[1], 'index.html');
// The manifest's icons.
const manifest = JSON.parse(readFileSync(resolve(dist, 'manifest.webmanifest'), 'utf8'));
for (const icon of manifest.icons ?? []) need(icon.src.replace(/^\.\//, ''), 'manifest.webmanifest');
// Images named in the scripts and the stylesheet.
const sources = readdirSync(dist).filter(file => /\.(js|css)$/.test(file));
for (const file of sources) {
  const text = readFileSync(resolve(dist, file), 'utf8');
  for (const m of text.matchAll(/['"`(]\.\/(art\/[^'"`?)]+)(?:\?[^'"`)]*)?['"`)]/g)) need(m[1], file);
}
// The Workshop's art set is loaded from a template name in game.js ('./art/workshop/workshop-' + file + '.webp').
for (const name of ['water', 'banks', 'raft', 'doorway', 'reference-glints', 'bridge-lanterns']) need('art/workshop/workshop-' + name + '.webp', 'workshop art set');

// Every file under dist/art/ must be one of the references above.
const files = dir => readdirSync(dir, {withFileTypes: true})
  .flatMap(entry => entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]);
const unused = files(resolve(dist, 'art'))
  .map(file => relative(dist, file).split(sep).join('/'))
  .filter(file => !seen.has(file));

if (missing.length) console.error('Missing assets:\n  ' + missing.join('\n  '));
if (unused.length) console.error('Unreferenced runtime assets in dist/art (move sources to art/, delete copies):\n  ' + unused.join('\n  '));
if (missing.length || unused.length) process.exit(1);
console.log('All ' + seen.size + ' referenced assets exist, and every file in dist/art is referenced.');
