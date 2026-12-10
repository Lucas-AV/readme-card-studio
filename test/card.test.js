import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import opentype from '../vendor/opentype.module.js';
import { FAMILIES, FIELDS, LOOK, PALETTES, TEXT_ROLES, THEMES, altText, contrast, defaults, measure, readSettings, readmeCode, renderCard, sanitize, settingsText, still, wrap } from '../card.js';
import { CARD_MOTIONS, PLAYS_ONCE, TEXT_MOTIONS } from '../motion.js';
import { SPACES } from '../space.js';
import { TEMPLATES, animate, applyTemplate, closestTemplate, templatesFor } from '../templates.js';
import { findProfile, profileTop, repoProject, userName } from '../github.js';
import { published, readmeFiles, readmeMarkdown, readmeParts, readmePieces } from '../readme.js';
import { crc32, zip } from '../zip.js';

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
  assert.doesNotMatch(code, /\n/); // a line starting with <source> would break the link on GitHub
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

const timeline = (o) => sanitize({ type: 'timeline', title: 'Trajetória', items: [
  { role: 'Residente em IA', org: 'Instituto', date: 'ago 2026 – atual', desc: 'Entregas avaliadas.' },
  { role: 'Desenvolvedor', org: 'Empresa', date: '2025', desc: 'ERP em produção.' }], ...o });
const stack = (o) => sanitize({ type: 'stack', title: 'Stack', groups: [
  { name: 'Backend', techs: 'PHP, Laravel · Java' }, { name: 'Dados', techs: 'MySQL' }], ...o });
const render = (o, theme = 'dark') => renderCard(o, theme, getFont);

test('timeline and stack render every option at every width without broken numbers', () => {
  const long = 'palavra '.repeat(30) + 'x'.repeat(120);
  for (const width of [200, 420, 840]) for (const theme of THEMES) {
    for (const marker of FIELDS.marker.options) for (const dateSide of ['right', 'under']) for (const itemBox of [true, false])
      assert.doesNotMatch(render(timeline({ width, marker, dateSide, itemBox, pad: 64, items: [{ role: long, date: long }, { org: 'só empresa' }, { desc: long }, {}] }), theme).svg, /NaN|undefined|Infinity/);
    for (const stackStyle of FIELDS.stackStyle.options) for (const labelSide of ['left', 'top'])
      assert.doesNotMatch(render(stack({ width, stackStyle, labelSide, pad: 64, groups: [{ name: long, techs: long }, { techs: 'a,,b' }, { name: 'só nome' }, {}] }), theme).svg, /NaN|undefined|Infinity/);
  }
  for (const type of ['timeline', 'stack']) assert.equal(render(sanitize({ type })).height, 60);
});

test('nothing is painted outside the card', () => {
  const cards = [200, 320, 840].flatMap((width) => [
    timeline({ width }), timeline({ width, dateSide: 'under', marker: 'ring' }), timeline({ width, itemBox: true, marker: 'number' }),
    ...['text', 'outline', 'tint'].map((stackStyle) => stack({ width, stackStyle, groups: [{ name: 'Mobile e jogos', techs: 'Flutter, React Native, Swift, Godot 4, ' + 'x'.repeat(80) }] })),
  ]);
  for (const o of cards) {
    const { svg, width, height } = render(o);
    for (const [, d] of svg.matchAll(/<path fill="#[0-9a-f]+" d="([^"]+)"/g)) {
      const n = opentypeNumbers(d);
      assert.ok(Math.min(...n.x) >= 0 && Math.max(...n.x) <= width - o.pad + 1, `${o.type} ${width} x ${Math.max(...n.x)}`);
      assert.ok(Math.min(...n.y) >= 0 && Math.max(...n.y) <= height, `${o.type} ${width} y`);
    }
  }
});
// every point of a path, control points included, as full positions
function opentypeNumbers(d) {
  const out = { x: [], y: [] }, per = { M: 2, l: 2, h: 1, v: 1, q: 4, c: 6 };
  let x = 0, y = 0, start = [0, 0];
  for (const [, name, rest] of d.matchAll(/([Mlhvqcz])([^Mlhvqcz]*)/g)) {
    if (name === 'z') { [x, y] = start; continue; }
    const n = [...rest.matchAll(/-?(?:\d+\.?\d*|\.\d+)/g)].map((m) => Number(m[0]));
    assert.equal(n.length, per[name], name + rest);
    const steps = name === 'h' ? [n[0], 0] : name === 'v' ? [0, n[0]] : n, [fromX, fromY] = name === 'M' ? [0, 0] : [x, y];
    for (let i = 0; i < steps.length; i += 2) { x = fromX + steps[i]; y = fromY + steps[i + 1]; out.x.push(x); out.y.push(y); }
    if (name === 'M') start = [x, y];
  }
  return out;
}

