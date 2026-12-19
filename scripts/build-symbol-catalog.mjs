#!/usr/bin/env node
/**
 * Build public/material-symbols/catalog.json from Google Fonts' icon metadata.
 *
 * The metadata endpoint has no CORS headers, so the app cannot read it at runtime:
 * run this script to refresh the bundled catalog when Google adds icons.
 *
 *   node scripts/build-symbol-catalog.mjs
 *
 * Output: { generated, icons: [[name, popularity, "tag tag …", pairFlag], …] }
 *   pairFlag: 1 = an `${name}_off` glyph exists, 2 = this is the `_off` glyph of an existing base, 0 = neither.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = 'https://fonts.google.com/metadata/icons?key=material_symbols&incomplete=true';
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../public/material-symbols/catalog.json');
const MAX_TAGS = 12;

const res = await fetch(SRC);
if (!res.ok) throw new Error(`metadata request failed: ${res.status}`);
const text = await res.text();
const meta = JSON.parse(text.slice(text.indexOf('{')));

const symbols = meta.icons.filter(i => !(i.unsupported_families || []).includes('Material Symbols Rounded'));
const names = new Set(symbols.map(i => i.name));

const icons = symbols
    .sort((a, b) => (b.popularity || 0) - (a.popularity || 0) || a.name.localeCompare(b.name))
    .map(i => {
        const pair = names.has(`${i.name}_off`) ? 1 : (i.name.endsWith('_off') && names.has(i.name.slice(0, -4)) ? 2 : 0);
        const tags = [...new Set((i.tags || []).map(t => t.toLowerCase()))].slice(0, MAX_TAGS).join(' ');
        return [i.name, i.popularity || 0, tags, pair];
    });

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({ generated: new Date().toISOString().slice(0, 10), icons }));
console.log(`${icons.length} icons, ${icons.filter(i => i[3] === 1).length} on/off pairs → ${OUT}`);
