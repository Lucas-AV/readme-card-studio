import opentype from './vendor/opentype.module.js';
import { FAMILIES, FIELDS, PALETTES, THEMES, contrast, defaults, readmeCode, renderCard, sanitize, slug } from './card.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* full or blocked: the page still works */ } },
};

let lang = store.get('lang') ?? (navigator.language.startsWith('pt') ? 'pt' : 'en');
const L = (pt, en) => (lang === 'pt' ? pt : en);

const example = () => sanitize({
  kicker: L('Código aberto', 'Open source'), title: L('Nome do projeto', 'Project name'),
  desc: L('Uma frase que diz o que ele faz, para quem e por que vale abrir o link.', 'One sentence on what it does, who it is for and why the link is worth opening.'),
  metric: L('Um número que impressiona', 'One number that stands out'), stack: 'TypeScript · Node.js · PostgreSQL', cta: L('Ver demo ↗', 'Live demo ↗'),
});

// fonts --------------------------------------------------------------------
const fonts = new Map();
let customFont = null;
async function loadFont(family, weight) {
  if (family === 'custom') return;
  const key = `${family}-${weight}`;
  if (!fonts.has(key)) {
    const promise = fetch(`fonts/${key}.ttf`)
      .then((r) => { if (!r.ok) throw new Error(key); return r.arrayBuffer(); })
      .then((b) => opentype.parse(b));
    fonts.set(key, promise);
    promise.then((f) => fonts.set(key, f), () => fonts.delete(key));
  }
  await fonts.get(key);
}
const getFont = (family, weight) => (family === 'custom' ? customFont ?? fonts.get('Inter-400') : fonts.get(`${family}-${weight}`));

// state --------------------------------------------------------------------
function readShared() {
  if (!location.hash.startsWith('#c=')) return null;
  try { return sanitize(JSON.parse(decodeURIComponent(location.hash.slice(3)))); } catch { return null; }
}
function readSaved() {
  try { const s = store.get('card'); return s && sanitize(JSON.parse(s)); } catch { return null; }
}
let state = readShared() ?? readSaved() ?? example();

// controls -----------------------------------------------------------------
const syncs = [];
const set = (key, value) => { state[key] = value; update(); };

function control(key, label, opts = {}) {
  const f = FIELDS[key];
  let input, shown;
  if (f.kind === 'text') {
    input = opts.rows ? el('textarea', { rows: opts.rows }) : el('input', { type: 'text' });
    input.maxLength = f.max;
    input.oninput = () => set(key, input.value);
  } else if (f.kind === 'num') {
    input = el('input', { type: 'range', min: f.min, max: f.max, step: f.step });
    shown = el('output');
    input.oninput = () => set(key, input.valueAsNumber);
  } else if (f.kind === 'bool') {
    input = el('input', { type: 'checkbox' });
    input.onchange = () => set(key, input.checked);
  } else {
    input = el('select', {}, ...f.options.map((v) => el('option', { value: v, textContent: opts.names?.[v] ?? v })));
    input.onchange = () => set(key, input.value);
  }
  syncs.push(() => {
    if (f.kind === 'bool') input.checked = state[key];
    else if (input.value !== String(state[key])) input.value = state[key];
    if (shown) shown.textContent = state[key];
  });
  const caption = el('span', {}, label, ...(shown ? [shown] : []));
  if (f.kind === 'bool') return el('label', { className: 'field check wide' }, input, caption);
  return el('label', { className: f.kind === 'text' || opts.wide ? 'field wide' : 'field' }, caption, input);
}
const section = (title, open, ...children) => el('details', { open }, el('summary', { textContent: title }), el('div', { className: 'fields' }, ...children));
const button = (label, onclick) => el('button', { type: 'button', textContent: label, onclick });
const filePicker = (label, accept, onFile) => {
  const input = el('input', { type: 'file', accept });
  input.onchange = () => { if (input.files[0]) onFile(input.files[0]); input.value = ''; };
  return el('label', { className: 'field wide' }, el('span', {}, label), input);
};

function colorTable() {
  const roles = {
    bg: L('Fundo', 'Background'), bg2: L('Fundo, fim do degradê', 'Background, gradient end'), border: L('Borda', 'Border'),
    kicker: L('Categoria', 'Category'), title: L('Título', 'Title'), desc: L('Descrição', 'Description'),
    metric: L('Destaque', 'Highlight'), stack: L('Tecnologias', 'Tech'), accent: L('Botão, faixa e textura', 'Button, bar and texture'),
  };
  const names = { dark: L('Escuro', 'Dark'), light: L('Claro', 'Light') };
  const rows = Object.entries(roles).map(([role, label]) => el('tr', {}, el('th', { scope: 'row', textContent: label }), ...THEMES.map((t) => {
    const input = el('input', { type: 'color', ariaLabel: `${label}, ${names[t]}` });
    input.oninput = () => { state.colors[t][role] = input.value; update(); };
    syncs.push(() => { input.value = state.colors[t][role]; });
    return el('td', {}, input);
  })));
  return el('table', {}, el('tr', {}, el('th'), ...THEMES.map((t) => el('th', { scope: 'col', textContent: names[t] }))), ...rows);
}

