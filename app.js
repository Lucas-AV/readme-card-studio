import opentype from './vendor/opentype.module.js';
import { FAMILIES, FIELDS, LOOK, PALETTES, TEXT_ROLES, THEMES, TYPES, contrast, defaults, readmeCode, renderCard, sanitize, slug } from './card.js';
import { applyTemplate, templatesFor } from './templates.js';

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
  /** False when storage is full or blocked; the page still works. */
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
};

let lang = store.get('lang') ?? (navigator.language.startsWith('pt') ? 'pt' : 'en');
const L = (pt, en) => (lang === 'pt' ? pt : en);

const EXAMPLES = {
  project: () => ({
    kicker: L('Código aberto', 'Open source'), title: L('Nome do projeto', 'Project name'),
    desc: L('Conte em uma ou duas frases o que ele faz, para quem é e qual problema resolve.', 'Say in a sentence or two what it does, who it is for and which problem it solves.'),
    metric: L('Um número que impressiona', 'One number that stands out'), stack: 'TypeScript · Node.js · PostgreSQL', cta: L('Ver demo ↗', 'Live demo ↗'),
  }),
  timeline: () => ({
    title: L('Trajetória', 'Experience'), file: L('trajetoria', 'experience'),
    items: [
      { role: L('Seu cargo atual', 'Your current role'), org: L('Nome da empresa', 'Company name'), date: L('2025 – atual', '2025 – present'), desc: L('O que você entrega hoje, com um número se tiver.', 'What you deliver today, with a number if you have one.') },
      { role: L('Seu cargo anterior', 'Your previous role'), org: L('Outra empresa', 'Another company'), date: '2023 – 2025', desc: L('Um resultado do qual você se orgulha.', 'A result you are proud of.') },
    ],
  }),
  stack: () => ({
    title: 'Stack', file: 'stack',
    groups: [
      { name: 'Backend', techs: 'Node.js, Python, PostgreSQL' },
      { name: 'Frontend', techs: 'TypeScript, React, Tailwind' },
      { name: L('Ferramentas', 'Tools'), techs: 'Docker, GitHub Actions, Figma' },
    ],
  }),
};
const example = (type) => sanitize({ type, ...EXAMPLES[type]() });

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
/** One card of each type is kept, so switching types never loses work. */
const saved = (() => {
  try {
    const all = JSON.parse(store.get('cards')) ?? {};
    const old = store.get('card'); // before there were types
    if (!all.project && old) all.project = JSON.parse(old);
    return Object.fromEntries(TYPES.filter((t) => all[t]).map((t) => [t, sanitize({ ...all[t], type: t })]));
  } catch { return {}; }
})();
const firstType = TYPES.includes(store.get('type')) ? store.get('type') : 'project';
let state = saved[firstType] ?? example(firstType);

const set = (key, value) => { state[key] = value; update(); };
/** Show another card; the form is rebuilt only when the type changes. */
function openCard(next) {
  const changed = next.type !== state.type;
  state = next;
  if (changed) { buildPanels(); document.querySelector('.panels').scrollTop = 0; }
  update();
}
/** Big changes can also be undone from the message that announces them. */
function replaceCard(next, message) {
  openCard(next);
  toast(message, () => travel(past, future));
}

// Undo history: whole cards. Typing or dragging in one field counts as one step.
const snapshot = (o) => ({ ...o, colors: structuredClone(o.colors), items: structuredClone(o.items), groups: structuredClone(o.groups) });
const past = [], future = [];
let last = snapshot(state), lastInput = null, lastTime = 0;
function record() {
  if (JSON.stringify(state) === JSON.stringify(last)) return;
  const active = document.activeElement, now = Date.now();
  const input = active?.matches('textarea, input:not([type=radio], [type=checkbox], [type=file])') ? active : null;
  if (!(input && input === lastInput && now - lastTime < 1000)) {
    past.push(last);
    if (past.length > 100) past.shift();
  }
  lastInput = input;
  lastTime = now;
  future.length = 0;
  last = snapshot(state);
  dropUndo(); // its button would now undo this change instead
}
function travel(from, to) {
  if (!from.length) return;
  const field = document.activeElement?.dataset.field;
  to.push(last);
  last = from.pop();
  lastInput = null;
  openCard(snapshot(last));
  dropUndo();
  if (field && !document.activeElement?.dataset.field) findField(field)?.focus(); // a list was redrawn under the cursor
}
/** The other cards follow the look of the one being edited, so together they read as a set. */
function switchType(type) {
  const next = saved[type] ?? example(type);
  for (const k of LOOK) next[k] = structuredClone(state[k]);
  openCard(next);
}
function openShared() {
  const shared = readShared();
  if (!shared) return;
  history.replaceState(null, '', location.pathname); // later edits must survive a reload
  const mine = saved[shared.type];
  if (!mine) return openCard(shared);
  openCard(mine); // so that undoing brings back the card that was replaced, not one of another type
  replaceCard(shared, L('Card do link aberto no lugar do seu.', 'The card from the link replaced yours.'));
}