test('short paths draw the same letters', () => {
  const size = 40, text = 'Ágil 10.5 & @', o = card({ title: text, desc: '', width: 800, titleSize: size });
  const { svg, areas } = renderCard(o, 'dark', getFont), got = opentypeNumbers(svg.match(/<path fill="#e6edf3" d="([^"]+)"/)[1]);
  const f = getFont(o.titleFont, o.titleWeight), want = { x: [], y: [] };
  let x = areas[0].x, prev = null;
  for (const ch of text) {
    const g = f.charToGlyph(ch);
    if (prev) x += f.getKerningValue(prev, g) * size / f.unitsPerEm;
    for (const c of g.getPath(x, 0, size).commands) for (const k of ['x', 'x1', 'x2']) if (c[k] !== undefined) want.x.push(c[k]);
    x += g.advanceWidth * size / f.unitsPerEm;
    prev = g;
  }
  // rounding never moves a point by more than a hundredth
  const far = (a, b) => Math.max(...b.map((n) => Math.min(...a.map((m) => Math.abs(m - n)))));
  assert.ok(far(want.x, got.x) < .011 && far(got.x, want.x) < .011, `${far(want.x, got.x)} ${far(got.x, want.x)}`);
});

test('each row adds height, and a stack breaks between techs', () => {
  const one = timeline(), two = timeline({ items: [...one.items, ...one.items] });
  assert.ok(render(two).height > render(one).height);
  const narrow = stack({ width: 260, groups: [{ name: 'X', techs: 'PostgreSQL, Oracle PL/SQL, Redis, RabbitMQ, MongoDB' }] });
  assert.ok(render(narrow).height > render({ ...narrow, width: 840 }).height);
});

test('lists from a shared link are cut to size and cleaned', () => {
  const o = sanitize({ type: 'timeline', items: [...Array(50)].map(() => ({ role: '<script>x</script>', org: 5, evil: 1 })), groups: 'x' });
  assert.equal(o.items.length, 20);
  assert.deepEqual(o.items[0], { role: '<script>x</script>', org: '', date: '', desc: '', figure: '' });
  assert.deepEqual(o.groups, []);
  assert.doesNotMatch(render(o).svg, /<script/);
  assert.deepEqual(sanitize({ type: 'stack', groups: [null, 3] }).groups, [{ name: '', techs: '' }, { name: '', techs: '' }]);
  assert.equal(sanitize({ type: 'evil' }).type, 'project');
});

test('defaults are never shared between cards', () => {
  const a = defaults('timeline');
  a.items.push({});
  a.colors.dark.bg = 'x';
  assert.deepEqual(defaults('timeline').items, []);
  assert.notEqual(defaults('timeline').colors.dark.bg, 'x');
});

test('automatic alt text says what is in the card', () => {
  assert.equal(altText(timeline()), 'Trajetória: Residente em IA, Instituto, ago 2026 – atual; Desenvolvedor, Empresa, 2025');
  assert.equal(altText(stack()), 'Stack. Backend: PHP, Laravel, Java; Dados: MySQL');
});