function buildControls() {
  syncs.length = 0;
  const open = [...$('controls').querySelectorAll('details')].map((d) => d.open);
  const fontNames = { ...FAMILIES, custom: L('Sua fonte', 'Your font') };
  const weights = { 400: L('Normal', 'Regular'), 500: L('Média', 'Medium'), 700: L('Negrito', 'Bold') };
  const paletteNames = { ember: L('Brasa', 'Ember'), violet: L('Violeta', 'Violet'), forest: L('Floresta', 'Forest'), ocean: L('Oceano', 'Ocean'), rose: L('Rosa', 'Rose'), mono: 'Mono' };
  const size = (label, v) => button(label, () => { Object.assign(state, v); update(); });
  const swatch = ([key, p]) => {
    const dot = el('i');
    dot.style.background = p.dark.accent;
    return el('button', { type: 'button', className: 'swatch', onclick: () => { state.colors = structuredClone(p); update(); } }, dot, paletteNames[key]);
  };
  const restart = () => {
    if (!confirm(L('Apagar este card e voltar ao exemplo?', 'Discard this card and go back to the example?'))) return;
    history.replaceState(null, '', location.pathname);
    state = example();
    update();
  };

  $('controls').replaceChildren(
    section(L('Conteúdo', 'Content'), true,
      control('kicker', L('Categoria', 'Category')),
      control('title', L('Título', 'Title')),
      control('desc', L('Descrição', 'Description'), { rows: 3 }),
      control('metric', L('Destaque', 'Highlight')),
      control('stack', L('Tecnologias', 'Tech')),
      control('cta', L('Botão (vazio esconde)', 'Button (empty hides it)')),
      control('url', L('Link ao clicar no card', 'Link when the card is clicked')),
      control('alt', L('Texto alternativo (vazio usa título e descrição)', 'Alt text (empty uses title and description)'))),
    section(L('Tamanho e posição', 'Size and position'), true,
      el('div', { className: 'row' },
        size(L('Grande', 'Large'), { width: 420, height: 200, titleSize: 24, readmeWidth: '49%' }),
        size(L('Compacto', 'Compact'), { width: 280, height: 200, titleSize: 22, readmeWidth: '32%' }),
        size(L('Faixa larga', 'Wide banner'), { width: 840, height: 220, titleSize: 34, readmeWidth: '100%' })),
      control('width', L('Largura', 'Width')),
      control('height', L('Altura mínima', 'Minimum height')),
      control('pad', L('Margem interna', 'Padding')),
      control('gap', L('Espaço entre textos', 'Text spacing')),
      control('radius', L('Cantos', 'Corners')),
      control('borderWidth', L('Borda', 'Border')),
      control('align', L('Alinhamento', 'Alignment'), { names: { left: L('Esquerda', 'Left'), center: L('Centro', 'Center') } }),
      control('ctaPos', L('Posição do botão', 'Button position'), { names: { top: L('Em cima', 'Top'), bottom: L('Embaixo', 'Bottom') } }),
      control('ctaStyle', L('Estilo do botão', 'Button style'), { names: { outline: L('Contorno', 'Outline'), solid: L('Preenchido', 'Filled') } }),
      control('ctaRadius', L('Cantos do botão', 'Button corners'))),
    section(L('Cores', 'Colors'), true, el('div', { className: 'row' }, ...Object.entries(PALETTES).map(swatch)), colorTable()),
    section(L('Letras', 'Type'), false,
      control('titleFont', L('Fonte do título', 'Title font'), { names: fontNames }),
      control('titleWeight', L('Peso do título', 'Title weight'), { names: weights }),
      control('bodyFont', L('Fonte do texto', 'Body font'), { names: fontNames }),
      control('bodyWeight', L('Peso do texto', 'Body weight'), { names: weights }),
      filePicker(L('Usar sua fonte (TTF, OTF ou WOFF)', 'Use your own font (TTF, OTF or WOFF)'), '.ttf,.otf,.woff', useFont),
      control('titleSize', L('Título', 'Title')),
      control('descSize', L('Descrição', 'Description')),
      control('kickerSize', L('Categoria', 'Category')),
      control('metricSize', L('Destaque', 'Highlight')),
      control('stackSize', L('Tecnologias', 'Tech')),
      control('ctaSize', L('Botão', 'Button')),
      control('lineHeight', L('Altura da linha', 'Line height')),
      control('kickerSpacing', L('Letras da categoria', 'Category spacing')),
      control('kickerUpper', L('Categoria em maiúsculas', 'Category in capitals'))),
    section(L('Fundo e textura', 'Background and texture'), false,
      control('fill', L('Fundo', 'Background'), { names: { solid: L('Cor única', 'Solid'), gradient: L('Degradê', 'Gradient'), none: L('Transparente', 'Transparent') } }),
      control('angle', L('Ângulo do degradê', 'Gradient angle')),
      control('pattern', L('Textura', 'Texture'), { names: { none: L('Nenhuma', 'None'), glow: L('Brilho', 'Glow'), dots: L('Pontos', 'Dots'), grid: L('Grade', 'Grid') } }),
      control('patternOpacity', L('Força da textura', 'Texture strength')),
      control('bar', L('Faixa de cor', 'Color bar'), { names: { none: L('Nenhuma', 'None'), left: L('Esquerda', 'Left'), top: L('Em cima', 'Top'), bottom: L('Embaixo', 'Bottom') } }),
      control('barSize', L('Espessura da faixa', 'Bar thickness'))),
    section(L('Logo ou imagem', 'Logo or image'), false,
      filePicker(L('Imagem (até 500 KB)', 'Image (up to 500 KB)'), 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml', useImage),
      control('imageSize', L('Tamanho', 'Size')),
      control('imageRadius', L('Cantos', 'Corners')),
      el('div', { className: 'row' }, button(L('Remover imagem', 'Remove image'), () => set('image', '')))),
    section(L('Arquivo e README', 'File and README'), false,
      control('file', L('Nome do arquivo', 'File name')),
      control('folder', L('Pasta no repositório', 'Folder in the repository')),
      control('readmeWidth', L('Largura no README', 'Width in the README'), { wide: true, names: { auto: L('Tamanho original', 'Original size'), '100%': L('Linha inteira', 'Full row'), '49%': L('Dois por linha', 'Two per row'), '32%': L('Três por linha', 'Three per row') } }),
      el('div', { className: 'row' }, button(L('Voltar ao exemplo', 'Go back to the example'), restart))),
  );
  [...$('controls').querySelectorAll('details')].forEach((d, i) => { if (open.length) d.open = open[i]; });

  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  const labels = {
    intro: L('Monte um card para o seu projeto e cole no README do GitHub. Tudo roda no seu navegador.', 'Build a card for your project and paste it into your GitHub README. Everything runs in your browser.'),
    lang: L('English', 'Português'), copy: L('Copiar código do README', 'Copy README code'), svg: L('Baixar os 2 SVGs', 'Download both SVGs'),
    'png-dark': L('PNG escuro', 'Dark PNG'), 'png-light': L('PNG claro', 'Light PNG'), share: L('Copiar link deste card', 'Copy link to this card'),
  };
  for (const [id, value] of Object.entries(labels)) $(id).textContent = value;
  $('code').ariaLabel = L('Código para o README', 'README code');
}

let toastTimer;
function toast(msg) {
  $('toast').textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 6000);
}