// controls -----------------------------------------------------------------
const syncs = [];
let nextId = 0;

function control(key, label, { rows, names, hint, when } = {}) {
  const f = FIELDS[key];
  let field, main;
  if (f.kind === 'text') {
    const input = rows ? el('textarea', { rows }) : el('input', { type: 'text' });
    main = input;
    input.ariaLabel = label; // hints and problems shown beside it are descriptions, not its name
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
    main = range;
    range.oninput = () => set(key, range.valueAsNumber);
    box.oninput = () => { const v = box.valueAsNumber; if (v >= f.min && v <= f.max) set(key, v); };
    box.onblur = () => { box.value = state[key]; };
    syncs.push(() => { range.value = state[key]; if (document.activeElement !== box) box.value = state[key]; });
    field = el('div', { className: 'field slider' }, el('div', { className: 'caption' }, el('label', { htmlFor: range.id, textContent: label }), box), range);
  } else if (f.kind === 'bool') {
    const input = main = el('input', { type: 'checkbox' });
    input.onchange = () => set(key, input.checked);
    syncs.push(() => { input.checked = state[key]; });
    field = el('label', { className: 'check' }, input, label);
  } else if (f.options.length <= 4) {
    const name = `r-${++nextId}`;
    const radios = f.options.map((v) => { const r = el('input', { type: 'radio', name, value: v }); r.onchange = () => set(key, v); return r; });
    main = radios[0];
    syncs.push(() => radios.forEach((r) => { r.checked = r.value === state[key]; }));
    const group = el('div', { className: 'segmented', role: 'radiogroup', ariaLabel: label }, ...radios.map((r) => el('label', {}, r, el('span', { textContent: names[r.value] }))));
    field = el('div', { className: 'field' }, el('span', { className: 'caption', textContent: label }), group);
  } else {
    const select = main = el('select', { ariaLabel: label }, ...f.options.map((v) => el('option', { value: v, textContent: names[v] })));
    select.onchange = () => set(key, select.value);
    syncs.push(() => { select.value = state[key]; });
    field = el('label', { className: 'field' }, el('span', { className: 'caption', textContent: label }), select);
  }
  main.dataset.field = key;
  if (when) syncs.push(() => { field.hidden = !when(state); });
  return field;
}

const iconButton = (name, label, onclick) => el('button', { type: 'button', className: 'button icon-only', ariaLabel: label, title: label, onclick }, icon(name));

/** Editor for a list of rows: edit in place, add, move and remove. */
function rowList(key, { columns, headline, untitled, add, removed, allOpen }) {
  const { max } = FIELDS[key];
  const box = el('div', { className: 'fields' });
  let drawn = null;
  const change = (rows) => { state[key] = rows; update(); };
  const build = () => {
    const rows = drawn = state[key], open = [...box.querySelectorAll('details')].map((d) => d.open);
    const items = rows.map((row, i) => {
      const summary = el('summary'), name = () => row[headline].trim() || untitled;
      summary.textContent = name();
      const inputs = columns.map(([k, label, hint, lines]) => {
        const input = lines ? el('textarea', { rows: lines }) : el('input', { type: 'text' });
        input.ariaLabel = label;
        input.dataset.field = `${key}.${i}.${k}`;
        input.maxLength = FIELDS[key].fields[k].max;
        input.value = row[k];
        input.oninput = () => { row[k] = input.value; summary.textContent = name(); update(); };
        return el('label', { className: 'field' }, el('span', { className: 'caption', textContent: label }), input, ...(hint ? [el('span', { className: 'hint', textContent: hint })] : []));
      });
      const move = (to, which) => () => {
        const next = [...rows];
        [next[i], next[to]] = [next[to], next[i]];
        change(next);
        const item = box.children[to];
        item.open = true;
        // the same button, unless it just reached the end of the list
        ([...item.querySelectorAll('.row-actions button')].find((b, n) => n === which && !b.disabled) ?? item.querySelector('summary')).focus();
      };
      const up = iconButton('arrow-up', L('Mover para cima', 'Move up'), move(i - 1, 0)), down = iconButton('arrow-down', L('Mover para baixo', 'Move down'), move(i + 1, 1));
      up.disabled = i === 0;
      down.disabled = i === rows.length - 1;
      const remove = iconButton('trash', L('Remover', 'Remove'), () => { replaceCard({ ...state, [key]: rows.filter((_, n) => n !== i) }, removed); more.focus(); });
      return el('details', { className: 'row-item', open: open[i] ?? (allOpen || i === 0) }, summary, el('div', { className: 'fields' }, ...inputs, el('div', { className: 'row-actions' }, up, down, remove)));
    });
    const more = el('button', { type: 'button', className: 'button', disabled: rows.length >= max, onclick: () => {
      change([...rows, Object.fromEntries(columns.map(([k]) => [k, '']))]);
      const item = box.children[rows.length];
      item.open = true;
      item.querySelector('input').focus();
    } }, icon('plus'), add);
    box.replaceChildren(...items, more);
  };
  syncs.push(() => { if (state[key] !== drawn) build(); });
  return box;
}