test('templates change only the look of a timeline or stack', () => {
  for (const before of [timeline(), stack()]) for (const t of templatesFor(before.type)) {
    const after = applyTemplate(before, t);
    assert.deepEqual(sanitize(after), after, t.id);
    for (const k of Object.keys(before)) if (!LOOK.includes(k)) assert.deepEqual(after[k], before[k], k);
    for (const theme of THEMES) for (const role of TEXT_ROLES[before.type]) assert.ok(contrast(after.colors[theme][role], after.colors[theme].bg) >= 4.5);
  }
});

test('every texture, border and window bar is well formed on every type', () => {
  for (const make of [card, timeline, stack]) for (const pattern of FIELDS.pattern.options) for (const borderStyle of FIELDS.borderStyle.options) for (const windowBar of [true, false]) {
    const { svg } = render(make({ pattern, borderStyle, windowBar, patternOpacity: .5 }));
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
    for (const [, id] of svg.matchAll(/url\(#(\w)\)/g)) assert.ok(svg.includes(`id="${id}"`), `${pattern} ${borderStyle} ${id}`);
    for (const tag of ['g', 'defs', 'pattern', 'clipPath', 'linearGradient', 'radialGradient']) assert.equal(svg.split(`<${tag}>`).length + svg.split(`<${tag} `).length - 1, svg.split(`</${tag}>`).length, tag);
  }
});

test('the window bar keeps the minimum height', () => {
  assert.equal(render(card({ height: 300, windowBar: true })).height, 300);
});

test('every text on the card says which field it came from', () => {
  const names = (o) => {
    const { areas, width, height } = render(o);
    for (const a of areas) assert.ok(a.x >= -1 && a.y >= -1 && a.x + a.w <= width + 1 && a.y + a.h <= height + 1, a.field);
    return areas.map((a) => a.field).sort();
  };
  for (const windowBar of [true, false]) {
    for (const align of ['left', 'center']) {
      assert.deepEqual(names(card({ kicker: 'K', title: 'T', desc: 'D', metric: 'M', stack: 'S', cta: 'C', align, windowBar })), ['cta', 'desc', 'kicker', 'metric', 'stack', 'title']);
    }
    // the empty first entry is not drawn, and the second keeps its own number
    for (const dateSide of ['right', 'under']) {
      assert.deepEqual(names(timeline({ title: '', windowBar, dateSide, items: [{}, { role: 'R', org: 'O', date: '2025', desc: 'D' }] })), ['items.1.date', 'items.1.desc', 'items.1.org', 'items.1.role']);
    }
    for (const stackStyle of ['text', 'tint']) for (const labelSide of ['left', 'top']) {
      assert.deepEqual(names(stack({ title: 'T', windowBar, stackStyle, labelSide, groups: [{}, { name: 'N', techs: 'A, B' }] })), ['groups.1.name', 'groups.1.techs', 'title']);
    }
  }
});

test('every template has a mood to filter by', () => {
  for (const t of TEMPLATES) assert.ok(['calm', 'vivid', 'playful'].includes(t.mood), t.id);
});

const whole = (o) => sanitize({
  type: 'readme', title: 'Ana', desc: 'Dev', about: 'Sobre <mim>', contact: 'Vamos conversar?', projectsTitle: 'Projetos', moreTitle: 'Mais & mais', timelineTitle: 'Trajetória', stackTitle: 'Stack', markdown: '## Livre',
  links: [{ label: 'Site', url: 'https://a.dev' }, { label: '', url: 'https://b.dev' }, { label: 'E-mail', url: 'javascript:alert(1)' }],
  metrics: [{ value: '10', label: 'projetos' }, { value: '', label: '' }, { value: '3', label: 'apps com um nome bem comprido que quebra em linhas' }],
  projects: ['Um', 'Dois', 'Um', 'Um light', 'Cinco'].map((title, i) => ({ title, desc: 'Texto '.repeat(1 + i * 20), url: 'https://x.dev' })),
  items: [{ role: 'Dev', org: 'Empresa', date: '2025', desc: '' }], groups: [{ name: 'Backend', techs: 'PHP, Java' }], ...o,
});

test('a README has every section in order, and only those with content', () => {
  const ids = (o) => readmeParts(whole(o), getFont).map((p) => p.id);
  assert.deepEqual(ids(), ['banner', 'links', 'metrics', 'about', 'projects', 'timeline', 'stack', 'contact']);
  assert.deepEqual(ids({ sections: [{ id: 'stack', on: true }, { id: 'text', on: true }, { id: 'banner', on: false }, { id: 'evil', on: true }, { id: 'stack', on: true }] }).slice(0, 3), ['stack', 'text', 'links']);
  assert.deepEqual(readmeParts(sanitize({ type: 'readme' }), getFont), []);
  assert.equal(readmeMarkdown([]), '\n');
});

test('a README never points to a missing file, nor writes one file twice', () => {
  for (const folder of ['assets', '', '../../a b']) for (const perRow of ['1', '2', '3']) {
    const parts = readmeParts(whole({ folder, perRow, shown: 2 }), getFont), files = readmeFiles(parts, getFont), md = files['README.md'];
    const asked = new Set([...md.matchAll(/(?:src|srcset)="([^"]+)"/g)].map((m) => m[1]));
    assert.deepEqual([...asked].sort(), Object.keys(files).filter((f) => f !== 'README.md').sort());
    assert.equal(Object.keys(files).length, 1 + 2 * readmePieces(parts).length);
    for (const [name, svg] of Object.entries(files)) if (name !== 'README.md') assert.doesNotMatch(svg, /NaN|undefined/, name);
    assert.ok(Object.keys(files).every((f) => !f.includes('..')));
  }
});

test('README code is safe and keeps extra projects folded', () => {
  const md = readmeMarkdown(readmeParts(whole({ shown: 2 }), getFont));
  assert.doesNotMatch(md, /javascript:|<mim>/);
  assert.match(md, /<summary><b>Mais &amp; mais<\/b><\/summary>\n<br>\n\n<p align="center">/);
  assert.equal(md.split('<details>')[1].split('</details>')[0].match(/<picture>/g).length, 3);
  assert.doesNotMatch(readmeMarkdown(readmeParts(whole({ shown: 5 }), getFont)), /<details>/);
});

test('cards side by side in a README have the same height, and lead back to their field', () => {
  const parts = readmeParts(whole({ shown: 4 }), getFont), by = (id) => parts.find((p) => p.id === id);
  const height = (p) => renderCard(p.o, 'light', getFont).height;
  const [, projects] = by('projects').rows;
  assert.equal(height(projects[0]), height(projects[1]));
  assert.equal(height(projects[2]), height(projects[3]));
  assert.equal(new Set(by('metrics').rows[0].map(height)).size, 1);
  // the empty rows are skipped, so places are the ones in the form
  assert.equal(by('links').rows[0][1].field('title'), 'links.2.label');
  assert.equal(by('metrics').rows[0][1].field('title'), 'metrics.2.value');
  assert.equal(by('timeline').rows[0][0].field('items.0.role'), 'items.0.role');
  for (const p of readmePieces(parts)) for (const a of renderCard(p.o, 'dark', getFont).areas) assert.ok(p.field(a.field));
});

test('zip has the right checksums and layout', async () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const bytes = new DataView(await zip({ 'a.txt': 'olá', 'b/c.txt': '' }).arrayBuffer()), end = bytes.byteLength - 22;
  assert.equal(bytes.getUint32(end, true), 0x06054b50);
  assert.equal(bytes.getUint16(end + 10, true), 2);
  assert.equal(bytes.getUint32(end + 16, true) + bytes.getUint32(end + 12, true), end);
  assert.equal(bytes.getUint32(bytes.getUint32(end + 16, true), true), 0x02014b50);
});

test('letters built from rotated parts keep their shape', () => {
  // the plus sign in Fraunces is a bar and the same bar turned: as tall as it is wide
  const b = getFont('Fraunces', '400').charToGlyph('+').getPath(0, 0, 100).getBoundingBox();
  assert.ok(Math.abs((b.x2 - b.x1) - (b.y2 - b.y1)) < 8, JSON.stringify(b));
});

test('every template has its own movement, off until it is asked for', () => {
  assert.equal(new Set(TEMPLATES.map((t) => t.motion[1])).size, TEMPLATES.length);
  assert.deepEqual([...new Set(TEMPLATES.map((t) => t.motion[1]))].sort(), CARD_MOTIONS.filter((m) => m !== 'none').sort());
  for (const t of TEMPLATES) {
    const plain = applyTemplate(card(), t), moving = animate(plain);
    assert.ok(!renderCard(plain, 'dark', getFont).svg.includes('<style'), t.id);
    assert.equal(closestTemplate(plain).id, t.id);
    assert.deepEqual([moving.textMotion, moving.cardMotion], t.motion);
    // moving on to another template keeps the movement on, with the one of the new template
    assert.deepEqual(applyTemplate(moving, TEMPLATES[0]).cardMotion, TEMPLATES[0].motion[1]);
  }
});

test('movement is valid, safe and stops, in every type of card', () => {
  const content = { title: 'Ação "já" <b>', items: [{ role: 'Dev', org: 'X', date: '2024', desc: 'Y' }], groups: [{ name: 'A', techs: 'Go, C' }], cta: 'Ver' };
  for (const type of ['project', 'timeline', 'stack']) for (const [textMotion, cardMotion] of [...TEXT_MOTIONS.map((m) => [m, 'none']), ...CARD_MOTIONS.map((m) => ['none', m])]) {
    const o = card({ ...content, type, textMotion, cardMotion }), { svg, height } = renderCard(o, 'dark', getFont), name = `${type} ${textMotion} ${cardMotion}`;
    assert.ok(!/NaN|undefined|Infinity/.test(svg), name);
    assert.equal(height, renderCard(still(o), 'dark', getFont).height, name);
    assert.ok(!renderCard(still(o), 'dark', getFont).svg.includes('<style'), name);
    if (textMotion === 'none' && cardMotion === 'none') continue;
    const css = svg.match(/<style>(.*)<\/style>/)[1];
    assert.ok(css.startsWith('@media (prefers-reduced-motion:no-preference){'), name);
    assert.equal(css.split('{').length, css.split('}').length, name);
    assert.ok(!css.includes('infinite'), name);
    const loop = renderCard({ ...o, motionLoop: true }, 'dark', getFont).svg;
    assert.equal(loop.includes('infinite'), !PLAYS_ONCE.includes(cardMotion), name);
  }
});

test('space pictures are valid, stay still without movement, and add to any card movement', () => {
  for (const space of SPACES.slice(1)) for (const type of ['project', 'timeline', 'stack']) for (const theme of THEMES) {
    const o = card({ type, space, items: [{ role: 'Dev' }], groups: [{ name: 'A', techs: 'Go' }] }), draw = (more) => renderCard({ ...o, ...more }, theme, getFont).svg, name = `${space} ${type} ${theme}`;
    const plain = draw({}), moving = draw({ cardMotion: 'pop', textMotion: 'rise' }), loop = draw({ cardMotion: 'pop', motionLoop: true });
    for (const svg of [plain, moving, loop]) assert.ok(!/NaN|undefined/.test(svg), name);
    assert.ok(!plain.includes('<style') && !draw({ cardMotion: 'pop', still: true }).includes('<style'), name);
    assert.ok(moving.includes('scale(.92)') && !moving.includes('infinite') && loop.includes('infinite'), name);
    const css = moving.match(/<style>(.*)<\/style>/)[1], played = [...css.matchAll(/\.s\d+\{[^}]*animation:(\w+) ([\d.]+)s .*? (-?[\d.]+)s ([\d.]+)(?: alternate)? both\}/g)];
    assert.equal(css.split('{').length, css.split('}').length, name);
    assert.equal(played.length, new Set(moving.match(/class="s\d+"/g)).size, name); // a body that orbits is drawn twice, with the same classes
    for (const [, frames, one, delay, times] of played) {
      assert.ok(css.includes(`@keyframes ${frames}{`), `${name} ${frames}`);
      assert.ok(one * times + +delay < 5, `${name} ${frames} runs for too long`);
    }
  }
});

test('a route and a stack of worlds draw their own pictures, each with its own ids', () => {
  const items = [{ role: 'Novo', date: '2026' }, { role: 'Meio' }, {}, { role: 'Antigo' }], groups = Array.from({ length: 12 }, (_, i) => ({ name: `G${i}`, techs: 'A, B, C' }));
  for (const o of [timeline({ flow: 'across', items }), timeline({ flow: 'stars', items: [{ role: 'A', figure: 'auriga' }, { role: 'B', figure: 'constructor' }, { role: 'C' }] }), stack({ stackStyle: 'stars', groups }), stack({ stackStyle: 'worlds', groups })]) for (const theme of THEMES) for (const more of [{}, { space: 'moon', windowBar: true }, { width: 260 }]) {
    const svg = render({ ...o, ...more, textMotion: 'rise', cardMotion: 'pop' }, theme).svg, ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.doesNotMatch(svg, /NaN|undefined|infinite/);
    assert.equal(new Set(ids).size, ids.length);
    for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(id), id);
    for (const [, one, delay, times] of svg.matchAll(/\.s\d+\{[^}]*animation:\w+ ([\d.]+)s .*? (-?[\d.]+)s ([\d.]+)(?: alternate)? both\}/g)) assert.ok(one * times + +delay < 5, `${one} ${times} ${delay}`);
  }
  // the oldest entry comes first on the route, and an empty one is skipped
  const place = (field) => render(timeline({ flow: 'across', items }), 'dark').areas.find((a) => a.field === field).x;
  assert.ok(place('items.3.role') < place('items.1.role') && place('items.1.role') < place('items.0.role'));
});

