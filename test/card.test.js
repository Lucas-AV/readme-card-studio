import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import opentype from '../vendor/opentype.module.js';
import { FAMILIES, PALETTES, THEMES, contrast, defaults, measure, readmeCode, renderCard, sanitize, wrap } from '../card.js';
import { TEMPLATES, applyTemplate } from '../templates.js';

const cache = {};
const getFont = (family, weight) => (cache[family + weight] ??= (() => {
  const b = readFileSync(new URL(`../fonts/${family}-${weight}.ttf`, import.meta.url));
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
})());
const card = (o) => sanitize({ title: 'Título', desc: 'Uma descrição.', ...o });

test('every bundled font loads and covers Portuguese', () => {
  for (const f of Object.keys(FAMILIES)) for (const w of ['400', '500', '700']) {
    const { missing, svg } = renderCard(card({ titleFont: f, titleWeight: w, title: 'Ação já é útil · ↗' }), 'dark', getFont);
    assert.deepEqual(missing, [], f + w);
    assert.ok(!svg.includes('NaN'));
  }
});

test('wrapped lines always fit, even one giant word', () => {
  const f = getFont('Inter', '400');
  for (const s of ['um texto comum que quebra em linhas', 'x'.repeat(200), 'curto\n\noutro'])
    for (const l of wrap(f, s, 12, 120)) assert.ok(measure(f, l, 12) <= 120, l);
  assert.equal(wrap(f, 'x'.repeat(200), 12, 120).join(''), 'x'.repeat(200));
});

test('card grows with the text and respects the minimum height', () => {
  assert.equal(renderCard(card(), 'dark', getFont).height, 200);
  assert.ok(renderCard(card({ desc: 'palavra '.repeat(70) }), 'dark', getFont).height > 200);
});

test('both themes render every layout without broken numbers', () => {
  const image = 'data:image/png;base64,AAAA';
  for (const theme of THEMES) for (const align of ['left', 'center']) for (const ctaPos of ['top', 'bottom']) for (const width of [200, 420])
    for (const pattern of ['none', 'glow', 'dots', 'grid']) for (const img of ['', image]) {
      const { svg } = renderCard(card({ align, ctaPos, width, pattern, image: img, pad: 64, cta: 'Ver a demonstração completa agora ↗', metric: '1', stack: 'a · b', fill: 'gradient' }), theme, getFont);
      assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
      assert.ok(!/(href|src)="https?:/.test(svg));
    }
});

test('shared links cannot inject markup or unknown values', () => {
  const o = sanitize({ title: '"><script>alert(1)</script>', width: 1e9, height: '9', align: 'x', image: 'https://evil.test/a.png', evil: 1, colors: { dark: { bg: 'red"/><script>' } } });
  assert.equal(o.width, 1200);
  assert.equal(o.height, defaults().height);
  assert.equal(o.align, 'left');
  assert.equal(o.image, '');
  assert.equal(o.colors.dark.bg, PALETTES.ember.dark.bg);
  assert.ok(!('evil' in o));
  assert.doesNotMatch(renderCard(o, 'dark', getFont).svg, /<script/);
  assert.doesNotMatch(readmeCode(o), /<script/);
  for (const bad of [null, 'x', 3, []]) assert.deepEqual(sanitize(bad), defaults());
});

test('README code: safe link, clean path, both themes', () => {
  const code = readmeCode(card({ url: 'https://example.com/?a=1&b=2', file: 'Meu Cartão!', folder: '../docs/img/' }));
  assert.match(code, /^<a href="https:\/\/example.com\/\?a=1&amp;b=2">/);
  assert.match(code, /srcset="docs\/img\/meu-cartao-light\.svg"/);
  assert.match(code, /src="docs\/img\/meu-cartao\.svg"/);
  assert.doesNotMatch(readmeCode(card({ url: 'javascript:alert(1)' })), /<a /);
});

test('palettes stay readable', () => {
  for (const [name, p] of Object.entries(PALETTES)) for (const t of THEMES) for (const role of ['kicker', 'title', 'desc', 'metric', 'stack'])
    assert.ok(contrast(p[t][role], p[t].bg) >= 4.5, `${name} ${t} ${role} ${contrast(p[t][role], p[t].bg).toFixed(2)}`);
});

test('templates use valid options, keep the text and render', () => {
  const mine = card({ title: 'Meu', url: 'https://example.com', cta: 'Ver' });
  for (const t of TEMPLATES) {
    const o = applyTemplate(mine, t);
    assert.deepEqual(sanitize(o), o, t.id);
    assert.equal(o.title, 'Meu');
    assert.equal(o.url, 'https://example.com');
    for (const theme of THEMES) assert.doesNotMatch(renderCard(o, theme, getFont).svg, /NaN|undefined/);
  }
});
