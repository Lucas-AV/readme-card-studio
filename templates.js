// Starting points. Each one only changes the look: text, link and image stay as they are.
// motion: how the text and the card of this template move, used only when the card is already animated.
import { LOOK, PALETTES, TYPE_LINKS, defaults } from './card.js';

export const TEMPLATES = [
  { id: 'classic', pt: 'Clássico', en: 'Classic', mood: 'calm', palette: 'ember', motion: ['rise', 'trace'], style: { readmeWidth: '49%' } },
  { id: 'terminal', pt: 'Terminal', en: 'Terminal', mood: 'calm', palette: 'forest', motion: ['type', 'scan'], style: { titleFont: 'JetBrainsMono', titleWeight: '700', bodyFont: 'JetBrainsMono', titleSize: 21, descSize: 11.5, metricSize: 11.5, stackSize: 10, radius: 6, ctaRadius: 4, pattern: 'grid', patternOpacity: .06, kickerUpper: false, kickerSpacing: 0, kickerSize: 11, readmeWidth: '49%' } },
  { id: 'poster', pt: 'Pôster', en: 'Poster', mood: 'vivid', palette: 'violet', motion: ['letters', 'breathe'], style: { width: 840, height: 280, pad: 32, radius: 20, titleFont: 'Sora', titleWeight: '700', titleSize: 44, descSize: 17, metricSize: 16, stackSize: 13, kickerSize: 12, ctaSize: 14, ctaRadius: 20, ctaStyle: 'solid', gap: 14, fill: 'gradient', pattern: 'glow', patternOpacity: .26, readmeWidth: '100%' } },
  { id: 'centered', pt: 'Centralizado', en: 'Centered', mood: 'vivid', palette: 'ocean', motion: ['focus', 'ripple'], style: { align: 'center', height: 240, pad: 24, radius: 18, titleFont: 'SpaceGrotesk', titleWeight: '700', titleSize: 27, ctaStyle: 'solid', ctaRadius: 20, pattern: 'dots', patternOpacity: .14, readmeWidth: '49%' } },
  { id: 'spine', pt: 'Lombada', en: 'Spine', mood: 'vivid', palette: 'rose', motion: ['slide', 'spark'], style: { pad: 24, radius: 4, ctaRadius: 4, bar: 'left', barSize: 6, titleSize: 27, readmeWidth: '49%' } },
  { id: 'banner', pt: 'Faixa larga', en: 'Wide banner', mood: 'calm', palette: 'ember', motion: ['rise', 'sheen'], style: { width: 840, height: 220, pad: 28, titleSize: 34, descSize: 15, metricSize: 14, stackSize: 12.5, kickerSize: 11, ctaSize: 13, ctaRadius: 16, pattern: 'glow', readmeWidth: '100%' } },
  { id: 'compact', pt: 'Compacto', en: 'Compact', mood: 'calm', palette: 'ocean', motion: ['fade', 'pop'], style: { width: 280, titleSize: 22, readmeWidth: '32%' } },
  { id: 'bare', pt: 'Sem moldura', en: 'No frame', mood: 'calm', palette: 'mono', motion: ['wipe', 'line'], style: { fill: 'none', borderWidth: 0, pad: 8, height: 160, titleSize: 30, readmeWidth: '49%' } },
  { id: 'window', pt: 'Janela', en: 'Window', mood: 'calm', palette: 'teal', motion: ['type', 'load'], style: { windowBar: true, height: 230, radius: 10, titleFont: 'JetBrainsMono', titleWeight: '500', titleSize: 22, readmeWidth: '49%' } },
  { id: 'cosmos', pt: 'Cosmos', en: 'Cosmos', mood: 'playful', palette: 'mono', motion: ['focus', 'twinkle'], style: { fill: 'gradient', angle: 160, pattern: 'stars', patternOpacity: .55, height: 210, pad: 22, titleSize: 30, ctaRadius: 20, readmeWidth: '49%' } },
  { id: 'neon', pt: 'Neon', en: 'Neon', mood: 'playful', palette: 'neon', motion: ['flicker', 'orbit'], style: { borderStyle: 'gradient', borderWidth: 2, pattern: 'aurora', patternOpacity: .18, radius: 18, pad: 22, height: 215, titleFont: 'Outfit', titleWeight: '700', titleSize: 28, ctaRadius: 20, readmeWidth: '49%' } },
  { id: 'blueprint', pt: 'Planta', en: 'Blueprint', mood: 'calm', palette: 'ocean', motion: ['draw', 'guides'], style: { borderStyle: 'dashed', pattern: 'plus', patternOpacity: .16, radius: 2, pad: 20, ctaRadius: 2, titleFont: 'SpaceGrotesk', titleWeight: '500', bodyFont: 'JetBrainsMono', titleSize: 25, descSize: 11.5, metricSize: 11.5, stackSize: 10, readmeWidth: '49%' } },
  { id: 'sunset', pt: 'Pôr do sol', en: 'Sunset', mood: 'vivid', palette: 'sunset', motion: ['rise', 'sun'], style: { fill: 'gradient', pattern: 'aurora', patternOpacity: .24, radius: 20, pad: 24, height: 215, titleFont: 'BricolageGrotesque', titleWeight: '700', titleSize: 29, ctaStyle: 'solid', ctaRadius: 20, readmeWidth: '49%' } },
  { id: 'bold', pt: 'Cartaz', en: 'Placard', mood: 'vivid', palette: 'gold', motion: ['slide', 'curtain'], style: { borderStyle: 'accent', borderWidth: 3, radius: 0, pad: 22, height: 215, ctaRadius: 0, ctaStyle: 'solid', titleFont: 'BricolageGrotesque', titleWeight: '700', titleSize: 34, readmeWidth: '49%' } },
  { id: 'notebook', pt: 'Caderno', en: 'Notebook', mood: 'playful', palette: 'crimson', motion: ['wipe', 'doodle'], style: { titleFont: 'Caveat', titleWeight: '700', titleSize: 36, pattern: 'lines', patternOpacity: .04, radius: 8, pad: 20, height: 210, readmeWidth: '49%' } },
  { id: 'tide', pt: 'Maré', en: 'Tide', mood: 'playful', palette: 'nord', motion: ['wave', 'tide'], style: { pattern: 'waves', patternOpacity: .12, bar: 'bottom', barSize: 5, radius: 14, pad: 20, titleFont: 'Outfit', titleWeight: '500', titleSize: 27, readmeWidth: '49%' } },
];

