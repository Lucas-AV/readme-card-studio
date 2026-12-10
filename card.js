// Card engine: options in, self-contained SVG out. No DOM, so it also runs in Node.
import { CARD_MOTIONS, TEXT_MOTIONS, cardMotion, textMotion } from './motion.js';
import { SPACES, spaceRoom, spaceScene } from './space.js';

export const FAMILIES = { Fraunces: 'Fraunces', Inter: 'Inter', SpaceGrotesk: 'Space Grotesk', JetBrainsMono: 'JetBrains Mono', Sora: 'Sora', Outfit: 'Outfit', BricolageGrotesque: 'Bricolage Grotesque', Caveat: 'Caveat' };
export const THEMES = ['dark', 'light'];
const ROLES = ['bg', 'bg2', 'border', 'kicker', 'title', 'desc', 'metric', 'stack', 'accent'];

const text = (max, d = '') => ({ kind: 'text', max, d });
const num = (min, max, d, step = 1) => ({ kind: 'num', min, max, step, d });
const pick = (options, d) => ({ kind: 'enum', options, d });
const bool = (d) => ({ kind: 'bool', d });
const font = (d) => pick([...Object.keys(FAMILIES), 'custom'], d);
const weight = (d) => pick(['400', '500', '700'], d);
const list = (max, fields) => ({ kind: 'list', max, fields, d: [] });

export const TYPES = ['project', 'timeline', 'stack', 'readme'];
/** Parts of a whole README, in the order they start. */
export const SECTIONS = ['banner', 'links', 'metrics', 'about', 'projects', 'timeline', 'stack', 'text', 'contact'];

// Single source of truth: defaults, limits and what a shared link may contain.
export const FIELDS = {
  type: pick(TYPES, 'project'),
  kicker: text(80), title: text(120), desc: text(600), metric: text(120), stack: text(200), cta: text(40),
  url: text(500), alt: text(300), file: text(60, 'card'), folder: text(120, 'assets'), readmeWidth: pick(['auto', '100%', '49%', '32%'], 'auto'),
  width: num(200, 1200, 420), height: num(60, 800, 200), pad: num(4, 64, 16), gap: num(0, 40, 10), radius: num(0, 60, 12), borderWidth: num(0, 8, 1),
  align: pick(['left', 'center'], 'left'), ctaPos: pick(['top', 'bottom'], 'top'), ctaStyle: pick(['outline', 'solid'], 'outline'), ctaRadius: num(0, 20, 12),
  titleFont: font('Fraunces'), titleWeight: weight('400'), bodyFont: font('Inter'), bodyWeight: weight('400'),
  kickerSize: num(6, 30, 9.5, .5), titleSize: num(10, 80, 24, .5), descSize: num(8, 40, 12, .5), metricSize: num(8, 40, 12, .5), stackSize: num(6, 30, 10.5, .5), ctaSize: num(8, 24, 11, .5),
  lineHeight: num(1, 2.2, 1.5, .05), kickerSpacing: num(0, .4, .16, .01), kickerUpper: bool(true),
  fill: pick(['solid', 'gradient', 'none'], 'solid'), angle: num(0, 360, 135, 5),
  pattern: pick(['none', 'glow', 'aurora', 'dots', 'grid', 'lines', 'waves', 'plus', 'stars'], 'none'), patternOpacity: num(.02, 1, .2, .02),
  bar: pick(['none', 'left', 'top', 'bottom'], 'none'), barSize: num(1, 24, 4),
  borderStyle: pick(['solid', 'accent', 'gradient', 'dashed'], 'solid'), windowBar: bool(false),
  textMotion: pick(TEXT_MOTIONS, 'none'), cardMotion: pick(CARD_MOTIONS, 'none'), motionLoop: bool(false), space: pick(SPACES, 'none'),
  imageSize: num(16, 240, 48), imageRadius: num(0, 120, 10),
  // timeline and stack
  items: list(20, { role: text(120), org: text(120), date: text(60), desc: text(400), figure: text(20) }),
  groups: list(20, { name: text(60), techs: text(400) }),
  underline: bool(true), itemGap: num(4, 60, 22), itemSize: num(8, 40, 19, .5),
  marker: pick(['dot', 'ring', 'square', 'diamond', 'number', 'none'], 'dot'), itemBox: bool(false), dateSide: pick(['right', 'under'], 'right'), flow: pick(['down', 'across', 'stars'], 'down'),
  stackStyle: pick(['text', 'outline', 'tint', 'solid', 'stars', 'worlds'], 'text'), labelSide: pick(['left', 'top'], 'left'), chipRadius: num(0, 30, 6),
  // whole README: title and desc are the banner; items and groups are its timeline and stack
  sections: { kind: 'sections', d: SECTIONS.map((id) => ({ id, on: id !== 'text' })) },
  links: list(8, { label: text(40), url: text(500) }),
  metrics: list(4, { value: text(24), label: text(80) }),
  about: text(1000), contact: text(120), markdown: text(6000),
  projects: list(24, { title: text(120), desc: text(600), kicker: text(80), metric: text(120), stack: text(200), cta: text(40), url: text(500) }),
  projectsTitle: text(120), moreTitle: text(80), timelineTitle: text(120), stackTitle: text(120),
  perRow: pick(['1', '2', '3'], '2'), shown: num(1, 24, 4),
};

// where each type starts, when it differs from the project card
const TYPE_DEFAULTS = {
  project: {},
  timeline: { width: 840, height: 60, pad: 28, gap: 2, readmeWidth: '100%', metricSize: 12.5, descSize: 13, stackSize: 12, file: 'timeline' },
  stack: { width: 840, height: 60, pad: 28, gap: 6, itemGap: 14, readmeWidth: '100%', kickerSize: 10, descSize: 13.5, file: 'stack' },
  readme: {},
};

/** Options that make cards look like a set. The page keeps them the same across types. */
export const LOOK = ['titleFont', 'titleWeight', 'bodyFont', 'bodyWeight', 'kickerUpper', 'kickerSpacing', 'radius', 'borderWidth', 'borderStyle', 'windowBar', 'fill', 'angle', 'pattern', 'patternOpacity', 'bar', 'barSize', 'textMotion', 'cardMotion', 'motionLoop', 'space', 'colors'];

/** The card as it looks once every movement is over: for PNG files and for a preview that is being edited. */
export const still = (o) => ({ ...o, still: true });