const fields = (...children) => el('div', { className: 'fields' }, ...children.filter(Boolean));
const group = (title, ...children) => el('div', { className: 'group' }, el('h3', { textContent: title }), fields(...children));
const head = (title, text) => el('div', { className: 'panel-head' }, el('h2', { textContent: title }), el('p', { textContent: text }));
const unfolded = new Set(); // "more options" the person opened stay open when the panels are rebuilt
const fold = (id, title, ...children) => {
  const details = el('details', { className: 'fold', open: unfolded.has(id) }, el('summary', { textContent: title }), fields(...children));
  details.ontoggle = () => { if (details.open) unfolded.add(id); else unfolded.delete(id); };
  return details;
};
const filePicker = (label, hint, accept, onFile) => {
  const input = el('input', { type: 'file', accept });
  input.onchange = () => { if (input.files[0]) onFile(input.files[0]); input.value = ''; };
  return el('label', { className: 'field' }, el('span', { className: 'caption', textContent: label }), input, el('span', { className: 'hint', textContent: hint }));
};

function paletteGrid() {
  const names = { ember: L('Brasa', 'Ember'), violet: L('Violeta', 'Violet'), forest: L('Floresta', 'Forest'), ocean: L('Oceano', 'Ocean'), rose: L('Rosa', 'Rose'), mono: 'Mono', teal: L('Turquesa', 'Teal'), gold: L('Ouro', 'Gold'), crimson: L('Carmim', 'Crimson'), nord: L('Ártico', 'Arctic'), neon: 'Neon', sunset: L('Pôr do sol', 'Sunset') };
  return el('div', { className: 'palettes' }, ...Object.entries(PALETTES).map(([key, p]) => {
    const strip = el('i', {}, ...[p.dark.bg, p.dark.accent, p.light.accent, p.light.bg].map((color) => { const b = el('b'); b.style.background = color; return b; }));
    const button = el('button', { type: 'button', className: 'palette', onclick: () => replaceCard({ ...state, colors: structuredClone(p) }, L(`Paleta ${names[key]} aplicada.`, `${names[key]} palette applied.`)) }, strip, names[key]);
    syncs.push(() => button.setAttribute('aria-pressed', THEMES.every((t) => Object.keys(p[t]).every((r) => p[t][r] === state.colors[t][r]))));
    return button;
  }));
}

