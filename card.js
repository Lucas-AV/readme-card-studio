// Card engine: options in, self-contained SVG out. No DOM, so it also runs in Node.

export const FAMILIES = { Fraunces: 'Fraunces', Inter: 'Inter', SpaceGrotesk: 'Space Grotesk', JetBrainsMono: 'JetBrains Mono', Sora: 'Sora' };
export const THEMES = ['dark', 'light'];
const ROLES = ['bg', 'bg2', 'border', 'kicker', 'title', 'desc', 'metric', 'stack', 'accent'];

const text = (max, d = '') => ({ kind: 'text', max, d });
const num = (min, max, d, step = 1) => ({ kind: 'num', min, max, step, d });
const pick = (options, d) => ({ kind: 'enum', options, d });
const bool = (d) => ({ kind: 'bool', d });
const font = (d) => pick([...Object.keys(FAMILIES), 'custom'], d);
const weight = (d) => pick(['400', '500', '700'], d);

// Single source of truth: defaults, limits and what a shared link may contain.
export const FIELDS = {
  kicker: text(80), title: text(120), desc: text(600), metric: text(120), stack: text(200), cta: text(40),
  url: text(500), alt: text(300), file: text(60, 'card'), folder: text(120, 'assets'), readmeWidth: pick(['auto', '100%', '49%', '32%'], 'auto'),
  width: num(200, 1200, 420), height: num(60, 800, 200), pad: num(4, 64, 16), gap: num(0, 40, 10), radius: num(0, 60, 12), borderWidth: num(0, 8, 1),
  align: pick(['left', 'center'], 'left'), ctaPos: pick(['top', 'bottom'], 'top'), ctaStyle: pick(['outline', 'solid'], 'outline'), ctaRadius: num(0, 20, 12),
  titleFont: font('Fraunces'), titleWeight: weight('400'), bodyFont: font('Inter'), bodyWeight: weight('400'),
  kickerSize: num(6, 30, 9.5, .5), titleSize: num(10, 80, 24, .5), descSize: num(8, 40, 12, .5), metricSize: num(8, 40, 12, .5), stackSize: num(6, 30, 10.5, .5), ctaSize: num(8, 24, 11, .5),
  lineHeight: num(1, 2.2, 1.5, .05), kickerSpacing: num(0, .4, .16, .01), kickerUpper: bool(true),
  fill: pick(['solid', 'gradient', 'none'], 'solid'), angle: num(0, 360, 135, 5),
  pattern: pick(['none', 'glow', 'dots', 'grid'], 'none'), patternOpacity: num(.02, 1, .2, .02),
  bar: pick(['none', 'left', 'top', 'bottom'], 'none'), barSize: num(1, 24, 4),
  imageSize: num(16, 240, 48), imageRadius: num(0, 120, 10),
};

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
};

export const defaults = () => ({ ...Object.fromEntries(Object.entries(FIELDS).map(([k, f]) => [k, f.d])), image: '', colors: structuredClone(PALETTES.ember) });

const HEX = /^#[0-9a-f]{6}$/i;
const IMAGE = /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

/** Shared links and saved state are untrusted: keep known keys, right types, inside limits. */
export function sanitize(input) {
  const out = defaults();
  if (!input || typeof input !== 'object') return out;
  for (const [key, f] of Object.entries(FIELDS)) {
    const v = input[key];
    if (f.kind === 'text' && typeof v === 'string') out[key] = v.slice(0, f.max);
    if (f.kind === 'num' && typeof v === 'number' && Number.isFinite(v)) out[key] = Math.min(f.max, Math.max(f.min, v));
    if (f.kind === 'enum' && f.options.includes(v)) out[key] = v;
    if (f.kind === 'bool' && typeof v === 'boolean') out[key] = v;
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

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4));
  return .2126 * r + .7152 * g + .0722 * b;
}
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + .05) / (lo + .05);
}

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
 * @returns {{svg: string, width: number, height: number, missing: string[]}}
 */