/** What a README shares with each single card, as card option => README option, so it is never typed twice. */
export const TYPE_LINKS = {
  project: { align: 'align', ctaStyle: 'ctaStyle', ctaPos: 'ctaPos', ctaRadius: 'ctaRadius' },
  timeline: { title: 'timelineTitle', items: 'items', marker: 'marker', itemBox: 'itemBox', dateSide: 'dateSide', flow: 'flow' },
  stack: { title: 'stackTitle', groups: 'groups', stackStyle: 'stackStyle', labelSide: 'labelSide', chipRadius: 'chipRadius' },
};

/** Colors each type draws as text, for the contrast check. */
export const TEXT_ROLES = { project: ['title', 'desc', 'kicker', 'metric', 'stack'], timeline: ['title', 'metric', 'stack', 'desc'], stack: ['title', 'kicker'], readme: ['title', 'desc', 'kicker', 'metric', 'stack'] };

const palette = (accentDark, accentLight, dark = {}, light = {}) => ({
  dark: { bg: '#161b22', bg2: '#0d1117', border: '#30363d', kicker: '#8b949e', title: '#e6edf3', desc: '#9198a1', metric: accentDark, stack: '#8b949e', accent: accentDark, ...dark },
  light: { bg: '#f6f8fa', bg2: '#ffffff', border: '#d0d7de', kicker: '#656d76', title: '#1f2328', desc: '#59636e', metric: accentLight, stack: '#656d76', accent: accentLight, ...light },
});
export const PALETTES = {
  ember: palette('#ffb066', '#bc4c00'),
  violet: palette('#b9a3ff', '#6f42c1', { bg: '#1b1730', bg2: '#110e20', border: '#3b3360' }, { bg: '#f7f4ff', border: '#d9cff5' }),
  forest: palette('#7ee2a8', '#116b3a', { bg: '#12211b', bg2: '#0b1511', border: '#274437' }, { bg: '#f1f9f4', border: '#c5dfd0' }),
  ocean: palette('#79c0ff', '#0860ca', { bg: '#0f2033', bg2: '#0a1421', border: '#24435f' }, { bg: '#f0f7ff', border: '#c4dbf2' }),
  rose: palette('#ff9bb8', '#b4234f', { bg: '#271620', bg2: '#170c13', border: '#512c3f' }, { bg: '#fff4f7', border: '#f0ccd8' }),
  mono: palette('#e6edf3', '#1f2328'),
  teal: palette('#5eead4', '#0f766e', { bg: '#0d2225', bg2: '#081517', border: '#1f4a4d' }, { bg: '#effbf9', border: '#bfe3dd' }),
  gold: palette('#f2cc60', '#7d5a00', { bg: '#211c10', bg2: '#141108', border: '#4d4222' }, { bg: '#fffaeb', border: '#eadcae' }),
  crimson: palette('#ff8f87', '#b3261e', { bg: '#2a1414', bg2: '#180b0b', border: '#5a2a2a' }, { bg: '#fff5f4', border: '#f2cdca' }),
  nord: palette('#88c0d0', '#2f6077', { bg: '#2b3240', bg2: '#20262f', border: '#465064', kicker: '#a9b4c6', desc: '#b4bfd0', stack: '#a9b4c6' }, { bg: '#eef2f7', border: '#cbd5e1', kicker: '#586475', stack: '#586475' }),
  // two accents: the second one shows in the highlight, the aurora and the gradient border
  neon: palette('#ff7ae0', '#a3157f', { bg: '#17122b', bg2: '#0c0918', border: '#3d2f6b', metric: '#5ee7ff' }, { bg: '#fdf5ff', border: '#e5cdf0', metric: '#0b6a86' }),
  sunset: palette('#ffa45c', '#b04a00', { bg: '#261624', bg2: '#160d18', border: '#553048', metric: '#ff8fb1' }, { bg: '#fff6f0', border: '#f3d5c3', metric: '#b02a5b' }),
};

export const defaults = (type = 'project') => ({ ...structuredClone(Object.fromEntries(Object.entries(FIELDS).map(([k, f]) => [k, f.d]))), ...TYPE_DEFAULTS[type], type, image: '', colors: structuredClone(PALETTES.ember) });

const HEX = /^#[0-9a-f]{6}$/i;
const IMAGE = /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

/** Shared links and saved state are untrusted: keep known keys, right types, inside limits. */
export function sanitize(input) {
  if (!input || typeof input !== 'object') return defaults();
  const out = defaults(TYPES.includes(input.type) ? input.type : 'project');
  for (const [key, f] of Object.entries(FIELDS)) {
    const v = input[key];
    if (f.kind === 'text' && typeof v === 'string') out[key] = v.slice(0, f.max);
    if (f.kind === 'num' && typeof v === 'number' && Number.isFinite(v)) out[key] = Math.min(f.max, Math.max(f.min, v));
    if (f.kind === 'enum' && f.options.includes(v)) out[key] = v;
    if (f.kind === 'bool' && typeof v === 'boolean') out[key] = v;
    if (f.kind === 'sections' && Array.isArray(v)) {
      const known = v.filter((s, i) => SECTIONS.includes(s?.id) && v.findIndex((x) => x?.id === s.id) === i).map((s) => ({ id: s.id, on: s.on === true }));
      out[key] = [...known, ...f.d.filter((s) => !known.some((k) => k.id === s.id)).map((s) => ({ ...s }))];
    }
    if (f.kind === 'list' && Array.isArray(v)) {
      out[key] = v.slice(0, f.max).map((row) => Object.fromEntries(Object.entries(f.fields).map(([k, t]) => [k, typeof row?.[k] === 'string' ? row[k].slice(0, t.max) : ''])));
    }
  }
  if (typeof input.image === 'string' && IMAGE.test(input.image)) out.image = input.image;
  for (const t of THEMES) for (const r of ROLES) {
    const v = input.colors?.[t]?.[r];
    if (typeof v === 'string' && HEX.test(v)) out.colors[t][r] = v.toLowerCase();
  }
  return out;
}

export const escapeXml = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
  .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const r2 = (n) => Math.round(n * 100) / 100;

