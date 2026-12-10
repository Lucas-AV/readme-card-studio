// Draws the pictures of this repository's README and writes its gallery. Run it after changing the engine or a template:
//   node tools/gallery.mjs
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { THEMES, escapeXml, readSettings, renderCard, sanitize } from '../card.js';
import { TEMPLATES, animate, applyTemplate } from '../templates.js';
import opentype from '../vendor/opentype.module.js';

const root = new URL('../', import.meta.url), STUDIO = 'https://lucas-av.github.io/readme-card-studio/';
const fonts = {};
const getFont = (family, weight) => (fonts[family + weight] ??= (() => { const b = readFileSync(new URL(`fonts/${family}-${weight}.ttf`, root)); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); })());
const draw = (path, o) => { for (const t of THEMES) writeFileSync(new URL(`${path}${t === 'light' ? '-light' : ''}.svg`, root), renderCard(o, t, getFont).svg); };

// the card at the top is its own source: it opens from the file it was saved in
draw('assets/card', readSettings(readFileSync(new URL('assets/card.svg', root), 'utf8')));

const PROJECT = { kicker: 'Open source', title: 'Night Train', desc: 'Plans sleeper trips across Europe and warns you before a connection gets tight.', metric: '1,200 routes', stack: 'TypeScript · Node.js · PostgreSQL', cta: 'Live demo ↗' };
const TIMELINE = { title: 'Experience', items: [
  { role: 'Senior Developer', org: 'Harbor Labs', date: '2024 – present', desc: 'Payments for 300 shops, with no downtime this year.' },
  { role: 'Developer', org: 'Small Planet', date: '2021 – 2024', desc: 'Took the mobile app from a prototype to the stores.' },
] };
const STACK = { title: 'Stack', stackStyle: 'tint', groups: [{ name: 'Backend', techs: 'Node.js, Python, PostgreSQL' }, { name: 'Frontend', techs: 'TypeScript, Vue, Tailwind' }, { name: 'Tools', techs: 'Docker, GitHub Actions, Figma' }] };

rmSync(new URL('assets/gallery', root), { recursive: true, force: true });
mkdirSync(new URL('assets/gallery', root), { recursive: true });
const template = (id) => TEMPLATES.find((t) => t.id === id);
/** One picture, linked to the studio. */
function picture(name, label, o, width, hash = '') {
  draw(`assets/gallery/${name}`, o);
  const src = `assets/gallery/${name}`;
  return `<a href="${STUDIO}${hash}"><picture><source media="(prefers-color-scheme: light)" srcset="${src}-light.svg"><img src="${src}.svg" width="${width}" alt="${escapeXml(label)}"></picture></a>`;
}
// the gallery is below the fold, where a movement that plays once is over before anyone gets there
const project = (id, more) => picture(id, `${template(id).en} template`, sanitize({ ...animate(applyTemplate(sanitize(PROJECT), template(id)), template(id)), motionLoop: true, ...more }), template(id).style.readmeWidth, `#t=${id}`);
const wide = (name, label, o, id) => picture(name, label, sanitize(applyTemplate(sanitize(o), template(id))), '100%');

const FIRST = ['neon', 'terminal', 'sunset', 'blueprint'], rest = TEMPLATES.map((t) => t.id).filter((id) => ![...FIRST, 'cosmos'].includes(id));
const row = (...pictures) => `<p align="center">\n${pictures.join('\n')}\n</p>`;
const half = rest.filter((id) => template(id).style.readmeWidth !== '100%'), full = rest.filter((id) => !half.includes(id));
const gallery = [
  row(...FIRST.map((id) => project(id, { height: 215 })), project('cosmos', { height: 215, space: 'rings' }), project('tide', { height: 215 })), // same height, so the rows line up
  `<details>\n<summary><b>More templates, a timeline and a stack</b></summary>\n<br>\n\n${row(...half.filter((id) => id !== 'tide').map((id) => project(id)), ...full.map((id) => project(id)), wide('timeline', 'Timeline card', { type: 'timeline', ...TIMELINE }, 'spine'), wide('stack', 'Stack card', { type: 'stack', ...STACK }, 'window'), wide('timeline-stars', 'Timeline as constellations', { type: 'timeline', ...TIMELINE, flow: 'stars' }, 'cosmos'), wide('stack-worlds', 'Stack as worlds', { type: 'stack', ...STACK, stackStyle: 'worlds' }, 'cosmos'))}\n\n</details>`,
].join('\n\n');

const readme = new URL('README.md', root), text = readFileSync(readme, 'utf8').replaceAll('\r\n', '\n');
const next = text.replace(/(<!-- gallery:start[^\n]*\n)[\s\S]*?(\n<!-- gallery:end -->)/, (_, start, end) => `${start}\n${gallery}\n${end}`);
if (!next.includes(gallery)) throw new Error('README.md has no gallery markers.');
writeFileSync(readme, next);
