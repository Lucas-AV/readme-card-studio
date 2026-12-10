import opentype from './vendor/opentype.module.js';
import { FAMILIES, FIELDS, PALETTES, THEMES, contrast, defaults, readmeCode, renderCard, sanitize, slug } from './card.js';
import { TEMPLATES, applyTemplate } from './templates.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
const icon = (name) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
};
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* full or blocked: the page still works */ } },
};

let lang = store.get('lang') ?? (navigator.language.startsWith('pt') ? 'pt' : 'en');
const L = (pt, en) => (lang === 'pt' ? pt : en);

const example = () => sanitize({
  kicker: L('Código aberto', 'Open source'), title: L('Nome do projeto', 'Project name'),
  desc: L('Conte em uma ou duas frases o que ele faz, para quem é e qual problema resolve.', 'Say in a sentence or two what it does, who it is for and which problem it solves.'),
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
const loadFontsFor = (o) => Promise.all([['Inter', '400'], [o.titleFont, o.titleWeight], [o.bodyFont, o.bodyWeight], [o.bodyFont, o.bodyWeight === '700' ? '700' : '500']].map((a) => loadFont(...a)));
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
const set = (key, value) => { state[key] = value; update(); };
/** Big changes can be undone from the message that announces them. */
function replaceCard(next, message) {
  const previous = state;
  state = next;
  update();
  toast(message, () => { state = previous; update(); });
}

// controls -----------------------------------------------------------------
const syncs = [];
let nextId = 0;

function control(key, label, { rows, names, hint, when } = {}) {
  const f = FIELDS[key];
  let field;
  if (f.kind === 'text') {
    const input = rows ? el('textarea', { rows }) : el('input', { type: 'text' });
    input.maxLength = f.max;
    input.oninput = () => set(key, input.value);
    syncs.push(() => { if (input.value !== state[key]) input.value = state[key]; });
    field = el('label', { className: 'field' }, el('span', { className: 'caption', textContent: label }), input);
    if (hint) {
      const note = el('span', { className: 'hint', id: `hint-${++nextId}`, textContent: hint });
      input.setAttribute('aria-describedby', note.id);
      field = el('div', { className: 'field' }, field, note);
    }
  } else if (f.kind === 'num') {
    // the number box is the precise, no-drag way to set the same value
    const props = { min: f.min, max: f.max, step: f.step };
    const range = el('input', { type: 'range', ...props, id: `f-${++nextId}` }), box = el('input', { type: 'number', ...props, ariaLabel: label });
    range.oninput = () => set(key, range.valueAsNumber);
    box.oninput = () => { const v = box.valueAsNumber; if (v >= f.min && v <= f.max) set(key, v); };
    box.onblur = () => { box.value = state[key]; };
    syncs.push(() => { range.value = state[key]; if (document.activeElement !== box) box.value = state[key]; });
    field = el('div', { className: 'field slider' }, el('div', { className: 'caption' }, el('label', { htmlFor: range.id, textContent: label }), box), range);
  } else if (f.kind === 'bool') {
    const input = el('input', { type: 'checkbox' });
    input.onchange = () => set(key, input.checked);
    syncs.push(() => { input.checked = state[key]; });
    field = el('label', { className: 'check' }, input, label);
  } else if (f.options.length <= 4) {
    const name = `r-${++nextId}`;
    const radios = f.options.map((v) => { const r = el('input', { type: 'radio', name, value: v }); r.onchange = () => set(key, v); return r; });
    syncs.push(() => radios.forEach((r) => { r.checked = r.value === state[key]; }));
    const group = el('div', { className: 'segmented', role: 'radiogroup', ariaLabel: label }, ...radios.map((r) => el('label', {}, r, el('span', { textContent: names[r.value] }))));
    field = el('div', { className: 'field' }, el('span', { className: 'caption', textContent: label }), group);
  } else {
    const select = el('select', {}, ...f.options.map((v) => el('option', { value: v, textContent: names[v] })));
    select.onchange = () => set(key, select.value);
    syncs.push(() => { select.value = state[key]; });
    field = el('label', { className: 'field' }, el('span', { className: 'caption', textContent: label }), select);
  }
  if (when) syncs.push(() => { field.hidden = !when(state); });
  return field;
}

const fields = (...children) => el('div', { className: 'fields' }, ...children);
const group = (title, ...children) => el('div', { className: 'group' }, el('h3', { textContent: title }), fields(...children));
const head = (title, text) => el('div', { className: 'panel-head' }, el('h2', { textContent: title }), el('p', { textContent: text }));
const filePicker = (label, hint, accept, onFile) => {
  const input = el('input', { type: 'file', accept });
  input.onchange = () => { if (input.files[0]) onFile(input.files[0]); input.value = ''; };
  return el('label', { className: 'field' }, el('span', { className: 'caption', textContent: label }), input, el('span', { className: 'hint', textContent: hint }));
};

function paletteGrid() {
  const names = { ember: L('Brasa', 'Ember'), violet: L('Violeta', 'Violet'), forest: L('Floresta', 'Forest'), ocean: L('Oceano', 'Ocean'), rose: L('Rosa', 'Rose'), mono: 'Mono' };
  return el('div', { className: 'palettes' }, ...Object.entries(PALETTES).map(([key, p]) => {
    const strip = el('i', {}, ...[p.dark.bg, p.dark.accent, p.light.accent, p.light.bg].map((color) => { const b = el('b'); b.style.background = color; return b; }));
    const button = el('button', { type: 'button', className: 'palette', onclick: () => replaceCard({ ...state, colors: structuredClone(p) }, L(`Paleta ${names[key]} aplicada.`, `${names[key]} palette applied.`)) }, strip, names[key]);
    syncs.push(() => button.setAttribute('aria-pressed', THEMES.every((t) => Object.keys(p[t]).every((r) => p[t][r] === state.colors[t][r]))));
    return button;
  }));
}

function colorTable() {
  const roles = {
    title: L('Título', 'Title'), desc: L('Descrição', 'Description'), kicker: L('Categoria', 'Category'), metric: L('Destaque', 'Highlight'), stack: L('Tecnologias', 'Tech'),
    accent: L('Botão, faixa e textura', 'Button, bar and texture'), border: L('Borda', 'Border'), bg: L('Fundo', 'Background'), bg2: L('Fim do degradê', 'Gradient end'),
  };
  const names = { dark: L('Escuro', 'Dark'), light: L('Claro', 'Light') };
  const rows = Object.entries(roles).map(([role, label]) => {
    const row = el('tr', {}, el('th', { scope: 'row', textContent: label }), ...THEMES.map((t) => {
      const input = el('input', { type: 'color', ariaLabel: `${label}, ${names[t]}` });
      input.oninput = () => { state.colors[t][role] = input.value; update(); };
      syncs.push(() => { input.value = state.colors[t][role]; });
      return el('td', {}, input);
    }));
    if (role === 'bg2') syncs.push(() => { row.hidden = state.fill !== 'gradient'; });
    if (role === 'bg') syncs.push(() => { row.hidden = state.fill === 'none'; });
    return row;
  });
  return el('table', {}, el('thead', {}, el('tr', {}, el('td'), ...THEMES.map((t) => el('th', { scope: 'col', textContent: names[t] })))), el('tbody', {}, ...rows));
}

const thumbs = new Map();
function buildPanels() {
  syncs.length = 0;
  thumbs.clear();
  const fontNames = { ...FAMILIES, custom: L('Sua fonte', 'Your font') };
  const weights = { 400: L('Normal', 'Regular'), 500: L('Média', 'Medium'), 700: L('Negrito', 'Bold') };
  const hasButton = (s) => s.cta.trim() !== '';
  const removeImage = el('button', { type: 'button', className: 'button', textContent: L('Remover imagem', 'Remove image'), onclick: () => replaceCard({ ...state, image: '' }, L('Imagem removida.', 'Image removed.')) });
  syncs.push(() => { removeImage.hidden = !state.image; });

  $('panel-templates').replaceChildren(
    head(L('Modelos', 'Templates'), L('Escolha um visual para começar. Seu texto continua o mesmo.', 'Pick a look to start from. Your text stays the same.')),
    el('div', { className: 'templates' }, ...TEMPLATES.map((t) => {
      const img = el('img', { alt: '', width: t.style.width ?? 420, height: t.style.height ?? 200 });
      thumbs.set(t, img);
      return el('button', { type: 'button', className: 'template', onclick: () => replaceCard(applyTemplate(state, t), L(`Modelo ${t.pt} aplicado.`, `${t.en} template applied.`)) }, img, t[lang]);
    })),
    el('button', { type: 'button', className: 'button restart', onclick: () => { history.replaceState(null, '', location.pathname); replaceCard(example(), L('Card novo criado.', 'New card started.')); } }, icon('arrow-counter-clockwise'), L('Começar um card novo', 'Start a new card')),
  );

  $('panel-content').replaceChildren(
    head(L('Conteúdo', 'Content'), L('Deixe um campo vazio para tirá-lo do card.', 'Leave a field empty to remove it from the card.')),
    fields(
      control('title', L('Título', 'Title')),
      control('desc', L('Descrição', 'Description'), { rows: 3 }),
      control('kicker', L('Categoria', 'Category')),
      control('metric', L('Destaque', 'Highlight')),
      control('stack', L('Tecnologias', 'Tech')),
      control('cta', L('Texto do botão', 'Button text'))),
    group(L('Logo ou imagem', 'Logo or image'),
      filePicker(L('Arquivo', 'File'), L('PNG, JPG, WebP, GIF ou SVG, até 500 KB.', 'PNG, JPG, WebP, GIF or SVG, up to 500 KB.'), 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml', useImage),
      control('imageSize', L('Tamanho', 'Size'), { when: (s) => s.image }),
      control('imageRadius', L('Cantos', 'Corners'), { when: (s) => s.image }),
      removeImage),
    group(L('Link e acessibilidade', 'Link and accessibility'),
      control('url', L('Link do card', 'Card link'), { hint: L('O card inteiro abre este endereço. Comece com https://', 'The whole card opens this address. Start with https://') }),
      control('alt', L('Texto alternativo', 'Alt text'), { hint: L('Lido por leitores de tela. Vazio, usa título e descrição.', 'Read by screen readers. When empty, title and description are used.') })),
  );

  $('panel-layout').replaceChildren(
    head('Layout', L('O card cresce sozinho se o texto não couber.', 'The card grows by itself when the text does not fit.')),
    fields(
      control('width', L('Largura', 'Width')),
      control('height', L('Altura mínima', 'Minimum height')),
      control('align', L('Alinhamento', 'Alignment'), { names: { left: L('Esquerda', 'Left'), center: L('Centro', 'Center') } }),
      control('pad', L('Margem interna', 'Padding')),
      control('gap', L('Espaço entre textos', 'Text spacing'))),
    group(L('Moldura', 'Frame'),
      control('radius', L('Cantos', 'Corners')),
      control('borderWidth', L('Espessura da borda', 'Border width')),
      control('bar', L('Faixa de cor', 'Color bar'), { names: { none: L('Sem', 'None'), left: L('Lado', 'Side'), top: L('Topo', 'Top'), bottom: L('Base', 'Base') } }),
      control('barSize', L('Espessura da faixa', 'Bar thickness'), { when: (s) => s.bar !== 'none' })),
    group(L('Botão', 'Button'),
      control('ctaStyle', L('Estilo', 'Style'), { names: { outline: L('Contorno', 'Outline'), solid: L('Preenchido', 'Filled') } }),
      control('ctaPos', L('Posição', 'Position'), { when: (s) => hasButton(s) && s.align === 'left', names: { top: L('Em cima', 'Top'), bottom: L('Embaixo', 'Bottom') } }),
      control('ctaRadius', L('Cantos', 'Corners'))),
  );

  $('panel-colors').replaceChildren(
    head(L('Cores', 'Colors'), L('Cada tema do GitHub tem as próprias cores.', 'Each GitHub theme has its own colors.')),
    fields(paletteGrid(), colorTable()),
    group(L('Fundo', 'Background'),
      control('fill', L('Preenchimento', 'Fill'), { names: { solid: L('Cor única', 'Solid'), gradient: L('Degradê', 'Gradient'), none: L('Sem fundo', 'None') } }),
      control('angle', L('Ângulo do degradê', 'Gradient angle'), { when: (s) => s.fill === 'gradient' }),
      control('pattern', L('Textura', 'Texture'), { names: { none: L('Sem', 'None'), glow: L('Brilho', 'Glow'), dots: L('Pontos', 'Dots'), grid: L('Grade', 'Grid') } }),
      control('patternOpacity', L('Força da textura', 'Texture strength'), { when: (s) => s.pattern !== 'none' })),
  );

  $('panel-type').replaceChildren(
    head(L('Letras', 'Type'), L('O texto vira desenho no arquivo, então aparece igual em todo lugar.', 'Text becomes shapes in the file, so it looks the same everywhere.')),
    fields(
      control('titleFont', L('Fonte do título', 'Title font'), { names: fontNames }),
      control('titleWeight', L('Peso do título', 'Title weight'), { names: weights }),
      control('bodyFont', L('Fonte do texto', 'Body font'), { names: fontNames }),
      control('bodyWeight', L('Peso do texto', 'Body weight'), { names: weights }),
      filePicker(L('Usar sua fonte', 'Use your own font'), L('TTF, OTF ou WOFF. Fica só no seu navegador.', 'TTF, OTF or WOFF. It stays in your browser.'), '.ttf,.otf,.woff', useFont)),
    group(L('Tamanhos', 'Sizes'),
      control('titleSize', L('Título', 'Title')),
      control('descSize', L('Descrição', 'Description')),
      control('kickerSize', L('Categoria', 'Category')),
      control('metricSize', L('Destaque', 'Highlight')),
      control('stackSize', L('Tecnologias', 'Tech')),
      control('ctaSize', L('Botão', 'Button')),
      control('lineHeight', L('Altura da linha', 'Line height'))),
    group(L('Categoria', 'Category'),
      control('kickerUpper', L('Letras maiúsculas', 'Capital letters')),
      control('kickerSpacing', L('Espaço entre letras', 'Letter spacing'))),
  );

  $('export-fields').replaceChildren(
    el('div', { className: 'pair' }, control('folder', L('Pasta no repositório', 'Folder in the repository')), control('file', L('Nome do arquivo', 'File name'))),
    control('readmeWidth', L('Largura no README', 'Width in the README'), { names: { auto: 'Original', '100%': L('Linha toda', 'Full row'), '49%': L('2 por linha', '2 per row'), '32%': L('3 por linha', '3 per row') } }),
  );
}

/** Fixed text lives in index.html in Portuguese, with the English version in data-en. */
function translatePage() {
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  for (const e of document.querySelectorAll('[data-en]')) { e.dataset.pt ??= e.textContent; e.textContent = e.dataset[lang]; }
  for (const e of document.querySelectorAll('[data-en-label]')) { e.dataset.ptLabel ??= e.ariaLabel; e.ariaLabel = e.dataset[`${lang}Label`]; }
  $('lang').textContent = L('EN', 'PT');
  $('lang').ariaLabel = L('EN, switch to English', 'PT, mudar para português');
  $('lang').lang = L('en', 'pt-BR');
}

// tabs ---------------------------------------------------------------------
const tabs = [...document.querySelectorAll('[role=tab]')];
let current = null;
function selectTab(tab, focus = false) {
  const changed = current !== tab;
  current = tab;
  for (const t of tabs) {
    t.setAttribute('aria-selected', t === tab);
    t.tabIndex = t === tab ? 0 : -1;
    $(t.getAttribute('aria-controls')).hidden = t !== tab;
  }
  if (focus) tab.focus();
  if (changed) {
    document.querySelector('.panels').scrollTop = 0;
    if (narrow.matches) scrollTo(0, 0);
    store.set('tab', tab.id);
    renderThumbs();
  }
}
for (const [i, tab] of tabs.entries()) {
  tab.onclick = () => selectTab(tab);
  tab.onkeydown = (e) => {
    const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    selectTab(tabs[(to + tabs.length) % tabs.length], true);
  };
}

// which theme the stage shows; a phone has room for one
const narrow = matchMedia('(max-width: 900px)');
const tablist = document.querySelector('[role=tablist]');
function setView(view) {
  document.querySelector('.stage').dataset.view = view;
  for (const r of document.querySelectorAll('[name=view]')) r.checked = r.value === view;
}
function fitScreen() {
  setView(narrow.matches ? 'dark' : 'both');
  tablist.setAttribute('aria-orientation', narrow.matches ? 'horizontal' : 'vertical');
}
$('view').onchange = (e) => setView(e.target.value);
narrow.onchange = fitScreen;

// messages -----------------------------------------------------------------
let toastTimer;
function toast(message, undo) {
  const box = $('toast'), button = box.querySelector('button');
  // an open dialog covers everything outside it
  ($('export').open ? $('export') : document.body).append(box);
  box.querySelector('p').textContent = message;
  button.hidden = !undo;
  button.onclick = () => { undo(); box.classList.remove('show'); };
  box.classList.add('show');
  clearTimeout(toastTimer);
  const hide = () => { if (box.matches(':focus-within, :hover')) toastTimer = setTimeout(hide, 2000); else box.classList.remove('show'); };
  toastTimer = setTimeout(hide, undo ? 8000 : 5000);
}

async function useFont(file) {
  try {
    const parsed = opentype.parse(await file.arrayBuffer());
    if (!parsed.supported) throw new Error('unsupported');
    customFont = parsed;
    set('titleFont', 'custom');
    toast(L('Fonte aplicada ao título.', 'Font applied to the title.'));
  } catch { toast(L('Não deu para ler essa fonte. Use um arquivo TTF, OTF ou WOFF.', 'That font could not be read. Use a TTF, OTF or WOFF file.')); }
}
function useImage(file) {
  if (file.size > 500 * 1024) return toast(L('A imagem passa de 500 KB. Reduza e tente de novo.', 'The image is over 500 KB. Make it smaller and try again.'));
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
const show = (img, card) => { img.width = card.width; img.height = card.height; img.src = dataUrl(card.svg); }; // <img>: the same isolated way GitHub shows it
let cards = null, run = 0;

async function update() {
  const mine = ++run;
  syncs.forEach((s) => s());
  store.set('card', JSON.stringify(state));
  $('code').textContent = readmeCode(state);
  const where = state.folder.trim() ? L(`na pasta "${state.folder}"`, `in the "${state.folder}" folder`) : L('na raiz', 'at the root');
  $('howto').textContent = L(`Coloque ${fileName('dark', 'svg')} e ${fileName('light', 'svg')} ${where} do repositório. O GitHub escolhe um deles conforme o tema de quem lê.`,
    `Put ${fileName('dark', 'svg')} and ${fileName('light', 'svg')} ${where} of your repository. GitHub picks one to match the reader's theme.`);
  try { await loadFontsFor(state); } catch {
    toast(L('Uma fonte não carregou. Verifique a conexão e mude qualquer opção para tentar de novo.', 'A font did not load. Check your connection and change any option to try again.'));
    return;
  }
  if (mine !== run) return; // a newer change is already rendering
  cards = Object.fromEntries(THEMES.map((t) => [t, renderCard(state, t, getFont)]));
  for (const t of THEMES) {
    show($(`preview-${t}`), cards[t]);
    $(`preview-${t}`).alt = L(`Card no tema ${t === 'dark' ? 'escuro' : 'claro'}`, `Card in the ${t} theme`);
  }
  $('size').textContent = `${cards.dark.width} × ${cards.dark.height} px`;
  showWarnings();
  renderThumbs();
}

function renderThumbs() {
  if (current?.id !== 'tab-templates') return;
  for (const [t, img] of thumbs) {
    const card = applyTemplate(state, t);
    loadFontsFor(card).then(() => show(img, renderCard(card, 'dark', getFont)), () => { /* the main preview reports font errors */ });
  }
}

function showWarnings() {
  const out = [], { missing } = cards.dark;
  if (missing.length) out.push(L(`As fontes não têm: ${missing.join(' ')}. Para emoji ou símbolo, use uma imagem.`, `The fonts do not have: ${missing.join(' ')}. For emoji or symbols, use an image.`));
  if ((state.titleFont === 'custom' || state.bodyFont === 'custom') && !customFont) out.push(L('Este card usava uma fonte enviada. Envie de novo em Letras.', 'This card used an uploaded font. Upload it again under Type.'));
  if (state.url.trim() && !readmeCode(state).startsWith('<a ')) out.push(L('O link do card precisa começar com https:// e não ter espaços.', 'The card link must start with https:// and have no spaces.'));
  const names = { title: L('título', 'title'), desc: L('descrição', 'description'), kicker: L('categoria', 'category'), metric: L('destaque', 'highlight'), stack: L('tecnologias', 'tech') };
  for (const t of THEMES) {
    const c = state.colors[t];
    const backs = { solid: [c.bg], gradient: [c.bg, c.bg2], none: [t === 'dark' ? '#0d1117' : '#ffffff'] }[state.fill];
    const weak = Object.keys(names).filter((r) => state[r].trim() && backs.some((b) => contrast(c[r], b) < 4.5)).map((r) => names[r]);
    if (weak.length) out.push(L(`Difícil de ler no tema ${t === 'dark' ? 'escuro' : 'claro'}: ${weak.join(', ')}. Aumente o contraste em Cores.`, `Hard to read in the ${t} theme: ${weak.join(', ')}. Raise the contrast under Colors.`));
  }
  const list = $('warnings');
  if ([...list.children].map((li) => li.textContent).join('\n') !== out.join('\n')) list.replaceChildren(...out.map((m) => el('li', {}, icon('warning'), el('span', { textContent: m }))));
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
  canvas.toBlob((b) => { download(fileName(theme, 'png'), b); toast(L('PNG baixado.', 'PNG downloaded.')); });
}

$('open-export').onclick = () => $('export').showModal();
$('close-export').onclick = () => $('export').close();
$('export').onclick = (e) => { if (e.target === $('export')) $('export').close(); }; // backdrop
$('export').onclose = () => document.body.append($('toast'));
$('copy').onclick = () => copy(readmeCode(state), L('Código copiado.', 'Code copied.'));
$('svg').onclick = () => {
  if (!cards) return;
  for (const t of THEMES) download(fileName(t, 'svg'), new Blob([cards[t].svg], { type: 'image/svg+xml' }));
  toast(L('SVGs baixados.', 'SVGs downloaded.'));
};
$('png-dark').onclick = () => png('dark');
$('png-light').onclick = () => png('light');
$('share').onclick = () => {
  const { image, ...rest } = state, base = defaults();
  const changed = Object.fromEntries(Object.entries(rest).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(base[k])));
  copy(`${location.origin}${location.pathname}#c=${encodeURIComponent(JSON.stringify(changed))}`, image ? L('Link copiado, sem a imagem.', 'Link copied, without the image.') : L('Link copiado.', 'Link copied.'));
};
$('lang').onclick = () => { lang = lang === 'pt' ? 'en' : 'pt'; store.set('lang', lang); translatePage(); buildPanels(); update(); };
document.querySelector('.panels').onsubmit = (e) => e.preventDefault();
window.addEventListener('hashchange', () => { const s = readShared(); if (s) { state = s; update(); } });

translatePage();
buildPanels();
fitScreen();
selectTab(tabs.find((t) => t.id === store.get('tab')) ?? tabs[0]);
update();