// settings inside the files --------------------------------------------------
/** What differs from a new card, which is all it takes to build this one again. The image is left out: it is too big for a link. */
export function changes(o) {
  const base = { ...defaults(o.type), type: '' }; // the type always goes along
  delete base.image;
  return Object.fromEntries(Object.keys(base).filter((k) => JSON.stringify(o[k]) !== JSON.stringify(base[k])).map((k) => [k, o[k]]));
}
/** JSON that can sit inside XML and inside an HTML comment as it is. */
export const settingsText = (o) => JSON.stringify(changes(o)).replace(/[<>&]/g, (ch) => `\\u00${ch.charCodeAt(0).toString(16)}`).replace(/--/g, '-\\u002d');
/** The options of a card or README from a file made here, or null. The file can come from anyone, so it goes through sanitize(). */
export function readSettings(text) {
  const found = /<metadata id="readme-card-studio">([^<]*)<\/metadata>/.exec(text) ?? /<!-- Made with Readme Card Studio[^{\n]*(\{.*?\}) -->/.exec(text);
  if (!found) return null;
  try { return sanitize({ ...JSON.parse(found[1]), image: /<image href="([^"]*)"/.exec(text)?.[1] }); } catch { return null; }
}

/** A glyph as a short path: steps from the last point instead of full positions. Rounding the points, not the steps, keeps errors from adding up. */
function outline(commands) {
  const at = (n) => Math.round(n * 100);
  let out = '', x = 0, y = 0, startX = 0, startY = 0;
  for (const c of commands) {
    if (c.type === 'Z') { out += 'z'; x = startX; y = startY; continue; }
    const toX = at(c.x), toY = at(c.y);
    let name, steps;
    if (c.type === 'M') { name = 'M'; steps = [toX, toY]; startX = toX; startY = toY; }
    else if (c.type === 'L') {
      if (toX === x && toY === y) continue;
      [name, steps] = toY === y ? ['h', [toX - x]] : toX === x ? ['v', [toY - y]] : ['l', [toX - x, toY - y]];
    } else {
      name = c.type.toLowerCase();
      steps = [c.x1, c.y1, ...(c.type === 'C' ? [c.x2, c.y2] : []), c.x, c.y].map((n, i) => at(n) - (i % 2 ? y : x));
    }
    out += name + steps.map((n) => String(n / 100).replace(/^(-?)0\./, '$1.')).join(' ').replace(/ -/g, '-');
    x = toX;
    y = toY;
  }
  return out;
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4));
  return .2126 * r + .7152 * g + .0722 * b;
}
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + .05) / (lo + .05);
}

const readableOn = (color) => (contrast(color, '#000000') > contrast(color, '#ffffff') ? '#000000' : '#ffffff');

// a character the chosen font lacks is drawn with Inter
const fontFor = (f, ch) => (f.fallback && !f.charToGlyphIndex(ch) ? f.fallback : f);

/** Glyph positions for one line. Returns the width too, so wrapping uses the real measure. */
function shape(f, str, size, spacing = 0) {
  const glyphs = [];
  let x = 0, prev = null, prevFont = null;
  for (const ch of str) {
    const used = fontFor(f, ch), scale = size / used.unitsPerEm, g = used.charToGlyph(ch);
    if (prev) x += (used === prevFont ? used.getKerningValue(prev, g) * scale : 0) + spacing * size;
    glyphs.push([g, x]);
    x += g.advanceWidth * scale;
    prev = g;
    prevFont = used;
  }
  return { glyphs, width: x };
}
export const measure = (f, str, size, spacing) => shape(f, str, size, spacing).width;

export function wrap(f, str, size, max, spacing = 0) {
  const fits = (s) => measure(f, s, size, spacing) <= max;
  const lines = [];
  for (const paragraph of str.split('\n')) {
    let line = '';
    for (let word of paragraph.split(/\s+/).filter(Boolean)) {
      if (line && fits(`${line} ${word}`)) { line += ` ${word}`; continue; }
      if (line) lines.push(line);
      // a single word wider than the card: break it by character
      while (!fits(word) && [...word].length > 1) {
        const chars = [...word];
        let n = chars.length - 1;
        while (n > 1 && !fits(chars.slice(0, n).join(''))) n--;
        lines.push(chars.slice(0, n).join(''));
        word = chars.slice(n).join('');
      }
      line = word;
    }
    lines.push(line);
  }
  return lines;
}

/**
 * @param o options from sanitize()
 * @param theme 'dark' | 'light'
 * @param getFont (family, weight) => opentype.js font
 * @returns {{svg: string, width: number, height: number, missing: string[], areas: {field: string, x: number, y: number, w: number, h: number}[]}}
 *   areas: where each field was drawn, named like 'title' or 'items.0.role'
 */
