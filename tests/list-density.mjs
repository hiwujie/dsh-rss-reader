import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DENSITY_OPTIONS, READING_DEFAULTS, validateSettings } from '../src/reading-settings.js';

assert.equal(READING_DEFAULTS.density, 'comfortable', 'comfortable must be the default list density');
assert.deepEqual(DENSITY_OPTIONS.map(([value]) => value), ['comfortable', 'compact']);
for (const [value] of DENSITY_OPTIONS) assert.equal(validateSettings({ density: value }).density, value);
assert.throws(() => validateSettings({ density: 'huge' }), /无效列表密度/);
assert.equal(validateSettings({ fontSize: 20 }).density, undefined, 'patches without density stay valid');

const css = readFileSync(new URL('../src/client/list-density.css', import.meta.url), 'utf8');
assert.equal((css.match(/\{/g) || []).length, (css.match(/\}/g) || []).length, 'density CSS braces must balance');
for (const selector of ['.qrs-root[data-density=\'comfortable\'] .qrs-source-row', '.qrs-root[data-density=\'comfortable\'] .qrs-source-count', '.qrs-root[data-density=\'comfortable\'] .qrs-source-caption', '.qrs-root[data-density=\'comfortable\'] button.qrs-entry', '.qrs-root[data-density=\'comfortable\'] .qrs-entry h3', '.qrs-root[data-density=\'comfortable\'] .qrs-summary']) {
  assert.ok(css.includes(selector), `missing comfortable-density coverage for ${selector}`);
}
assert.ok(!css.includes('.qrs-prose'), 'list density must not change article body typography');

const reader = readFileSync(new URL('../src/client/ReaderPage.jsx', import.meta.url), 'utf8');
assert.ok(reader.includes("import DENSITY from './list-density.css'"), 'density layer must be imported');
assert.ok(reader.includes('TYPOGRAPHY + DENSITY'), 'density layer must be appended after the typography layer');
assert.ok(reader.includes('data-density='), 'the panel root must publish the density state');

const appearance = readFileSync(new URL('../src/client/ReadingAppearance.jsx', import.meta.url), 'utf8');
assert.ok(appearance.includes('列表密度'), 'reading controls must expose the density setting');
console.log('List density: comfortable default, validated setting, stylesheet layering and UI control passed');
