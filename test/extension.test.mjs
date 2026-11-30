import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import i18n from '../i18n.js';

const DIR = path.resolve(import.meta.dirname, '..');

test('every text the views and manifest use is in i18n.js, in both languages', () => {
  const used = new Set();
  const files = ['sidebar/index.jsx', 'panels/mail/index.jsx', ...fs.readdirSync(path.join(DIR, 'shared')).map((f) => `shared/${f}`)];
  for (const file of files) for (const m of fs.readFileSync(path.join(DIR, file), 'utf8').matchAll(/\bt\('([\w.]+)'/g)) used.add(m[1]);
  const manifest = fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8');
  for (const m of manifest.matchAll(/%([\w.]+)%/g)) used.add(m[1]);
  const has = (lang, key) => key.split('.').reduce((node, part) => node?.[part], i18n[lang]) !== undefined;
  for (const key of used) for (const lang of ['nl', 'en']) assert.ok(has(lang, key), `${lang}.${key}`);
  const keys = (node, at = '') => Object.entries(node).flatMap(([k, v]) => (typeof v === 'object' ? keys(v, `${at}${k}.`) : [`${at}${k}`])).sort();
  assert.deepEqual(keys(i18n.en), keys(i18n.nl));
});