export function renderCard(o, theme, getFont) {
  const c = o.colors[theme], W = o.width, inner = Math.max(20, W - 2 * o.pad), center = o.type === 'project' && o.align === 'center';
  const titleFont = getFont(o.titleFont, o.titleWeight), body = getFont(o.bodyFont, o.bodyWeight), strong = getFont(o.bodyFont, o.bodyWeight === '700' ? '700' : '500');
  const inter = getFont('Inter', '400');
  for (const f of [titleFont, body, strong]) if (f !== inter) f.fallback = inter;
  const missing = new Set();
  const noteMissing = (f, s) => { for (const ch of s) if (!/\s/.test(ch) && !fontFor(f, ch).charToGlyphIndex(ch)) missing.add(ch); };

  const moving = textMotion(o);
  const draw = (f, str, size, x, baseline, color, spacing = 0, anchor = 'start', main = false) => {
    const s = shape(f, str, size, spacing);
    const x0 = anchor === 'middle' ? x - s.width / 2 : anchor === 'end' ? x - s.width : x;
    const glyphs = s.glyphs.map(([g, gx], i) => ({ d: outline(g.getPath(x0 + gx, baseline, size).commands), x: x0 + gx, w: (s.glyphs[i + 1]?.[1] ?? s.width) - gx }));
    const moved = main && moving.title(glyphs, { color, size, x: x0, y: baseline });
    if (moved) return moved;
    const d = glyphs.map((g) => g.d).join('');
    return d ? `<path fill="${color}" d="${d}"${moving.at(x0, baseline)}/>` : '';
  };
  // a window bar pushes everything down by its own height
  const barH = o.windowBar ? 30 : 0, areas = [];
  const mark = (field, x, y, w, h) => areas.push({ field, x, y: y + barH, w, h });
  /** A wrapped paragraph: its height, and how to paint it once its place is known. */
  const block = (str, f, size, color, max, { spacing = 0, lh = o.lineHeight, field } = {}) => {
    const value = str.trim();
    if (!value) return null;
    noteMissing(f, value);
    const lines = wrap(f, value, size, max, spacing);
    const height = lines.length * size * lh;
    return { height, paint: (x, y) => {
      const w = Math.max(...lines.map((l) => measure(f, l, size, spacing)));
      mark(field, center ? (W - w) / 2 : x, y, w, height);
      return lines.map((l, i) => draw(f, l, size, center ? W / 2 : x, y + size * lh * (i + .5) + size * .36, color, spacing, center ? 'middle' : 'start', field === 'title')).join('');
    } };
  };

  const inside = o.fill === 'none' ? { dark: '#0d1117', light: '#ffffff' }[theme] : c.bg;
  const ctx = { o, c, inside, W, inner, center, titleFont, body, strong, noteMissing, draw, block, mark, moving };
  if (barH) ctx.o = { ...o, height: o.height - barH };
  const laid = { project: layoutProject, timeline: layoutTimeline, stack: layoutStack }[o.type](ctx);
  const H = laid.H + barH, words = laid.content + moving.finish(c.accent), content = barH ? `<g transform="translate(0 ${barH})">${words}</g>` : words;

  // background
  const b = o.borderWidth, shapeAttrs = `x="${b / 2}" y="${b / 2}" width="${W - b}" height="${H - b}" rx="${Math.min(o.radius, W / 2, H / 2)}"`;
  const rad = (o.angle - 90) * Math.PI / 180, dx = Math.cos(rad) / 2, dy = Math.sin(rad) / 2;
  let defs = `<clipPath id="c"><rect ${shapeAttrs}/></clipPath>`, back = '';
  if (o.fill === 'solid') back += `<rect width="${W}" height="${H}" fill="${c.bg}"/>`;
  if (o.fill === 'gradient') {
    defs += `<linearGradient id="g" x1="${r2(.5 - dx)}" y1="${r2(.5 - dy)}" x2="${r2(.5 + dx)}" y2="${r2(.5 + dy)}"><stop stop-color="${c.bg}"/><stop offset="1" stop-color="${c.bg2}"/></linearGradient>`;
    back += `<rect width="${W}" height="${H}" fill="url(#g)"/>`;
  }
  if (o.pattern === 'glow') defs += `<radialGradient id="p" cx="1" cy="0" r="1"><stop stop-color="${c.accent}"/><stop offset="1" stop-color="${c.accent}" stop-opacity="0"/></radialGradient>`;
  if (o.pattern === 'dots') defs += `<pattern id="p" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="1.1" fill="${c.accent}"/></pattern>`;
  if (o.pattern === 'grid') defs += `<pattern id="p" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="${c.accent}"/></pattern>`;
  if (o.pattern === 'lines') defs += `<pattern id="p" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V10" stroke="${c.accent}" stroke-width="2"/></pattern>`;
  if (o.pattern === 'waves') defs += `<pattern id="p" width="48" height="16" patternUnits="userSpaceOnUse"><path d="M0 8Q12 0 24 8T48 8" fill="none" stroke="${c.accent}" stroke-width="1.2"/></pattern>`;
  if (o.pattern === 'plus') defs += `<pattern id="p" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M14 10V18M10 14H18" stroke="${c.accent}" stroke-width="1.2"/></pattern>`;
  if (o.pattern === 'stars') defs += `<pattern id="p" width="160" height="120" patternUnits="userSpaceOnUse">${STARS.map(([x, y, size, a]) => `<circle cx="${x}" cy="${y}" r="${size}" fill="${c.accent}" opacity="${a}"/>`).join('')}</pattern>`;
  if (o.pattern === 'aurora') {
    const light = (id, x, y, color) => `<radialGradient id="${id}" cx="${x}" cy="${y}" r=".8"><stop stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
    defs += light('p', 0, 0, c.accent) + light('q', 1, 1, c.metric);
    back += `<rect width="${W}" height="${H}" fill="url(#q)" opacity="${o.patternOpacity}"/>`;
  }
  if (o.pattern !== 'none') back += `<rect width="${W}" height="${H}" fill="url(#p)" opacity="${o.patternOpacity}"/>`;
  if (o.bar === 'left') back += `<rect width="${o.barSize}" height="${H}" fill="${c.accent}"/>`;
  if (o.bar === 'top') back += `<rect width="${W}" height="${o.barSize}" fill="${c.accent}"/>`;
  if (o.bar === 'bottom') back += `<rect y="${H - o.barSize}" width="${W}" height="${o.barSize}" fill="${c.accent}"/>`;

  if (barH) {
    back += `<path d="M0 ${barH}H${W}" stroke="${c.border}"/>`;
    back += [c.accent, c.metric === c.accent ? c.desc : c.metric, c.border].map((color, i) => `<circle cx="${Math.max(16, o.radius) + i * 16}" cy="${barH / 2}" r="4.5" fill="${color}"/>`).join('');
  }

  let edge = c.border, dash = '';
  if (o.borderStyle === 'accent') edge = c.accent;
  if (o.borderStyle === 'dashed') dash = ' stroke-dasharray="7 5"';
  if (o.borderStyle === 'gradient') {
    defs += `<linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${c.accent}"/><stop offset="1" stop-color="${c.metric === c.accent ? c.border : c.metric}"/></linearGradient>`;
    edge = 'url(#b)';
  }

  const fx = cardMotion(o, { W, H, c, barH, title: areas.find((a) => a.field === 'title') }), space = spaceScene(o, { W, H, theme, c, inside, barH, own: laid.own }), css = o.still ? '' : moving.css + (fx.css ?? '') + (space.css ?? '');
  const name = escapeXml(altText(o));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${name}"><title>${name}</title><metadata id="readme-card-studio">${settingsText(o)}</metadata><defs>${defs}${fx.defs ?? ''}${space.defs ?? ''}</defs>`
    + (css ? `<style>@media (prefers-reduced-motion:no-preference){${css}}</style>` : '') + (fx.whole ? `<g class="${fx.whole}">` : '')
    + `<g clip-path="url(#c)">${back}${space.back ?? ''}${fx.back ?? ''}</g>` + (b ? `<rect ${shapeAttrs} fill="none" stroke="${edge}" stroke-width="${b}"${dash}/>` : '') + (fx.edge ?? '') + content + (fx.front ? `<g clip-path="url(#c)">${fx.front}</g>` : '') + (fx.whole ? '</g>' : '') + '</svg>';
  return { svg, width: W, height: H, missing: [...missing], areas };
}

