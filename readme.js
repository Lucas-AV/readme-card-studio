// A whole README made of cards. Every picture is a normal card with its own options, so card.js draws them all.
import { LOOK, TYPE_LINKS, cardPath, defaults, escapeXml, measure, readmeCode, renderCard, settingsText, slug } from './card.js';

const WIDE = 840; // about the width of a README column on GitHub
const take = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
const base = (o, type, extra) => ({ ...defaults(type), ...take(o, LOOK), folder: o.folder, ...extra });
const PLAIN = { windowBar: false, bar: 'none', cardMotion: 'none', space: 'none' }; // small pieces stay simple whatever the look

const PROJECT_SIZE = {
  1: { width: WIDE, height: 170, pad: 28, titleSize: 32, descSize: 15, metricSize: 14, stackSize: 12.5, kickerSize: 11, ctaSize: 13 },
  2: {},
  3: { width: 280, titleSize: 22 },
};
const SHARE = { 1: '100%', 2: '49%', 3: '32%', 4: '24%' }; // how many fit in a row => width of each

export const projectOptions = (o, project) => base(o, 'project', { ...take(o, Object.keys(TYPE_LINKS.project)), ...PROJECT_SIZE[o.perRow], ...project });

/**
 * The sections that have something to show, in order.
 * @returns {{id: string, text?: string, rows?: Piece[][], more?: {title: string, pieces: Piece[]}}[]}
 *   Piece: { o: card options, size: {width} | {height}, field: (name in the card) => name in the README }
 */
export function readmeParts(o, getFont) {
  // a name also takes its "-light" twin, so "foo" and "foo light" never share a file
  const used = new Set();
  const file = (wanted) => {
    let name = slug(wanted);
    for (let i = 2; used.has(name) || used.has(`${name}-light`); i++) name = `${slug(wanted)}-${i}`;
    used.add(name).add(`${name}-light`);
    return name;
  };
  const piece = (options, name, size, field) => ({ o: { ...options, file: file(name) }, size, field });
  const full = { width: '100%' };
  /** Cards side by side get the height of the tallest. */
  const level = (pieces) => {
    const height = Math.max(...pieces.map((p) => renderCard(p.o, 'dark', getFont).height));
    for (const p of pieces) p.o.height = height;
    return pieces;
  };
  const chunk = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
  const filled = (rows) => rows.map((row, i) => ({ row, i })).filter(({ row }) => Object.values(row).some((v) => v.trim()));

  let pills = null; // shown at the top and again beside the contact line, from the same files
  const links = () => (pills ??= o.links.map((row, i) => ({ row, i })).filter(({ row }) => row.label.trim()).map(({ row, i }) => {
    const titleWeight = o.bodyWeight === '700' ? '700' : '500', f = getFont(o.bodyFont, titleWeight), inter = getFont('Inter', '400');
    if (f !== inter) f.fallback = inter;
    const label = row.label.trim();
    return piece(base(o, 'project', {
      ...PLAIN, textMotion: 'none', pattern: 'none', borderWidth: Math.max(1, o.borderWidth), radius: 18, pad: 9.5, height: 36, align: 'center', titleFont: o.bodyFont, titleWeight, titleSize: 14,
      width: Math.ceil(measure(f, label, 14)) + 36, title: label, url: row.url,
    }), `link-${label}`, { height: 36 }, (k) => `links.${i}.${k === 'url' ? 'url' : 'label'}`);
  }));

  const build = {
    banner: () => (o.title.trim() || o.desc.trim()) && {
      rows: [[piece(base(o, 'project', { title: o.title, desc: o.desc, align: o.align, width: WIDE, height: 60, pad: 40, gap: 8, titleSize: 46, descSize: 18 }), 'banner', full, (k) => k)]],
    },
    links: () => links().length && { rows: [links()] },
    metrics: () => {
      const rows = filled(o.metrics), n = rows.length;
      return n && { rows: [level(rows.map(({ row, i }) => piece(base(o, 'project', {
        ...PLAIN, title: row.value, desc: row.label, alt: `${row.value} ${row.label}`, align: 'center', width: { 1: WIDE, 2: 410, 3: 270, 4: 200 }[n], height: 60, gap: 4, titleSize: 30, descSize: 12.5,
      }), `metric-${row.label || row.value}`, { width: SHARE[n] }, (k) => `metrics.${i}.${k === 'title' ? 'value' : 'label'}`)))] };
    },
    about: () => o.about.trim() && { rows: [[piece(base(o, 'project', { ...PLAIN, desc: o.about, width: WIDE, height: 60, pad: 24, descSize: 15 }), 'about', full, () => 'about')]] },
    projects: () => {
      const all = filled(o.projects).map(({ row, i }) => piece(projectOptions(o, row), `project-${row.title}`, { width: SHARE[o.perRow] }, (k) => `projects.${i}.${k}`));
      if (!all.length) return null;
      for (const row of [...chunk(all.slice(0, o.shown), +o.perRow), ...chunk(all.slice(o.shown), +o.perRow)]) level(row);
      const heading = o.projectsTitle.trim() && piece(base(o, 'timeline', { ...PLAIN, fill: 'none', borderWidth: 0, pattern: 'none', pad: 4, height: 40, title: o.projectsTitle }), 'heading-projects', full, () => 'projectsTitle');
      return { rows: [...(heading ? [[heading]] : []), all.slice(0, o.shown)], more: all.length > o.shown ? { title: o.moreTitle.trim() || '…', pieces: all.slice(o.shown) } : undefined };
    },
    timeline: () => filled(o.items).length && {
      rows: [[piece(base(o, 'timeline', { ...take(o, ['items', 'marker', 'itemBox', 'dateSide', 'flow']), title: o.timelineTitle }), 'timeline', full, (k) => (k === 'title' ? 'timelineTitle' : k))]],
    },
    stack: () => filled(o.groups).length && {
      rows: [[piece(base(o, 'stack', { ...take(o, ['groups', 'stackStyle', 'labelSide', 'chipRadius']), title: o.stackTitle }), 'stack', full, (k) => (k === 'title' ? 'stackTitle' : k))]],
    },
    text: () => o.markdown.trim() && { text: o.markdown.trim() },
    contact: () => o.contact.trim() && {
      rows: [[piece(base(o, 'project', { ...PLAIN, title: o.contact, align: 'center', width: WIDE, height: 60, pad: 28, titleSize: 28 }), 'contact', full, () => 'contact')], ...(links().length ? [links()] : [])],
    },
  };
  return o.sections.filter((s) => s.on).flatMap(({ id }) => { const part = build[id](); return part ? [{ id, ...part }] : []; });
}