async function useFont(file) {
  try {
    const parsed = opentype.parse(await file.arrayBuffer());
    if (!parsed.supported) throw new Error('unsupported');
    customFont = parsed;
    set('titleFont', 'custom');
    toast(L('Fonte aplicada ao título. Para o texto, escolha "Sua fonte" em Letras.', 'Font applied to the title. For the body, choose "Your font" under Type.'));
  } catch { toast(L('Não consegui ler essa fonte. Use um arquivo TTF, OTF ou WOFF.', 'That font could not be read. Use a TTF, OTF or WOFF file.')); }
}
function useImage(file) {
  if (file.size > 500 * 1024) return toast(L('Imagem maior que 500 KB. Reduza e tente de novo.', 'Image is over 500 KB. Make it smaller and try again.'));
  const reader = new FileReader();
  reader.onload = () => {
    if (sanitize({ image: reader.result }).image) set('image', reader.result);
    else toast(L('Formato não aceito. Use PNG, JPG, WebP, GIF ou SVG.', 'Format not accepted. Use PNG, JPG, WebP, GIF or SVG.'));
  };
  reader.readAsDataURL(file);
}

// render -------------------------------------------------------------------
const fileName = (theme, ext) => `${slug(state.file)}${theme === 'light' ? '-light' : ''}.${ext}`;
const dataUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
let cards = null, run = 0;