// x, y, radius, opacity inside one 160 x 120 tile
const STARS = [[12, 18, 1.1, .9], [44, 70, .7, .5], [63, 25, .8, .7], [88, 96, 1.3, 1], [101, 44, .6, .5], [124, 12, .9, .6], [139, 78, .7, .8], [24, 104, .8, .6], [152, 50, 1.1, .5], [75, 58, .5, .4]];

function layoutProject({ o, c, W, inner, center, titleFont, body, strong, noteMissing, draw, block, mark, moving }) {
  const stackHeight = (blocks) => blocks.reduce((h, b) => h + b.height, 0) + Math.max(0, blocks.length - 1) * o.gap;

  // button
  let cta = null;
  const label = o.cta.trim();
  if (label) {
    noteMissing(strong, label);
    const maxLabel = inner - o.ctaSize * 2;
    let size = o.ctaSize;
    const full = measure(strong, label, size);
    if (full > maxLabel) size *= maxLabel / full;
    const w = measure(strong, label, size) + o.ctaSize * 2, h = o.ctaSize * 2.2;
    const solid = o.ctaStyle === 'solid';
    const ink = !solid ? c.accent : readableOn(c.accent);
    cta = { w, h, paint: (x, y) => mark('cta', x, y, w, h) && `<rect${moving.at(x + w / 2, y + h / 2)} x="${r2(x + .5)}" y="${r2(y + .5)}" width="${r2(w - 1)}" height="${r2(h - 1)}" rx="${r2(Math.min(o.ctaRadius, h / 2))}" `
      + (solid ? `fill="${c.accent}"/>` : `fill="none" stroke="${c.accent}" stroke-opacity=".5"/>`) + draw(strong, label, size, x + w / 2, y + h / 2 + size * .36, ink, 0, 'middle') };
  }
  const ctaTop = cta && !center && o.ctaPos === 'top', ctaBottom = cta && !ctaTop;

  // image: beside the text on the left layout, above it on the centered one
  const img = o.image ? Math.min(o.imageSize, inner * (center ? 1 : .6)) : 0;
  const textX = o.pad + (img && !center ? img + o.pad : 0), textW = W - o.pad - textX;

  const kicker = o.kickerUpper ? o.kicker.toLocaleUpperCase() : o.kicker;
  // the button shares a row with the first text; when little room is left it gets its own row
  const beside = ctaTop ? textW - cta.w - 12 : textW, ctaOwnRow = ctaTop && beside < Math.min(90, textW * .4);
  const firstW = ctaOwnRow ? textW : beside;
  const titleW = kicker.trim() ? textW : firstW, descW = kicker.trim() || o.title.trim() ? textW : firstW;
  const top = [
    block(kicker, strong, o.kickerSize, c.kicker, firstW, { spacing: o.kickerSpacing, field: 'kicker' }),
    block(o.title, titleFont, o.titleSize, c.title, titleW, { lh: 1.2, field: 'title' }),
    block(o.desc, body, o.descSize, c.desc, descW - spaceRoom(o), { field: 'desc' }),
  ].filter(Boolean);
  if (ctaTop && !ctaOwnRow && top.length) top[0].height = Math.max(top[0].height, cta.h - 4);

  const bottomW = ctaBottom && !center ? Math.max(inner * .35, inner - cta.w - 12) : inner;
  const bottom = [
    block(o.metric, strong, o.metricSize, c.metric, bottomW, { field: 'metric' }),
    block(o.stack, body, o.stackSize, c.stack, bottomW, { field: 'stack' }),
    ctaBottom && center ? { height: cta.h, paint: (_, y) => cta.paint((W - cta.w) / 2, y) } : null,
  ].filter(Boolean);

  const ctaRow = ctaOwnRow ? cta.h + o.gap : 0;
  const imgRow = img && center ? img + (top.length ? o.gap : 0) : 0;
  const topH = Math.max(ctaRow + imgRow + stackHeight(top), img && !center ? ctaRow + img : 0, ctaTop ? cta.h : 0);
  const bottomH = Math.max(stackHeight(bottom), ctaBottom && !center ? cta.h : 0);
  const H = Math.ceil(Math.max(o.height, 2 * o.pad + topH + bottomH + (topH && bottomH ? o.gap : 0)));

  const paintColumn = (blocks, x, y) => blocks.map((b) => { const s = b.paint(x, y); y += b.height + o.gap; return s; }).join('');
  let content = '';
  if (ctaTop) content += cta.paint(W - o.pad - cta.w, o.pad - (ctaOwnRow ? 0 : Math.min(4, o.pad)));
  if (img) {
    const x = center ? (W - img) / 2 : o.pad, y = o.pad + ctaRow;
    mark('image', x, y, img, img);
    content += `<clipPath id="i"><rect x="${r2(x)}" y="${r2(y)}" width="${r2(img)}" height="${r2(img)}" rx="${r2(Math.min(o.imageRadius, img / 2))}"/></clipPath>`
      + `<image href="${escapeXml(o.image)}" x="${r2(x)}" y="${r2(y)}" width="${r2(img)}" height="${r2(img)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#i)"/>`;
  }
  content += paintColumn(top, textX, o.pad + ctaRow + imgRow);
  content += paintColumn(bottom, o.pad, H - o.pad - stackHeight(bottom));
  if (ctaBottom && !center) content += cta.paint(W - o.pad - cta.w, H - o.pad - cta.h);
  return { H, content };
}

/** Section title with its short accent line; returns where the rows start. */
function sectionTitle({ o, c, inner, titleFont, block }) {
  const title = block(o.title, titleFont, o.titleSize, c.title, inner, { lh: 1.2, field: 'title' });
  if (!title) return { svg: '', y: o.pad };
  let svg = title.paint(o.pad, o.pad), y = o.pad + title.height;
  if (o.underline) {
    if (o.cardMotion !== 'doodle') svg += `<rect x="${o.pad}" y="${r2(y + 6)}" width="36" height="2" rx="1" fill="${c.accent}"/>`;
    y += 8;
  }
  return { svg, y: y + o.itemGap };
}