// On a project card a template also sets the size; the other types only take its look.
const KEEP = ['kicker', 'title', 'desc', 'metric', 'stack', 'cta', 'url', 'alt', 'file', 'folder', 'image'];
const only = (o, keys) => Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]]));

export const templatesFor = (type) => TEMPLATES.filter((t) => type === 'project' || t.id !== 'compact');


/** The template a card looks most like, even after changes by hand. */
export const closestTemplate = (o) => {
  const start = defaults(), score = (t) => Object.keys(start).filter((k) => LOOK.includes(k) && k !== 'colors' && o[k] === (t.style[k] ?? start[k])).length + (o.colors.dark.accent === PALETTES[t.palette].dark.accent ? .5 : 0);
  return templatesFor(o.type).reduce((a, b) => (score(b) > score(a) ? b : a));
};
/** Turns on the movement made for the template. */
export const animate = (o, t = closestTemplate(o)) => ({ ...o, textMotion: t.motion[0], cardMotion: t.motion[1] });

export const applyTemplate = (state, t) => {
  const colors = structuredClone(PALETTES[t.palette]);
  // whoever turned a movement on gets the one of the new template; off stays off
  const motion = { textMotion: state.textMotion === 'none' ? 'none' : t.motion[0], cardMotion: state.cardMotion === 'none' ? 'none' : t.motion[1], motionLoop: state.motionLoop, space: state.space };
  if (state.type === 'project') return { ...defaults(), ...t.style, colors, ...only(state, KEEP), ...motion };
  // a README also takes how the template lays out project cards
  const keys = state.type === 'readme' ? [...LOOK, ...Object.keys(TYPE_LINKS.project)] : LOOK;
  return { ...state, ...only(defaults(), keys), ...only(t.style, keys), colors, ...motion };
};