/** Every picture once, even when it shows up in two sections. */
export const readmePieces = (parts) => [...new Set(parts.flatMap((p) => [...(p.rows ?? []).flat(), ...(p.more?.pieces ?? [])]))];

// what each section writes; the links also show beside the contact line
const WRITES = { banner: ['title', 'desc'], metrics: ['metrics'], about: ['about'], projects: ['projects', 'projectsTitle', 'moreTitle'], timeline: ['items', 'timelineTitle'], stack: ['groups', 'stackTitle'], text: ['markdown'], contact: ['contact'] };
/** The README as anyone can read it: the text of hidden sections is not published, so it does not go along. */
export function published(o) {
  const on = (id) => o.sections.some((s) => s.id === id && s.on), blank = defaults('readme');
  const hidden = Object.entries(WRITES).filter(([id]) => !on(id)).flatMap(([, keys]) => keys);
  if (!on('links') && !on('contact')) hidden.push('links');
  return { ...o, ...take(blank, hidden) };
}

/** @param o the README options: when given, they go in a comment at the end, so the file can be opened and edited again */
export function readmeMarkdown(parts, o) {
  const row = (pieces) => `<p align="center">\n${pieces.map((p) => readmeCode(p.o, Object.entries(p.size).map(([k, v]) => ` ${k}="${v}"`).join(''))).join('\n')}\n</p>`;
  return `${parts.flatMap((p) => [
    ...(p.text ? [p.text] : []),
    ...(p.rows ?? []).map(row),
    ...(p.more ? [`<details>\n<summary><b>${escapeXml(p.more.title)}</b></summary>\n<br>\n\n${row(p.more.pieces)}\n\n</details>`] : []),
  ]).join('\n\n')}\n${o ? `\n<!-- Made with Readme Card Studio. Open this file there to edit it again: ${settingsText(published(o))} -->\n` : ''}`;
}

/** What goes in the repository: name => text. */
export function readmeFiles(parts, getFont, o) {
  const files = { 'README.md': readmeMarkdown(parts, o) };
  for (const { o } of readmePieces(parts)) {
    files[`${cardPath(o)}.svg`] = renderCard(o, 'dark', getFont).svg;
    files[`${cardPath(o)}-light.svg`] = renderCard(o, 'light', getFont).svg;
  }
  return files;
}