function layoutTimeline(ctx) {
  const { o, c, inside, W, inner, titleFont, body, strong, noteMissing, draw, block, mark } = ctx;
  const items = o.items.filter(({ figure, ...it }) => Object.values(it).some((v) => v.trim()));
  let { svg: content, y } = sectionTitle(ctx);
  if (o.flow !== 'down' && items.length && inner / items.length >= 150) return layoutRoute(ctx, items, content, y);
  const r = o.itemSize * .26, column = Math.min(o.itemSize * 1.7, inner * .2), markX = o.pad + r * 2;
  // boxed entries need room between the box and its text
  const boxPad = o.itemBox ? 14 : 0, textX = o.pad + column + boxPad, textW = inner - column - 2 * boxPad, right = W - o.pad - boxPad;
  const marks = [];
  let boxes = '';
  for (const [i, it] of items.entries()) {
    const field = (k) => `items.${o.items.indexOf(it)}.${k}`; // empty entries are skipped, so i is not its place
    const date = it.date.trim(), dateW = measure(body, date, o.stackSize);
    const beside = date && o.dateSide === 'right' && dateW <= textW * .4;
    // whatever comes first shares its row with the date
    const firstW = beside ? textW - dateW - 16 : textW, first = it.role.trim() ? 'role' : it.org.trim() ? 'org' : 'desc';
    const blocks = [
      block(it.role, titleFont, o.itemSize, c.title, firstW, { lh: 1.25, field: field('role') }),
      block(it.org, strong, o.metricSize, c.metric, first === 'org' ? firstW : textW, { field: field('org') }),
      beside ? null : block(date, body, o.stackSize, c.stack, textW, { field: field('date') }),
      block(it.desc, body, o.descSize, c.desc, first === 'desc' ? firstW : textW, { field: field('desc') }),
    ].filter(Boolean);
    const firstLine = first === 'role' ? o.itemSize * 1.25 : (first === 'org' ? o.metricSize : o.descSize) * o.lineHeight;
    const boxY = y;
    y += boxPad;
    const middle = y + firstLine / 2;
    marks.push(middle);
    if (beside) {
      noteMissing(body, date);
      mark(field('date'), right - dateW, middle - o.stackSize * .7, dateW, o.stackSize * 1.4);
      content += draw(body, date, o.stackSize, right, middle + o.stackSize * .36, c.stack, 0, 'end');
    }
    for (const [j, b] of blocks.entries()) { content += b.paint(textX, y); y += b.height + (j < blocks.length - 1 ? o.gap : 0); }
    if (!blocks.length) y += firstLine;
    y += boxPad;
    if (boxPad) boxes += `<rect x="${r2(textX - boxPad)}" y="${r2(boxY)}" width="${r2(textW + 2 * boxPad)}" height="${r2(y - boxY)}" rx="${Math.min(o.radius, 10)}" fill="${c.accent}" fill-opacity=".05" stroke="${c.border}"/>`;
    if (i < items.length - 1) y += o.itemGap;
  }
  if (!items.length && o.title.trim()) y -= o.itemGap;
  let rail = '';
  if (marks.length > 1) rail += `<path d="M${r2(markX)} ${r2(marks[0])}V${r2(marks.at(-1))}" stroke="${c.border}" stroke-width="2"/>`;
  for (const [i, m] of marks.entries()) {
    const at = `cx="${r2(markX)}" cy="${r2(m)}"`;
    if (o.marker === 'dot') rail += `<circle ${at} r="${r2(r * 2)}" fill="${c.accent}" fill-opacity=".16"/><circle ${at} r="${r2(r)}" fill="${c.accent}"/>`;
    // the ring hides the line behind it, so it is filled with what is under it
    if (o.marker === 'ring') rail += `<circle ${at} r="${r2(r * 1.2)}" fill="${inside}" stroke="${c.accent}" stroke-width="2"/>`;
    if (o.marker === 'diamond') rail += `<path d="M${r2(markX)} ${r2(m - r * 1.5)}l${r2(r * 1.5)} ${r2(r * 1.5)}l${r2(-r * 1.5)} ${r2(r * 1.5)}l${r2(-r * 1.5)} ${r2(-r * 1.5)}z" fill="${c.accent}"/>`;
    if (o.marker === 'number') {
      rail += `<circle ${at} r="${r2(r * 2)}" fill="${inside}" stroke="${c.accent}" stroke-width="1.5"/>` + draw(strong, String(i + 1), r * (i < 9 ? 2.2 : 1.8), markX, m + r * .78, c.title, 0, 'middle');
    }
    if (o.marker === 'square') rail += `<rect x="${r2(markX - r)}" y="${r2(m - r)}" width="${r2(r * 2)}" height="${r2(r * 2)}" rx="1.5" fill="${c.accent}"/>`;
  }
  return { H: Math.ceil(Math.max(o.height, y + o.pad)), content: boxes + rail + content };
}

/** The entries side by side, the oldest first, each under its planet or its constellation, which space.js draws. */
function layoutRoute({ o, c, inner, titleFont, body, strong, block }, items, content, y) {
  const n = items.length, space = 28, w = (inner - space * (n - 1)) / n, chart = o.flow === 'stars', big = chart ? Math.min(62, w * .26) : Math.min(30, w * .14), rise = n > 1 ? big * (chart ? .3 : 1.9) : 0;
  const top = y + big * (chart ? .8 : 1.35), stops = [];
  let bottom = y;
  for (const [i, it] of items.toReversed().entries()) {
    const field = (k) => `items.${o.items.indexOf(it)}.${k}`, part = n > 1 ? i / (n - 1) : 1, x = o.pad + i * (w + space), r = chart ? big : big * (.5 + .5 * part);
    stops.push({ figure: it.figure.trim(), x: x + big, y: top + rise * (1 - part) ** 1.6, r });
    let at = top + rise + big * (chart ? .85 : .5) + 16;
    for (const b of [
      block(it.date, body, o.stackSize, c.stack, w, { field: field('date') }),
      block(it.role, titleFont, o.itemSize, c.title, w, { lh: 1.25, field: field('role') }),
      block(it.org, strong, o.metricSize, c.metric, w, { field: field('org') }),
      block(it.desc, body, o.descSize, c.desc, w, { field: field('desc') }),
    ].filter(Boolean)) { content += b.paint(x, at); at += b.height + o.gap; }
    bottom = Math.max(bottom, at - o.gap);
  }
  return { H: Math.ceil(Math.max(o.height, bottom + o.pad)), content, own: { name: chart ? 'chart' : 'route', at: stops } };
}