test('a description keeps clear of the picture beside it', () => {
  const desc = 'palavra '.repeat(14).trim(), right = (space) => { const a = renderCard(card({ desc, space }), 'dark', getFont).areas.find((x) => x.field === 'desc'); return a.x + a.w; };
  assert.ok(right('none') > 350 && right('rings') < 290, `${right('none')} ${right('rings')}`);
});

test('in a README only the cards move, not the link buttons', () => {
  const o = sanitize({ type: 'readme', title: 'Ana', links: [{ label: 'Site', url: 'https://x.example' }], metrics: [{ value: '1', label: 'a' }], projects: [{ title: 'P' }], textMotion: 'letters', cardMotion: 'trace' });
  const pieces = Object.fromEntries(readmePieces(readmeParts(o, getFont)).map((p) => [p.o.file, [p.o.textMotion, p.o.cardMotion]]));
  assert.deepEqual(pieces, { banner: ['letters', 'trace'], 'link-site': ['none', 'none'], 'metric-a': ['letters', 'none'], 'project-p': ['letters', 'trace'] });
});

test('a card opens again from its own file, image included', () => {
  const image = 'data:image/png;base64,AAAA', o = card({ title: 'A & "B" <c> --> $& ]]>', desc: 'linha 1\nlinha 2 \\u0041', url: 'https://x.example/?a=1&b=2', titleSize: 31, motionLoop: true, image });
  for (const theme of THEMES) assert.deepEqual(readSettings(renderCard(o, theme, getFont).svg), o);
  for (const type of ['timeline', 'stack']) { const c = sanitize({ type, title: 'T', items: [{ role: 'Dev' }], groups: [{ name: 'A', techs: 'Go' }] }); assert.deepEqual(readSettings(renderCard(c, 'light', getFont).svg), c); }
  const [, inside] = renderCard(o, 'dark', getFont).svg.match(/<metadata[^>]*>(.*?)<\/metadata>/);
  assert.ok(!/[<>&]|--/.test(inside) && !inside.includes('base64'));
});

