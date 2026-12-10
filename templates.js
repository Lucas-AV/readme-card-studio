// Starting points. Each one only changes the look: text, link and image stay as they are.
import { LOOK, PALETTES, defaults } from './card.js';

export const TEMPLATES = [
  { id: 'classic', pt: 'Clássico', en: 'Classic', palette: 'ember', style: { readmeWidth: '49%' } },
  { id: 'terminal', pt: 'Terminal', en: 'Terminal', palette: 'forest', style: { titleFont: 'JetBrainsMono', titleWeight: '700', bodyFont: 'JetBrainsMono', titleSize: 21, descSize: 11.5, metricSize: 11.5, stackSize: 10, radius: 6, ctaRadius: 4, pattern: 'grid', patternOpacity: .06, kickerUpper: false, kickerSpacing: 0, kickerSize: 11, readmeWidth: '49%' } },
  { id: 'poster', pt: 'Pôster', en: 'Poster', palette: 'violet', style: { width: 840, height: 280, pad: 32, radius: 20, titleFont: 'Sora', titleWeight: '700', titleSize: 44, descSize: 17, metricSize: 16, stackSize: 13, kickerSize: 12, ctaSize: 14, ctaRadius: 20, ctaStyle: 'solid', gap: 14, fill: 'gradient', pattern: 'glow', patternOpacity: .26, readmeWidth: '100%' } },
  { id: 'centered', pt: 'Centralizado', en: 'Centered', palette: 'ocean', style: { align: 'center', height: 240, pad: 24, radius: 18, titleFont: 'SpaceGrotesk', titleWeight: '700', titleSize: 27, ctaStyle: 'solid', ctaRadius: 20, pattern: 'dots', patternOpacity: .14, readmeWidth: '49%' } },
  { id: 'spine', pt: 'Lombada', en: 'Spine', palette: 'rose', style: { pad: 24, radius: 4, ctaRadius: 4, bar: 'left', barSize: 6, titleSize: 27, readmeWidth: '49%' } },
  { id: 'banner', pt: 'Faixa larga', en: 'Wide banner', palette: 'ember', style: { width: 840, height: 220, pad: 28, titleSize: 34, descSize: 15, metricSize: 14, stackSize: 12.5, kickerSize: 11, ctaSize: 13, ctaRadius: 16, pattern: 'glow', readmeWidth: '100%' } },
  { id: 'compact', pt: 'Compacto', en: 'Compact', palette: 'ocean', style: { width: 280, titleSize: 22, readmeWidth: '32%' } },
  { id: 'bare', pt: 'Sem moldura', en: 'No frame', palette: 'mono', style: { fill: 'none', borderWidth: 0, pad: 8, height: 160, titleSize: 30, readmeWidth: '49%' } },
];

// On a project card a template also sets the size; the other types only take its look.
const KEEP = ['kicker', 'title', 'desc', 'metric', 'stack', 'cta', 'url', 'alt', 'file', 'folder', 'image'];
const only = (o, keys) => Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]]));

export const templatesFor = (type) => TEMPLATES.filter((t) => type === 'project' || t.id !== 'compact');

export const applyTemplate = (state, t) => {
  const colors = structuredClone(PALETTES[t.palette]);
  if (state.type === 'project') return { ...defaults(), ...t.style, colors, ...only(state, KEEP) };
  return { ...state, ...only(defaults(), LOOK), ...only(t.style, LOOK), colors };
};