export function renderCard(o, theme, getFont) {
  const c = o.colors[theme], W = o.width, inner = Math.max(20, W - 2 * o.pad), center = o.align === 'center';
  const titleFont = getFont(o.titleFont, o.titleWeight), body = getFont(o.bodyFont, o.bodyWeight), strong = getFont(o.bodyFont, o.bodyWeight === '700' ? '700' : '500');
  const inter = getFont('Inter', '400');
  for (const f of [titleFont, body, strong]) if (f !== inter) f.fallback = inter;
  const missing = new Set();
  const noteMissing = (f, s) => { for (const ch of s) if (!/\s/.test(ch) && !fontFor(f, ch).charToGlyphIndex(ch)) missing.add(ch); };

  const draw = (f, str, size, x, baseline, color, spacing = 0, anchor = 'start') => {
    const s = shape(f, str, size, spacing);
    const x0 = anchor === 'middle' ? x - s.width / 2 : x;
    const d = s.glyphs.map(([g, gx]) => g.getPath(x0 + gx, baseline, size).toPathData(2)).join('');
    return d ? `<path fill="${color}" d="${d}"/>` : '';
  };

  const block = (str, f, size, color, max, { spacing = 0, lh = o.lineHeight } = {}) => {
    const value = str.trim();
    if (!value) return null;
    noteMissing(f, value);
    const lines = wrap(f, value, size, max, spacing);
    return { height: lines.length * size * lh, paint: (x, y) => lines.map((l, i) => draw(f, l, size, center ? W / 2 : x, y + size * lh * (i + .5) + size * .36, color, spacing, center ? 'middle' : 'start')).join('') };
  };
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
    const ink = !solid ? c.accent : contrast(c.accent, '#000000') > contrast(c.accent, '#ffffff') ? '#000000' : '#ffffff';
    cta = { w, h, paint: (x, y) => `<rect x="${r2(x + .5)}" y="${r2(y + .5)}" width="${r2(w - 1)}" height="${r2(h - 1)}" rx="${r2(Math.min(o.ctaRadius, h / 2))}" `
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
    block(kicker, strong, o.kickerSize, c.kicker, firstW, { spacing: o.kickerSpacing }),
    block(o.title, titleFont, o.titleSize, c.title, titleW, { lh: 1.2 }),
    block(o.desc, body, o.descSize, c.desc, descW),
  ].filter(Boolean);
  if (ctaTop && !ctaOwnRow && top.length) top[0].height = Math.max(top[0].height, cta.h - 4);

  const bottomW = ctaBottom && !center ? Math.max(inner * .35, inner - cta.w - 12) : inner;
  const bottom = [
    block(o.metric, strong, o.metricSize, c.metric, bottomW),
    block(o.stack, body, o.stackSize, c.stack, bottomW),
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
    content += `<clipPath id="i"><rect x="${r2(x)}" y="${r2(y)}" width="${r2(img)}" height="${r2(img)}" rx="${r2(Math.min(o.imageRadius, img / 2))}"/></clipPath>`
      + `<image href="${escapeXml(o.image)}" x="${r2(x)}" y="${r2(y)}" width="${r2(img)}" height="${r2(img)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#i)"/>`;
  }
  content += paintColumn(top, textX, o.pad + ctaRow + imgRow);
  content += paintColumn(bottom, o.pad, H - o.pad - stackHeight(bottom));
  if (ctaBottom && !center) content += cta.paint(W - o.pad - cta.w, H - o.pad - cta.h);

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
  if (o.pattern !== 'none') back += `<rect width="${W}" height="${H}" fill="url(#p)" opacity="${o.patternOpacity}"/>`;
  if (o.bar === 'left') back += `<rect width="${o.barSize}" height="${H}" fill="${c.accent}"/>`;
  if (o.bar === 'top') back += `<rect width="${W}" height="${o.barSize}" fill="${c.accent}"/>`;
  if (o.bar === 'bottom') back += `<rect y="${H - o.barSize}" width="${W}" height="${o.barSize}" fill="${c.accent}"/>`;

  const name = escapeXml(altText(o));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${name}"><title>${name}</title><defs>${defs}</defs>`
    + `<g clip-path="url(#c)">${back}</g>` + (b ? `<rect ${shapeAttrs} fill="none" stroke="${c.border}" stroke-width="${b}"/>` : '') + `${content}</svg>`;
  return { svg, width: W, height: H, missing: [...missing] };
}

export const altText = (o) => o.alt.trim() || [o.title, o.desc].map((s) => s.trim()).filter(Boolean).join(': ').replace(/\s+/g, ' ') || 'Card';
export const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'card';

export function readmeCode(o) {
  const folder = o.folder.split('/').map((p) => p.replace(/[^\w.-]/g, '-')).filter((p) => p && p !== '.' && p !== '..').join('/');
  const base = (folder ? `${folder}/` : '') + slug(o.file);
  const width = o.readmeWidth === 'auto' ? '' : ` width="${o.readmeWidth}"`;
  const picture = `<picture>\n<source media="(prefers-color-scheme: light)" srcset="${base}-light.svg">\n<img src="${base}.svg"${width} alt="${escapeXml(altText(o))}"></picture>`;
  const url = o.url.trim();
  return /^(https?:\/\/|mailto:)\S+$/i.test(url) ? `<a href="${escapeXml(url)}">${picture}</a>` : picture;
}