export const splitTechs = (s) => s.split(/[,·;\n]/).map((t) => t.trim()).filter(Boolean);

/** Breaks between techs, never in the middle of one. */
function techLines(font, techs, size, max) {
  const lines = [];
  for (const t of techs) {
    const joined = lines.length ? `${lines.at(-1)} · ${t}` : t;
    if (lines.length && measure(font, joined, size) <= max) lines[lines.length - 1] = joined;
    else lines.push(...wrap(font, t, size, max));
  }
  return lines;
}

/** Each category beside something from space, in two columns when they fit. The pictures are drawn by space.js. */
function layoutWorlds({ o, c, inner, titleFont, body, noteMissing, draw, mark, block }, groups, content, y) {
  const cols = inner >= 560 ? 2 : 1, space = 24, w = (inner - space * (cols - 1)) / cols, icon = Math.min(92, w * .3), textX = icon + 16, textW = w - textX, size = o.descSize, lh = size * o.lineHeight, at = [];
  for (let i = 0; i < groups.length; i += cols) {
    const cells = groups.slice(i, i + cols).map((g) => {
      const name = block(o.groups[g.n].name, titleFont, o.itemSize, c.title, textW, { lh: 1.25, field: `groups.${g.n}.name` }), lines = techLines(body, g.techs, size, textW);
      return { g, name, lines, h: (name?.height ?? 0) + (name && lines.length ? o.gap : 0) + lines.length * lh };
    });
    const rowH = Math.max(icon * .86, ...cells.map((cell) => cell.h));
    for (const [j, { g, name, lines, h }] of cells.entries()) {
      const x = o.pad + j * (w + space);
      let top = y + (rowH - h) / 2;
      at.push({ x: x + icon / 2, y: y + rowH / 2, size: icon });
      if (name) { content += name.paint(x + textX, top); top += name.height + o.gap; }
      for (const t of g.techs) noteMissing(body, t);
      if (lines.length) mark(`groups.${g.n}.techs`, x + textX, top, textW, lines.length * lh);
      for (const [k, l] of lines.entries()) content += draw(body, l, size, x + textX, top + lh * (k + .5) + size * .36, c.desc);
    }
    y += rowH + (i + cols < groups.length ? o.itemGap : 0);
  }
  if (!groups.length && o.title.trim()) y -= o.itemGap;
  return { H: Math.ceil(Math.max(o.height, y + o.pad)), content, own: at.length ? { name: 'worlds', at } : undefined };
}

/** Each category is a constellation and each tech one of its stars. space.js draws the sky around the names. */
function layoutStars({ o, c, inner, body, strong, noteMissing, draw, mark }, groups, content, y) {
  const size = o.descSize, air = size * 1.1, cols = inner >= 620 ? 2 : 1, space = 44, w = (inner - space * (cols - 1)) / cols, label = size * 1.7, band = size * 4.8, clear = [], figures = [];
  const shake = (i, k) => ((Math.sin(i * 91.7 + k * 47.3) * 9173.13) % 1 + 1) % 1 - .5;
  const write = (font, str, s, x, middle, color, spacing) => { const tw = measure(font, str, s, spacing); content += draw(font, str, s, x, middle + s * .36, color, spacing); clear.push({ x, y: middle - s * .7, w: tw, h: s * 1.4 }); };
  // names go above the high stars and below the low ones; a figure ends when either row of names is full
  const split = (techs) => techs.reduce((parts, t) => {
    const s = { t, size: size * Math.min(1, w / measure(body, t, size)) }, last = parts.at(-1), used = (side) => last.filter((_, i) => i % 2 === side).reduce((sum, p) => sum + p.w + air, 0);
    s.w = measure(body, t, s.size);
    if (last.length && used(last.length % 2) + s.w > w) parts.push([s]); else last.push(s);
    return parts;
  }, [[]]);
  for (let i = 0; i < groups.length; i += cols) {
    let rowH = 0;
    for (const [j, g] of groups.slice(i, i + cols).entries()) {
      const x = o.pad + j * (w + space);
      let top = y;
      if (g.name) {
        noteMissing(strong, g.name);
        const s = o.kickerSize * Math.min(1, w / measure(strong, g.name, o.kickerSize, o.kickerSpacing));
        mark(`groups.${g.n}.name`, x, top, measure(strong, g.name, s, o.kickerSpacing), s * 1.6);
        write(strong, g.name, s, x, top + s * .8, c.kicker, o.kickerSpacing);
        top += s * 1.6 + o.gap;
      }
      const techTop = top;
      if (g.techs.length) for (const part of split(g.techs)) {
        const step = w / part.length, figure = [], small = [], seed = i + j + 1, main = Math.floor((shake(seed, 3) + .5) * part.length);
        for (const [k, p] of part.entries()) { noteMissing(body, p.t); p.x = step * (k + .5 + shake(seed, k) * .7); }
        for (const side of [0, 1]) {
          const row = part.filter((_, k) => k % 2 === side);
          row.forEach((p, k) => { p.x = Math.max(p.x, p.w / 2, k ? row[k - 1].x + row[k - 1].w / 2 + air + p.w / 2 : 0); });
          row.toReversed().forEach((p, k, all) => { p.x = Math.min(p.x, w - p.w / 2, k ? all[k - 1].x - all[k - 1].w / 2 - air - p.w / 2 : w); });
        }
        for (const [k, p] of part.entries()) {
          const high = k % 2 === 0, drift = (shake(seed + 4, k + 9) + .5) * band * .42, sy = top + label + (high ? drift : band - drift), off = size * .95 + (k === main ? 7 : 2.5);
          write(body, p.t, p.size, x + p.x - p.w / 2, high ? sy - off : sy + off, c.title);
          figure.push({ x: x + p.x, y: sy, r: k === main ? 2.6 : 1.2 + (shake(seed + 7, k) + .5) * .9 });
          // a few small stars without a name, on the free side of a named one
          if (shake(seed + 2, k) > -.12) small.push({ x: x + Math.min(w, Math.max(0, p.x + shake(seed + 5, k) * step * .7)), y: high ? Math.min(top + label + band, sy + band * (.5 + shake(seed, k + 20) * .4)) : Math.max(top + label, sy - band * (.5 + shake(seed, k + 20) * .4)), r: .8 });
        }
        figures.push([...figure, ...small]);
        top += 2 * label + band;
      }
      if (g.techs.length) mark(`groups.${g.n}.techs`, x, techTop, w, top - techTop);
      rowH = Math.max(rowH, top - y);
    }
    y += rowH + (i + cols < groups.length ? o.itemGap : 0);
  }
  if (!groups.length && o.title.trim()) y -= o.itemGap;
  return { H: Math.ceil(Math.max(o.height, y + o.pad)), content, own: figures.length ? { name: 'stars', at: { groups: figures, clear } } : undefined };
}