test('a README opens again from README.md, without the text of hidden sections', () => {
  const o = whole({ about: 'segredo', links: [{ label: 'Site', url: 'https://x.example' }], markdown: 'a --> b' });
  o.sections = o.sections.map((s) => ({ ...s, on: !['about', 'links'].includes(s.id) }));
  const md = readmeFiles(readmeParts(o, getFont), getFont, o)['README.md'], back = readSettings(md);
  assert.deepEqual(back, published(o));
  assert.ok(!md.includes('segredo') && back.title === o.title && back.markdown === 'a --> b');
  assert.equal(back.links.length, 1, 'the contact line still shows the links');
  assert.equal(md.match(/-->/g).length, 2, 'the one in the text and the end of the comment');
});

test('files from elsewhere are refused or cleaned', () => {
  for (const text of ['', '# README', '<svg><metadata id="readme-card-studio">{oops</metadata></svg>', '<svg><metadata>{}</metadata></svg>']) assert.equal(readSettings(text), null);
  const evil = readSettings('<svg><metadata id="readme-card-studio">{"title":5,"width":99999,"evil":1,"colors":{"dark":{"bg":"url(x)"}}}</metadata><image href="javascript:x"/></svg>');
  assert.deepEqual([evil.title, evil.width, evil.evil, evil.image, evil.colors.dark.bg], ['', 1200, undefined, '', PALETTES.ember.dark.bg]);
});