function colorTable() {
  const roles = {
    project: { title: L('Título', 'Title'), desc: L('Descrição', 'Description'), kicker: L('Categoria', 'Category'), metric: L('Destaque', 'Highlight'), stack: L('Tecnologias', 'Tech'), accent: L('Botão, faixa e textura', 'Button, bar and texture') },
    timeline: { title: L('Título e cargos', 'Title and roles'), metric: L('Empresa', 'Company'), stack: L('Período', 'Dates'), desc: L('Descrição', 'Description'), accent: L('Marcadores e detalhes', 'Markers and details') },
    stack: { title: L('Título e tecnologias', 'Title and tech'), kicker: L('Categorias', 'Categories'), accent: L('Detalhes e etiquetas', 'Details and tags') },
  }[state.type];
  Object.assign(roles, { border: L('Borda e linhas', 'Border and lines'), bg: L('Fundo', 'Background'), bg2: L('Fim do degradê', 'Gradient end') });
  const names = { dark: L('Escuro', 'Dark'), light: L('Claro', 'Light') };
  const rows = Object.entries(roles).map(([role, label]) => {
    const row = el('tr', {}, el('th', { scope: 'row', textContent: label }), ...THEMES.map((t) => {
      const input = el('input', { type: 'color', ariaLabel: `${label}, ${names[t]}` });
      input.dataset.field = `colors.${role}.${t}`;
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

const thumbs = new Map(), onScreen = new Set();
let mood = 'all';
const watcher = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) if (isIntersecting) onScreen.add(target); else onScreen.delete(target);
  renderThumbs();
}, { rootMargin: '200px' });
function moodFilter() {
  const names = { all: L('Todos', 'All'), calm: L('Sóbrios', 'Calm'), vivid: L('Vivos', 'Vivid'), playful: L('Divertidos', 'Playful') };
  return el('div', { className: 'segmented moods', role: 'radiogroup', ariaLabel: L('Filtrar modelos', 'Filter templates') }, ...Object.entries(names).map(([value, name]) => {
    const input = el('input', { type: 'radio', name: 'mood', value, checked: value === mood });
    input.onchange = () => { mood = value; syncs.forEach((sync) => sync()); };
    return el('label', {}, input, el('span', { textContent: name }));
  }));
}
function buildPanels() {
  syncs.length = 0;
  thumbs.clear();
  onScreen.clear();
  watcher.disconnect();
  const fontNames = { ...FAMILIES, custom: L('Sua fonte', 'Your font') };
  const weights = { 400: L('Normal', 'Regular'), 500: L('Média', 'Medium'), 700: L('Negrito', 'Bold') };
  const hasButton = (s) => s.cta.trim() !== '';
  const { type } = state, project = type === 'project', timeline = type === 'timeline', stack = type === 'stack';
  const imagePicker = filePicker(L('Arquivo', 'File'), L('PNG, JPG, WebP, GIF ou SVG, até 500 KB.', 'PNG, JPG, WebP, GIF or SVG, up to 500 KB.'), 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml', useImage);
  imagePicker.querySelector('input').dataset.field = 'image';
  const removeImage = el('button', { type: 'button', className: 'button', textContent: L('Remover imagem', 'Remove image'), onclick: () => replaceCard({ ...state, image: '' }, L('Imagem removida.', 'Image removed.')) });
  syncs.push(() => { removeImage.hidden = !state.image; });

  $('panel-templates').replaceChildren(
    head(L('Modelos', 'Templates'), L('Escolha um visual. Seu texto não muda, e projeto, trajetória e stack ficam combinando.', 'Pick a look. Your text stays the same, and project, timeline and stack match each other.')),
    moodFilter(),
    el('div', { className: 'templates' }, ...templatesFor(type).map((t) => {
      const img = el('img', { alt: '' });
      thumbs.set(t, img);
      watcher.observe(img);
      const button = el('button', { type: 'button', className: 'template', onclick: () => replaceCard(applyTemplate(state, t), L(`Modelo ${t.pt} aplicado.`, `${t.en} template applied.`)) }, img, t[lang]);
      syncs.push(() => { button.hidden = mood !== 'all' && t.mood !== mood; });
      return button;
    })),
    el('button', { type: 'button', className: 'button restart', onclick: () => { replaceCard(example(state.type), L('Card novo criado.', 'New card started.')); } }, icon('arrow-counter-clockwise'), L('Começar um card novo', 'Start a new card')),
  );

  const heading = control('title', L('Título do card', 'Card title'));
  const content = {
    project: () => [
      fields(
        control('title', L('Título', 'Title')),
        control('desc', L('Descrição', 'Description'), { rows: 3 }),
        control('kicker', L('Categoria', 'Category')),
        control('metric', L('Destaque', 'Highlight')),
        control('stack', L('Tecnologias', 'Tech')),
        control('cta', L('Texto do botão', 'Button text'))),
      group(L('Logo ou imagem', 'Logo or image'),
        imagePicker,
        control('imageSize', L('Tamanho', 'Size'), { when: (s) => s.image }),
        control('imageRadius', L('Cantos', 'Corners'), { when: (s) => s.image }),
        removeImage),
    ],
    timeline: () => [fields(heading), group(L('Experiências', 'Experience'), rowList('items', {
      columns: [['role', L('Cargo', 'Role')], ['org', L('Empresa ou instituição', 'Company or institution')], ['date', L('Período', 'Dates')], ['desc', L('Descrição', 'Description'), '', 2]],
      headline: 'role', untitled: L('Experiência sem cargo', 'Experience without a role'), add: L('Adicionar experiência', 'Add experience'), removed: L('Experiência removida.', 'Experience removed.'),
    }))],
    stack: () => [fields(heading), group(L('Categorias', 'Categories'), rowList('groups', {
      columns: [['name', L('Nome', 'Name')], ['techs', L('Tecnologias', 'Tech'), L('Separe com vírgula.', 'Separate with commas.'), 2]],
      headline: 'name', untitled: L('Categoria sem nome', 'Category without a name'), add: L('Adicionar categoria', 'Add category'), removed: L('Categoria removida.', 'Category removed.'), allOpen: true,
    }))],
  }[type];
  $('panel-content').replaceChildren(
    head(L('Conteúdo', 'Content'), L('Clique ou toque em um texto da prévia para editá-lo aqui. Campo vazio sai do card.', 'Click or tap any text in the preview to edit it here. An empty field leaves the card.')),
    ...content(),
    group(L('Link e acessibilidade', 'Link and accessibility'),
      control('url', L('Link do card', 'Card link'), { hint: L('O card inteiro abre este endereço. Comece com https://', 'The whole card opens this address. Start with https://') }),
      control('alt', L('Texto alternativo', 'Alt text'), { hint: L('Lido por leitores de tela. Vazio, é montado com o texto do card.', 'Read by screen readers. When empty, it is made from the card text.') })),
  );

  // each tab opens with what most people change; the rest waits under "more options"
  const more = L('Mais opções', 'More options');
  $('panel-layout').replaceChildren(...[
    head('Layout', L('O card cresce sozinho se o texto não couber.', 'The card grows by itself when the text does not fit.')),
    fields(
      control('width', L('Largura', 'Width')),
      project && control('align', L('Alinhamento', 'Alignment'), { names: { left: L('Esquerda', 'Left'), center: L('Centro', 'Center') } }),
      control('pad', L('Margem interna', 'Padding')),
      !project && control('itemGap', timeline ? L('Espaço entre experiências', 'Space between entries') : L('Espaço entre categorias', 'Space between categories'))),
    timeline && group(L('Linha do tempo', 'Timeline'),
      control('marker', L('Marcador', 'Marker'), { names: { dot: L('Ponto', 'Dot'), ring: L('Anel', 'Ring'), square: L('Quadrado', 'Square'), diamond: L('Losango', 'Diamond'), number: L('Número', 'Number'), none: L('Só a linha', 'Line only') } }),
      control('dateSide', L('Período', 'Dates'), { names: { right: L('À direita', 'On the right'), under: L('Abaixo', 'Below') } }),
      control('itemBox', L('Caixa em cada experiência', 'Box around each entry'))),
    stack && group(L('Tecnologias', 'Tech'),
      control('stackStyle', L('Estilo', 'Style'), { names: { text: L('Texto', 'Text'), outline: L('Contorno', 'Outline'), tint: L('Suave', 'Tint'), solid: L('Cheia', 'Solid') } }),
      control('labelSide', L('Nome da categoria', 'Category name'), { names: { left: L('Ao lado', 'Beside'), top: L('Acima', 'Above') } })),
    group(L('Moldura', 'Frame'),
      control('radius', L('Cantos', 'Corners')),
      control('bar', L('Faixa de cor', 'Color bar'), { names: { none: L('Sem', 'None'), left: L('Lado', 'Side'), top: L('Topo', 'Top'), bottom: L('Base', 'Base') } }),
      control('windowBar', L('Barra de janela no topo', 'Window bar on top'))),
    project && group(L('Botão', 'Button'),
      control('ctaStyle', L('Estilo', 'Style'), { names: { outline: L('Contorno', 'Outline'), solid: L('Preenchido', 'Filled') } }),
      control('ctaPos', L('Posição', 'Position'), { when: (s) => hasButton(s) && s.align === 'left', names: { top: L('Em cima', 'Top'), bottom: L('Embaixo', 'Bottom') } })),
    fold('layout', more,
      control('height', L('Altura mínima', 'Minimum height')),
      control('gap', L('Espaço entre textos', 'Text spacing'), { when: (s) => s.type !== 'stack' || s.labelSide === 'top' }),
      control('borderWidth', L('Espessura da borda', 'Border width')),
      control('borderStyle', L('Estilo da borda', 'Border style'), { when: (s) => s.borderWidth > 0, names: { solid: L('Neutra', 'Neutral'), accent: L('Cor', 'Color'), gradient: L('Degradê', 'Gradient'), dashed: L('Tracejada', 'Dashed') } }),
      control('barSize', L('Espessura da faixa de cor', 'Color bar thickness'), { when: (s) => s.bar !== 'none' }),
      project && control('ctaRadius', L('Cantos do botão', 'Button corners'), { when: hasButton }),
      stack && control('chipRadius', L('Cantos das etiquetas', 'Tag corners'), { when: (s) => s.stackStyle !== 'text' }),
      !project && control('underline', L('Traço abaixo do título', 'Line under the title'))),
  ].filter(Boolean));

  $('panel-colors').replaceChildren(
    head(L('Cores', 'Colors'), L('Cada tema do GitHub tem as próprias cores.', 'Each GitHub theme has its own colors.')),
    paletteGrid(),
    group(L('Fundo', 'Background'),
      control('fill', L('Preenchimento', 'Fill'), { names: { solid: L('Cor única', 'Solid'), gradient: L('Degradê', 'Gradient'), none: L('Sem fundo', 'None') } }),
      control('angle', L('Ângulo do degradê', 'Gradient angle'), { when: (s) => s.fill === 'gradient' }),
      control('pattern', L('Textura', 'Texture'), { names: { none: L('Sem textura', 'None'), glow: L('Brilho', 'Glow'), aurora: L('Aurora, duas luzes', 'Aurora, two lights'), dots: L('Pontos', 'Dots'), grid: L('Grade', 'Grid'), lines: L('Listras', 'Stripes'), waves: L('Ondas', 'Waves'), plus: L('Cruzes', 'Crosses'), stars: L('Estrelas', 'Stars') } }),
      control('patternOpacity', L('Força da textura', 'Texture strength'), { when: (s) => s.pattern !== 'none' })),
    fold('colors', L('Ajustar cada cor', 'Adjust each color'), colorTable()),
  );

  const [textSize, ...otherSizes] = {
    project: () => [['descSize', L('Tamanho da descrição', 'Description size')], ['kickerSize', L('Tamanho da categoria', 'Category size')], ['metricSize', L('Tamanho do destaque', 'Highlight size')], ['stackSize', L('Tamanho das tecnologias', 'Tech size')], ['ctaSize', L('Tamanho do botão', 'Button size')]],
    timeline: () => [['itemSize', L('Tamanho do cargo', 'Role size')], ['metricSize', L('Tamanho da empresa', 'Company size')], ['descSize', L('Tamanho da descrição', 'Description size')], ['stackSize', L('Tamanho do período', 'Dates size')]],
    stack: () => [['descSize', L('Tamanho das tecnologias', 'Tech size')], ['kickerSize', L('Tamanho da categoria', 'Category size')]],
  }[type]().map(([k, label]) => control(k, label));
  $('panel-type').replaceChildren(
    head(L('Letras', 'Type'), L('O texto vira desenho no arquivo, então aparece igual em todo lugar.', 'Text becomes shapes in the file, so it looks the same everywhere.')),
    fields(
      control('titleFont', L('Fonte do título', 'Title font'), { names: fontNames }),
      control('titleWeight', L('Peso do título', 'Title weight'), { names: weights }),
      control('titleSize', L('Tamanho do título', 'Title size')),
      control('bodyFont', L('Fonte do texto', 'Body font'), { names: fontNames }),
      textSize),
    fold('type', more,
      ...otherSizes,
      control('bodyWeight', L('Peso do texto', 'Body weight'), { names: weights }),
      control('lineHeight', L('Altura da linha', 'Line height')),
      !timeline && control('kickerUpper', L('Categoria em maiúsculas', 'Category in capital letters')),
      !timeline && control('kickerSpacing', L('Espaço entre letras da categoria', 'Category letter spacing')),
      filePicker(L('Usar sua fonte', 'Use your own font'), L('TTF, OTF ou WOFF. Fica só no seu navegador.', 'TTF, OTF or WOFF. It stays in your browser.'), '.ttf,.otf,.woff', useFont)),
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
  for (const e of document.querySelectorAll('[data-en-label]')) { e.dataset.ptLabel ??= e.ariaLabel; e.ariaLabel = e.dataset[`${lang}Label`]; if (e.matches('.icon-only')) e.title = e.ariaLabel; }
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
  fitZoom();
}
function fitScreen() {
  setView(narrow.matches ? 'dark' : 'both');
  tablist.setAttribute('aria-orientation', narrow.matches ? 'horizontal' : 'vertical');
}
$('view').onchange = (e) => setView(e.target.value);
narrow.onchange = fitScreen;

// from the preview to the field ---------------------------------------------
const findField = (name) => document.querySelector(`.panels [data-field="${name}"]`);
function goTo(name) {
  const input = findField(name);
  if (!input) return;
  selectTab(tabs.find((t) => t.getAttribute('aria-controls') === input.closest('[role=tabpanel]').id));
  for (let d = input.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
  input.focus();
  if (input.matches('textarea, [type=text]')) input.select();
}
for (const t of THEMES) {
  // pointer shortcut only: with a keyboard, the form itself reaches every field
  const img = $(`preview-${t}`), spot = img.nextElementSibling;
  const nearest = (e) => {
    if (!cards) return null;
    const box = img.getBoundingClientRect(), scale = box.width / cards[t].width, x = (e.clientX - box.left) / scale, y = (e.clientY - box.top) / scale;
    const away = (a) => Math.hypot(Math.max(a.x - x, 0, x - a.x - a.w), Math.max(a.y - y, 0, y - a.y - a.h)) * scale;
    const best = cards[t].areas.reduce((a, b) => (a && away(a) <= away(b) ? a : b), null);
    return best && away(best) <= 14 ? best : null;
  };
  img.onpointermove = (e) => {
    const a = e.pointerType === 'mouse' ? nearest(e) : null;
    spot.hidden = !a;
    img.style.cursor = a ? 'pointer' : '';
    if (!a) return;
    const { width, height } = cards[t], pct = (n, of) => `${n / of * 100}%`;
    Object.assign(spot.style, { left: pct(a.x - 4, width), top: pct(a.y - 2, height), width: pct(a.w + 8, width), height: pct(a.h + 4, height) });
  };
  img.onpointerleave = () => { spot.hidden = true; };
  img.onclick = (e) => { const a = nearest(e); if (a) goTo(a.field); };
}

// a card wider than the screen can be shown at its real size
const zoomed = () => $('zoom').getAttribute('aria-pressed') === 'true';
function fitZoom() {
  const shown = THEMES.map((t) => $(`preview-${t}`)).find((img) => img.offsetParent);
  $('zoom').hidden = !zoomed() && !(cards && shown && shown.clientWidth < cards.dark.width - 1);
}
$('zoom').onclick = () => {
  $('zoom').setAttribute('aria-pressed', !zoomed());
  document.querySelector('.stage').classList.toggle('zoomed', zoomed());
  fitZoom();
};
new ResizeObserver(fitZoom).observe(document.querySelector('.stage'));

// messages -----------------------------------------------------------------
let toastTimer;
const dropUndo = () => { if (!$('toast').querySelector('button').hidden) $('toast').classList.remove('show'); };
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
  record();
  $('undo').disabled = !past.length;
  $('redo').disabled = !future.length;
  saved[state.type] = state;
  showSaved(store.set('cards', JSON.stringify(saved)) && store.set('type', state.type));
  for (const radio of document.querySelectorAll('[name=card-type]')) radio.checked = radio.value === state.type;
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
  fitZoom();
  renderThumbs();
}

function showSaved(ok) {
  const text = ok ? L('Salvo neste navegador', 'Saved in this browser') : L('Não deu para salvar. Copie o link para não perder o card.', 'Could not save. Copy the link to keep the card.');
  if ($('saved').textContent === text) return;
  $('saved').classList.toggle('failed', !ok);
  $('saved').replaceChildren(icon(ok ? 'check' : 'warning'), text);
}

/** Long lists are cut and wide cards narrowed, so the small picture still shows the look. */
const forThumb = (o) => (o.type === 'project' ? o : { ...o, width: 420, items: o.items.slice(0, 2), groups: o.groups.slice(0, 3) });

function renderThumbs() {
  if (current?.id !== 'tab-templates') return;
  for (const [t, img] of thumbs) {
    if (!onScreen.has(img)) continue;
    const card = forThumb(applyTemplate(state, t));
    loadFontsFor(card).then(() => show(img, renderCard(card, 'dark', getFont)), () => { /* the main preview reports font errors */ });
  }
}

/** Each problem is told under the preview, with a way to reach it, and again beside the field that fixes it. */
function showWarnings() {
  const out = [], notes = new Map(), { missing } = cards.dark; // notes: field name => message
  const warn = (field, text) => out.push({ field, text });
  if (missing.length) {
    const names = [...document.querySelectorAll('#panel-content [data-field]')].filter((i) => i.matches('textarea, [type=text]') && i.dataset.field !== 'alt' && missing.some((ch) => i.value.includes(ch))).map((i) => i.dataset.field);
    for (const n of names) notes.set(n, L('Há um símbolo que as fontes não têm.', 'There is a symbol the fonts do not have.'));
    warn(names[0], L(`As fontes não têm: ${missing.join(' ')}. Para emoji ou símbolo, use uma imagem.`, `The fonts do not have: ${missing.join(' ')}. For emoji or symbols, use an image.`));
  }
  const lost = customFont ? [] : ['titleFont', 'bodyFont'].filter((k) => state[k] === 'custom');
  for (const k of lost) notes.set(k, L('Envie a fonte de novo ou escolha outra.', 'Upload the font again or pick another one.'));
  if (lost.length) warn(lost[0], L('Este card usava uma fonte enviada. Envie de novo em Letras.', 'This card used an uploaded font. Upload it again under Type.'));
  const url = findField('url');
  // an address still being typed is not wrong yet
  if (state.url.trim() && !readmeCode(state).startsWith('<a ') && (url !== document.activeElement || url.ariaInvalid === 'true')) {
    notes.set('url', L('Comece com https:// e não use espaços.', 'Start with https:// and use no spaces.'));
    warn('url', L('O link do card precisa começar com https:// e não ter espaços.', 'The card link must start with https:// and have no spaces.'));
  }
  const names = {
    project: { title: L('título', 'title'), desc: L('descrição', 'description'), kicker: L('categoria', 'category'), metric: L('destaque', 'highlight'), stack: L('tecnologias', 'tech') },
    timeline: { title: L('título e cargos', 'title and roles'), metric: L('empresa', 'company'), stack: L('período', 'dates'), desc: L('descrição', 'description') },
    stack: { title: L('título e tecnologias', 'title and tech'), kicker: L('categorias', 'categories') },
  }[state.type];
  for (const t of THEMES) {
    const c = state.colors[t];
    const backs = { solid: [c.bg], gradient: [c.bg, c.bg2], none: [t === 'dark' ? '#0d1117' : '#ffffff'] }[state.fill];
    const weak = TEXT_ROLES[state.type].filter((r) => (state.type !== 'project' || state[r].trim()) && backs.some((b) => contrast(c[r], b) < 4.5));
    for (const r of weak) notes.set(`colors.${r}.${t}`, L(`Difícil de ler no ${t === 'dark' ? 'escuro' : 'claro'}`, `Hard to read in ${t}`));
    if (weak.length) warn(`colors.${weak[0]}.${t}`, L(`Difícil de ler no tema ${t === 'dark' ? 'escuro' : 'claro'}: ${weak.map((r) => names[r]).join(', ')}.`, `Hard to read in the ${t} theme: ${weak.map((r) => names[r]).join(', ')}.`));
  }
  for (const input of document.querySelectorAll('.panels [data-field]')) noteOn(input, notes.get(input.dataset.field));
  const list = $('warnings'), key = JSON.stringify(out);
  if (list.dataset.key === key) return; // unchanged: do not announce it again
  list.dataset.key = key;
  const fix = L('Corrigir', 'Fix');
  list.replaceChildren(...out.map(({ field, text }) => el('li', {}, icon('warning'), el('span', { textContent: text }),
    ...(field ? [el('button', { type: 'button', className: 'button quiet', textContent: fix, ariaLabel: `${fix}: ${text}`, onclick: () => goTo(field) })] : []))));
}
function noteOn(input, text) {
  const old = input.note;
  if ((old?.textContent ?? '') === (text ?? '')) return;
  const described = (input.getAttribute('aria-describedby') ?? '').split(' ').filter((id) => id && id !== old?.id);
  old?.remove();
  input.note = text ? el('span', { className: 'problem', id: `note-${++nextId}`, textContent: text }) : null;
  if (text) {
    described.push(input.note.id);
    const row = input.closest('tr');
    if (row) row.cells[0].append(input.note); else input.after(input.note);
  }
  input.ariaInvalid = text ? 'true' : null;
  if (described.length) input.setAttribute('aria-describedby', described.join(' ')); else input.removeAttribute('aria-describedby');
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
  const { image, ...rest } = state, base = { ...defaults(state.type), type: '' }; // the type always goes in the link
  const changed = Object.fromEntries(Object.entries(rest).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(base[k])));
  copy(`${location.origin}${location.pathname}#c=${encodeURIComponent(JSON.stringify(changed))}`, image ? L('Link copiado, sem a imagem.', 'Link copied, without the image.') : L('Link copiado.', 'Link copied.'));
};
$('lang').onclick = () => { lang = lang === 'pt' ? 'en' : 'pt'; store.set('lang', lang); translatePage(); buildPanels(); update(); };
$('undo').onclick = () => travel(past, future);
$('redo').onclick = () => travel(future, past);
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (!(e.ctrlKey || e.metaKey) || e.altKey || (k !== 'z' && k !== 'y')) return;
  e.preventDefault(); // the browser's own undo only knows about one text field
  if (k === 'y' || e.shiftKey) travel(future, past); else travel(past, future);
});
// the link is checked when the person leaves the field
document.querySelector('.panels').addEventListener('focusout', (e) => { if (e.target.dataset.field === 'url') setTimeout(() => cards && showWarnings()); });
document.querySelector('.panels').onsubmit = (e) => e.preventDefault();
$('card-type').onchange = (e) => switchType(e.target.value);
window.addEventListener('hashchange', openShared);

translatePage();
buildPanels();
fitScreen();
selectTab(tabs.find((t) => t.id === store.get('tab')) ?? tabs[0]);
update();
openShared();
