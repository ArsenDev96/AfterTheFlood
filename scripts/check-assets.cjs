// Asset availability check: every script, stylesheet and art file the game references must exist in dist/.
// Usage: node scripts/check-assets.cjs
'use strict';
const {readFileSync, existsSync} = require('node:fs');
const {resolve, dirname} = require('node:path');
const dist = resolve(__dirname, '../dist');
const missing = [];
const seen = new Set();
const need = (ref, from) => {
  const clean = ref.split('?')[0];
  if (clean.endsWith('-') || seen.has(clean)) return;   // a name built at run time (checked below)
  seen.add(clean);
  if (!existsSync(resolve(dist, clean))) missing.push(clean + '  (from ' + from + ')');
};
const html = readFileSync(resolve(dist, 'index.html'), 'utf8');
for (const m of html.matchAll(/(?:src|href)="\.\/([^"#]+)"/g)) need(m[1], 'index.html');
for (const file of ['game.js', 'audio.js', 'ui.js', 'river.js']) {
  if (!existsSync(resolve(dist, file))) { missing.push(file); continue; }
  const text = readFileSync(resolve(dist, file), 'utf8');
  for (const m of text.matchAll(/['"`]\.\/(art\/[^'"`?]+)(?:\?[^'"`]*)?['"`]/g)) need(m[1], file);
}
// Workshop art set is built from a template name in game.js.
for (const name of ['water','banks','raft','doorway','reference-glints','bridge-lanterns','carpenter','amber-glints']) need('art/workshop/workshop-' + name + '.webp', 'workshop art set');
need('art/bakery/bakery-baker.webp', 'baker sprite');
need('art/mill/mill-miller.webp', 'miller sprite');
if (missing.length) { console.error('Missing assets:\n  ' + missing.join('\n  ')); process.exit(1); }
console.log('All ' + seen.size + ' referenced assets exist.');