test('GitHub repositories become projects', async () => {
  assert.deepEqual(['Lucas-AV', ' @a ', 'https://github.com/a-b/c?d', 'github.com/x', 'a b', '../x', ''].map(userName), ['Lucas-AV', 'a', 'a-b', 'x', '', '', '']);
  const repo = (name, more) => ({ name, fork: false, description: null, language: null, topics: [], stargazers_count: 0, pushed_at: '2026-01-01', homepage: null, html_url: `https://github.com/a/${name}`, ...more });
  const answers = { '': { login: 'a', name: null, bio: 'Dev 🚀', blog: 'a.example', html_url: 'https://github.com/a' }, '/repos': [repo('old'), repo('A'), repo('copy', { fork: true }), repo('new', { pushed_at: '2026-02-01' }), repo('my_best-tool', { stargazers_count: 12, description: ':rocket: Faz ✅ tudo ❤️ em 1 dia™', language: 'Go', topics: ['go', 'cli'], homepage: 'https://t.example ' })] };
  const get = async (url) => ({ ok: true, json: async () => structuredClone(answers[url.includes('/repos') ? '/repos' : '']) }), L = (pt) => pt;
  const { user, repos } = await findProfile('a', get);
  assert.deepEqual(repos.map((r) => r.name), ['my_best-tool', 'new', 'old']);
  assert.deepEqual(repoProject(repos[0], L), { title: 'My best tool', desc: 'Faz tudo em 1 dia™', kicker: '', metric: '12 estrelas no GitHub', stack: 'Go · cli', cta: 'Ver projeto ↗', url: 'https://t.example' });
  assert.deepEqual([repoProject(repos[2], L).desc, repoProject(repos[2], L).metric, repoProject(repos[2], L).url], ['', '', 'https://github.com/a/old']);
  assert.deepEqual(profileTop(user), { title: 'a', desc: 'Dev', links: [{ label: 'GitHub', url: 'https://github.com/a' }, { label: 'Site', url: 'https://a.example' }] });
  for (const [status, message] of [[404, 'missing'], [403, 'limit'], [500, 'network']]) await assert.rejects(findProfile('a', async () => ({ ok: false, status })), { message });
  await assert.rejects(findProfile('a', async () => { throw new TypeError(); }), { message: 'network' });
});
