import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FONTS, fontStack } from '../src/reading-settings.js';

const stack = fontStack({ readingFont: 'sourceHanSerif' });
assert.match(stack, /^"Source Han Serif SC"/);
assert.ok(stack.includes('"Noto Serif SC"'), 'installed Noto Serif SC must be in the Song fallback chain');
assert.ok(stack.indexOf('"Noto Serif SC"') < stack.indexOf('serif'), 'Noto Serif SC must precede generic serif');
assert.ok(FONTS.sans.family.includes('"Noto Sans SC"'));
assert.ok(FONTS.sourceHanSans.family.includes('"Noto Sans SC"'));
assert.match(fontStack({ readingFont: 'custom', customFont: 'My Reading Font' }), /^"My Reading Font",/);

const css = readFileSync(new URL('../src/client/reader-typography.css', import.meta.url), 'utf8');
assert.equal((css.match(/\{/g) || []).length, (css.match(/\}/g) || []).length, 'typography CSS braces must balance');
for (const selector of ['.qrs-prose p', '.qrs-prose h1', '.qrs-prose h2', '.qrs-prose h3', '.qrs-prose h4', '.qrs-prose :is(ul, ol)', '.qrs-prose li', '.qrs-prose blockquote', '.qrs-prose pre', '.qrs-prose code', '.qrs-prose table', '.qrs-prose figcaption', '.qrs-prose hr', '.qrs-prose details']) {
  assert.ok(css.includes(selector), `missing typography coverage for ${selector}`);
}
assert.ok(css.includes('font-weight: 400') && css.includes('font-synthesis-weight: none'), 'body must use a real regular weight without synthetic bold');
assert.ok(!css.includes('--qrs-bg-2'), 'prose surfaces must not reuse the card background for quotes/code');
assert.ok(css.includes('--qrs-surface-muted') && css.includes('--qrs-border-subtle'), 'typography must use theme-derived surfaces');

const reader = readFileSync(new URL('../src/client/ReaderPage.jsx', import.meta.url), 'utf8');
assert.ok(!reader.includes('.qrs-prose p{margin:1.1em 0}'), 'legacy prose margin rule must be removed');
assert.ok(!reader.includes('.qrs-prose blockquote{margin:1.4em 0'), 'legacy prose blockquote rule must be removed');
assert.ok(reader.includes("import TYPOGRAPHY from './reader-typography.css'") && reader.includes('REDESIGN + TYPOGRAPHY'), 'new typography layer must be appended after layout styles');
const adapted = readFileSync(new URL('../src/client/reader-redesign.css', import.meta.url), 'utf8');
assert.ok(adapted.includes('.qrs-root.qrs-columns-2.qrs-two-col-list') && adapted.includes('max-width: none;') && adapted.includes('padding-inline: clamp('), 'two-column list and card should fill their reading pane');
assert.ok(adapted.includes('.qrs-root.qrs-columns-2.qrs-two-col-reader') && adapted.includes('> .qrs-reader > .qrs-article.qrs-article-card'), 'two-column article card needs full adaptive width');
assert.ok(/\.qrs-source-name\s*\{\s*font-weight:\s*500;\s*\}/.test(adapted), 'source names must use a weight CJK fallback fonts render as regular');

const html = readFileSync(new URL('../src/host/sanitize.js', import.meta.url), 'utf8');
for (const tag of ['figure', 'figcaption', 'table', 'details', 'summary', 'blockquote', 'h1', 'h6']) assert.ok(html.includes(`'${tag}'`), `sanitizer lost ${tag}`);
console.log('Typography: font fallback, complete block coverage, single stylesheet layer and sanitizer support passed');