async function update() {
  const mine = ++run;
  syncs.forEach((s) => s());
  store.set('card', JSON.stringify(state));
  $('code').value = readmeCode(state);
  const where = state.folder.trim() ? L(`na pasta "${state.folder}"`, `in the "${state.folder}" folder`) : L('na raiz', 'at the root');
  $('howto').textContent = L(`Baixe os 2 SVGs, coloque ${where} do repositório e cole o código no README. O GitHub mostra ${fileName('dark', 'svg')} no tema escuro e ${fileName('light', 'svg')} no claro.`,
    `Download both SVGs, put them ${where} of your repository and paste the code into the README. GitHub shows ${fileName('dark', 'svg')} in dark mode and ${fileName('light', 'svg')} in light mode.`);
  try {
    const strong = state.bodyWeight === '700' ? '700' : '500';
    await Promise.all([['Inter', '400'], [state.titleFont, state.titleWeight], [state.bodyFont, state.bodyWeight], [state.bodyFont, strong]].map((a) => loadFont(...a)));
  } catch {
    toast(L('Uma fonte não carregou. Verifique a conexão e mude qualquer opção para tentar de novo.', 'A font did not load. Check your connection and change any option to try again.'));
    return;
  }
  if (mine !== run) return; // a newer change is already rendering
  cards = Object.fromEntries(THEMES.map((t) => [t, renderCard(state, t, getFont)]));
  for (const t of THEMES) {
    const img = $(`preview-${t}`);
    img.src = dataUrl(cards[t].svg); // as <img>: the same isolated way GitHub shows it
    img.alt = L(`Prévia no tema ${t === 'dark' ? 'escuro' : 'claro'}`, `Preview in the ${t} theme`);
  }
  showWarnings();
}

function showWarnings() {
  const out = [], { missing } = cards.dark;
  if (missing.length) out.push(L(`As fontes não têm: ${missing.join(' ')}. Para emoji ou símbolo, use uma imagem.`, `The fonts do not have: ${missing.join(' ')}. For emoji or symbols, use an image.`));
  if ((state.titleFont === 'custom' || state.bodyFont === 'custom') && !customFont) out.push(L('Este card usava uma fonte enviada. Envie de novo em Letras.', 'This card used an uploaded font. Upload it again under Type.'));
  const names = { title: L('título', 'title'), desc: L('descrição', 'description'), kicker: L('categoria', 'category'), metric: L('destaque', 'highlight'), stack: L('tecnologias', 'tech') };
  for (const t of THEMES) {
    const c = state.colors[t];
    const backs = { solid: [c.bg], gradient: [c.bg, c.bg2], none: [t === 'dark' ? '#0d1117' : '#ffffff'] }[state.fill];
    const weak = Object.keys(names).filter((r) => state[r].trim() && backs.some((b) => contrast(c[r], b) < 4.5)).map((r) => names[r]);
    if (weak.length) out.push(L(`Pouco contraste no tema ${t === 'dark' ? 'escuro' : 'claro'}: ${weak.join(', ')}.`, `Low contrast in the ${t} theme: ${weak.join(', ')}.`));
  }
  $('warnings').replaceChildren(...out.map((m) => el('li', { textContent: m })));
}

// export -------------------------------------------------------------------
function download(name, blob) {
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
async function copy(value, done) {
  try { await navigator.clipboard.writeText(value); toast(done); } catch { prompt(L('Copie daqui:', 'Copy from here:'), value); }
}
async function png(theme) {
  if (!cards) return;
  const { svg, width, height } = cards[theme], img = new Image();
  img.src = dataUrl(svg);
  await img.decode();
  const canvas = el('canvas', { width: width * 3, height: height * 3 });
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  canvas.toBlob((b) => download(fileName(theme, 'png'), b));
}

$('copy').onclick = () => copy(readmeCode(state), L('Código copiado.', 'Code copied.'));
$('svg').onclick = () => { if (cards) for (const t of THEMES) download(fileName(t, 'svg'), new Blob([cards[t].svg], { type: 'image/svg+xml' })); };
$('png-dark').onclick = () => png('dark');
$('png-light').onclick = () => png('light');
$('share').onclick = () => {
  const { image, ...rest } = state, base = defaults();
  const changed = Object.fromEntries(Object.entries(rest).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(base[k])));
  copy(`${location.origin}${location.pathname}#c=${encodeURIComponent(JSON.stringify(changed))}`, image ? L('Link copiado, sem a imagem.', 'Link copied, without the image.') : L('Link copiado.', 'Link copied.'));
};
$('lang').onclick = () => { lang = lang === 'pt' ? 'en' : 'pt'; store.set('lang', lang); buildControls(); update(); };
$('controls').onsubmit = (e) => e.preventDefault();
window.addEventListener('hashchange', () => { const s = readShared(); if (s) { state = s; update(); } });

buildControls();
update();