function layoutStack(ctx) {
  const { o, c, inner, body, strong, noteMissing, draw, mark, moving } = ctx;
  const groups = o.groups.map((g, n) => ({ n, name: (o.kickerUpper ? g.name.toLocaleUpperCase() : g.name).trim(), techs: splitTechs(g.techs) })).filter((g) => g.name || g.techs.length);
  let { svg: content, y } = sectionTitle(ctx);
  if (o.stackStyle === 'worlds') return layoutWorlds(ctx, groups, content, y);
  if (o.stackStyle === 'stars') return layoutStars(ctx, groups, content, y);
  const size = o.descSize, widest = Math.max(0, ...groups.map((g) => measure(strong, g.name, o.kickerSize, o.kickerSpacing)));
  // names go on the left only while they leave room for the techs
  const side = o.labelSide === 'left' && widest > 0 && widest <= inner * .35;
  const techX = o.pad + (side ? widest + 24 : 0), techW = inner - (techX - o.pad);
  const chips = o.stackStyle !== 'text', rowH = chips ? size * 2.1 : size * o.lineHeight, chipGap = size * .5, onAccent = readableOn(c.accent);

  for (const [i, g] of groups.entries()) {
    noteMissing(strong, g.name);
    const nameW = Math.min(inner, measure(strong, g.name, o.kickerSize, o.kickerSpacing));
    if (g.name) mark(`groups.${g.n}.name`, o.pad, side ? y + rowH / 2 - o.kickerSize * .8 : y, nameW, o.kickerSize * 1.6);
    if (side) content += draw(strong, g.name, o.kickerSize, o.pad, y + rowH / 2 + o.kickerSize * .36, c.kicker, o.kickerSpacing);
    else if (g.name) {
      for (const line of wrap(strong, g.name, o.kickerSize, inner, o.kickerSpacing)) {
        content += draw(strong, line, o.kickerSize, o.pad, y + o.kickerSize * 1.05, c.kicker, o.kickerSpacing);
        y += o.kickerSize * 1.4;
      }
      if (g.techs.length) y += o.gap;
    }
    for (const t of g.techs) noteMissing(body, t);
    const techY = y;
    if (chips) {
      let x = techX;
      for (const t of g.techs) {
        let s = size, w = measure(body, t, s) + size * 1.5;
        if (w > techW) { s *= (techW - size * 1.5) / (w - size * 1.5); w = techW; }
        if (x > techX && x + w > techX + techW) { x = techX; y += rowH + chipGap; }
        const box = `${moving.at(x, y + rowH / 2).trimStart()} x="${r2(x + .5)}" y="${r2(y + .5)}" width="${r2(w - 1)}" height="${r2(rowH - 1)}" rx="${r2(Math.min(o.chipRadius, rowH / 2))}"`;
        content += o.stackStyle === 'tint' ? `<rect ${box} fill="${c.accent}" fill-opacity=".14"/>` : o.stackStyle === 'solid' ? `<rect ${box} fill="${c.accent}"/>` : `<rect ${box} fill="none" stroke="${c.border}"/>`;
        content += draw(body, t, s, x + w / 2, y + rowH / 2 + s * .36, o.stackStyle === 'solid' ? onAccent : c.title, 0, 'middle');
        x += w + chipGap;
      }
      if (g.techs.length || side) y += rowH;
    } else {
      const lines = techLines(body, g.techs, size, techW);
      for (const [j, l] of lines.entries()) content += draw(body, l, size, techX, y + rowH * (j + .5) + size * .36, c.title);
      y += rowH * Math.max(lines.length, side ? 1 : 0);
    }
    if (g.techs.length) mark(`groups.${g.n}.techs`, techX, techY, techW, y - techY);
    if (i < groups.length - 1) y += o.itemGap;
  }
  if (!groups.length && o.title.trim()) y -= o.itemGap;
  return { H: Math.ceil(Math.max(o.height, y + o.pad)), content };
}

export function altText(o) {
  const join = (parts, sep) => parts.map((s) => s.trim()).filter(Boolean).join(sep);
  const auto = {
    project: () => join([o.title, o.desc], ': '),
    timeline: () => join([o.title, join(o.items.map((it) => join([it.role, it.org, it.date], ', ')), '; ')], ': '),
    stack: () => join([o.title, join(o.groups.map((g) => join([g.name, splitTechs(g.techs).join(', ')], ': ')), '; ')], '. '),
  }[o.type]();
  return (o.alt.trim() || auto).replace(/\s+/g, ' ') || 'Card';
}
export const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'card';

/** Path in the repository, without the extension. */
export function cardPath(o) {
  const folder = o.folder.split('/').map((p) => p.replace(/[^\w.-]/g, '-')).filter((p) => p && p !== '.' && p !== '..').join('/');
  return (folder ? `${folder}/` : '') + slug(o.file);
}
export const isLink = (url) => /^(https?:\/\/|mailto:)\S+$/i.test(url.trim());

export function readmeCode(o, size = o.readmeWidth === 'auto' ? '' : ` width="${o.readmeWidth}"`) {
  const base = cardPath(o);
  // one line: Markdown starts a new block at a line that opens with <source>, which would tear the link and the picture apart
  const picture = `<picture><source media="(prefers-color-scheme: light)" srcset="${base}-light.svg"><img src="${base}.svg"${size} alt="${escapeXml(altText(o))}"></picture>`;
  return isLink(o.url) ? `<a href="${escapeXml(o.url.trim())}">${picture}</a>` : picture;
}
