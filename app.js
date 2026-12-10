import opentype from './vendor/opentype.module.js';
import { FAMILIES, FIELDS, LOOK, PALETTES, TEXT_ROLES, THEMES, TYPES, TYPE_LINKS, altText, changes, contrast, isLink, readSettings, readmeCode, renderCard, sanitize, slug, still } from './card.js';
import { findProfile, profileTop, repoProject, userName } from './github.js';
import { PLAYS_ONCE } from './motion.js';
import { projectOptions, readmeFiles, readmeMarkdown, readmeParts, readmePieces } from './readme.js';
import { animate, applyTemplate, closestTemplate, templatesFor } from './templates.js';
import { zip } from './zip.js';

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
  readme: () => ({
    title: L('Seu nome', 'Your name'), desc: L('O que você faz, em uma linha', 'What you do, in one line'), align: 'center',
    links: [{ label: L('Portfólio', 'Portfolio'), url: 'https://example.com' }, { label: 'LinkedIn', url: 'https://www.linkedin.com/' }, { label: 'E-mail', url: 'mailto:voce@example.com' }],
    metrics: [{ value: '12', label: L('projetos publicados', 'projects shipped') }, { value: '3', label: L('anos de experiência', 'years of experience') }, { value: '40+', label: L('clientes atendidos', 'clients served') }],
    about: L('Conte quem você é, com o que gosta de trabalhar e o que procura agora.', 'Say who you are, what you like to work with and what you are looking for now.'),
    projectsTitle: L('Projetos', 'Projects'), moreTitle: L('Mais projetos', 'More projects'),
    projects: ['1', '2'].map((n) => ({ ...EXAMPLES.project(), title: `${L('Projeto', 'Project')} ${n}`, url: 'https://example.com' })),
    timelineTitle: EXAMPLES.timeline().title, items: EXAMPLES.timeline().items,
    stackTitle: 'Stack', groups: EXAMPLES.stack().groups,
    contact: L('Vamos conversar?', "Let's talk?"),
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
  if (changed) { buildPanels(); fitScreen(); document.querySelector('.panels').scrollTop = 0; }
  update();
}
/** Big changes can also be undone from the message that announces them. */
function replaceCard(next, message) {
  openCard(next);
  toast(message, () => travel(past, future));
}

// Undo history: whole cards. Typing or dragging in one field counts as one step.
const snapshot = (o) => ({ ...structuredClone({ ...o, image: '' }), image: o.image }); // the image can be large and never changes in place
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
  const from = state, next = saved[type] ?? example(type);
  for (const k of LOOK) next[k] = structuredClone(from[k]);
  // the README and the single cards edit the same timeline, the same stack and the same project layout
  const toReadme = (t) => { for (const [k, r] of Object.entries(TYPE_LINKS[t])) if (saved[t]) next[r] = structuredClone(saved[t][k]); };
  const fromReadme = (card) => { for (const [k, r] of Object.entries(TYPE_LINKS[card.type])) card[k] = structuredClone(saved.readme[r]); };
  if (type === 'readme') {
    if (!saved.readme && saved.project) next.projects[0] = Object.fromEntries(Object.keys(next.projects[0]).map((k) => [k, saved.project[k]]));
    Object.keys(TYPE_LINKS).forEach(toReadme);
  } else if (from.type === 'readme') {
    for (const t of Object.keys(TYPE_LINKS)) if (t === type) fromReadme(next); else if (saved[t]) fromReadme(saved[t]);
  } else if (!saved[type] && saved.readme) fromReadme(next);
  openCard(next);
}
/** "#t=neon": the gallery in the README links to a template, which takes the text that is already here. */
function openTemplate() {
  const t = templatesFor(state.type).find(({ id }) => location.hash === `#t=${id}`);
  if (!t) return;
  history.replaceState(null, '', location.pathname);
  replaceCard(animate(applyTemplate(state, t), t), L(`Modelo ${t.pt} aplicado.`, `${t.en} template applied.`));
}
function openShared() {
  openTemplate();
  const shared = readShared();
  if (!shared) return;
  history.replaceState(null, '', location.pathname); // later edits must survive a reload
  bringIn(shared, L('Card do link aberto no lugar do seu.', 'The card from the link replaced yours.'));
}
/** A card from somewhere else takes the place of the one of its type. */
function bringIn(next, message) {
  const mine = saved[next.type];
  if (!mine) return openCard(next);
  openCard(mine); // so that undoing brings back the card that was replaced, not one of another type
  replaceCard(next, message);
}
async function openFile(file) {
  const found = file.size < 5e6 ? readSettings(await file.text()) : null;
  if (!found) return toast(L('Esse arquivo não tem as configurações de um card. Use um SVG ou README.md exportado daqui. Os baixados antes desta versão não abrem.', 'That file has no card settings. Use an SVG or README.md exported from here. Those downloaded before this version do not open.'));
  bringIn(found, L(`${file.name} aberto no lugar do seu.`, `${file.name} replaced yours.`));
  if (!$('toast').classList.contains('show')) toast(L(`${file.name} aberto.`, `${file.name} opened.`));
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

/** The parts of a README: each one can be edited, hidden and moved. */
function sectionList(editors) {
  const box = el('div', { className: 'fields' });
  const items = Object.fromEntries(Object.entries(editors).map(([id, [name, ...children]]) => {
    const place = () => state.sections.findIndex((x) => x.id === id);
    const summary = el('summary', {}, name), hiddenNote = el('span', { className: 'hint', textContent: L(' oculta', ' hidden') });
    summary.append(hiddenNote);
    const shown = el('input', { type: 'checkbox' });
    shown.onchange = () => set('sections', state.sections.map((x) => (x.id === id ? { ...x, on: shown.checked } : x)));
    const move = (by, button) => {
      const next = [...state.sections], i = place();
      [next[i], next[i + by]] = [next[i + by], next[i]];
      set('sections', next);
      (button().disabled ? summary : button()).focus(); // moving it in the page takes the focus away
    };
    const up = iconButton('arrow-up', L('Mover para cima', 'Move up'), () => move(-1, () => up)), down = iconButton('arrow-down', L('Mover para baixo', 'Move down'), () => move(1, () => down));
    const details = el('details', { className: 'row-item', open: unfolded.has(`section-${id}`) }, summary, el('div', { className: 'fields' },
      el('div', { className: 'row-actions' }, el('label', { className: 'check' }, shown, L('Mostrar no README', 'Show in the README')), up, down), ...children));
    details.dataset.section = id;
    details.ontoggle = () => { if (details.open) unfolded.add(`section-${id}`); else unfolded.delete(`section-${id}`); };
    syncs.push(() => {
      const i = place(), { on } = state.sections[i];
      shown.checked = on;
      hiddenNote.hidden = on;
      up.disabled = i === 0;
      down.disabled = i === state.sections.length - 1;
    });
    return [id, details];
  }));
  syncs.push(() => state.sections.forEach(({ id }, i) => { if (box.children[i] !== items[id]) box.insertBefore(items[id], box.children[i] ?? null); }));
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
    readme: { title: L('Títulos', 'Titles'), desc: L('Descrições', 'Descriptions'), kicker: L('Categorias', 'Categories'), metric: L('Destaques e empresas', 'Highlights and companies'), stack: L('Tecnologias e períodos', 'Tech and dates'), accent: L('Botões, marcadores e textura', 'Buttons, markers and texture') },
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

const fromGitHub = () => el('button', { type: 'button', className: 'button', onclick: openGitHub }, icon('github-logo'), L('Trazer do GitHub', 'Bring from GitHub'));
/** Ways to begin that are not a template. */
function starts() {
  const input = el('input', { type: 'file', accept: '.svg,.md', hidden: true });
  input.onchange = () => { if (input.files[0]) openFile(input.files[0]); input.value = ''; };
  const open = el('button', { type: 'button', className: 'button', onclick: () => input.click() }, icon('folder-open'), L('Abrir arquivo', 'Open a file'));
  return el('div', { className: 'starts' }, input, open, ...(['project', 'readme'].includes(state.type) ? [fromGitHub()] : []),
    el('p', { className: 'hint', textContent: L('Abra um SVG ou README.md exportado daqui para continuar de onde parou. Também dá para arrastar o arquivo para a página.', 'Open an SVG or README.md exported from here to pick up where you left off. You can also drag the file onto the page.') }));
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
  const { type } = state, project = type === 'project', timeline = type === 'timeline', stack = type === 'stack', readme = type === 'readme';
  const imagePicker = filePicker(L('Arquivo', 'File'), L('PNG, JPG, WebP, GIF ou SVG, até 500 KB.', 'PNG, JPG, WebP, GIF or SVG, up to 500 KB.'), 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml', useImage);
  imagePicker.querySelector('input').dataset.field = 'image';
  const removeImage = el('button', { type: 'button', className: 'button', textContent: L('Remover imagem', 'Remove image'), onclick: () => replaceCard({ ...state, image: '' }, L('Imagem removida.', 'Image removed.')) });
  syncs.push(() => { removeImage.hidden = !state.image; });

  $('panel-templates').replaceChildren(
    head(L('Modelos', 'Templates'), L('Escolha um visual. Seu texto não muda, e todos os cards ficam combinando.', 'Pick a look. Your text stays the same, and all the cards match each other.')),
    starts(),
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

  const heading = type === 'timeline' || type === 'stack' ? control('title', L('Título do card', 'Card title')) : null;
  const entryList = () => rowList('items', {
    columns: [['role', L('Cargo', 'Role')], ['org', L('Empresa ou instituição', 'Company or institution')], ['date', L('Período', 'Dates')], ['desc', L('Descrição', 'Description'), '', 2], ['figure', L('Constelação', 'Constellation'), L('Só no mapa de constelações: carina, auriga, gemini, orion, cassiopeia ou dipper.', 'Only for the constellation map: carina, auriga, gemini, orion, cassiopeia or dipper.')]],
    headline: 'role', untitled: L('Experiência sem cargo', 'Experience without a role'), add: L('Adicionar experiência', 'Add experience'), removed: L('Experiência removida.', 'Experience removed.'),
  });
  const categoryList = (allOpen) => rowList('groups', {
    columns: [['name', L('Nome', 'Name')], ['techs', L('Tecnologias', 'Tech'), L('Separe com vírgula.', 'Separate with commas.'), 2]],
    headline: 'name', untitled: L('Categoria sem nome', 'Category without a name'), add: L('Adicionar categoria', 'Add category'), removed: L('Categoria removida.', 'Category removed.'), allOpen,
  });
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
    timeline: () => [fields(heading), group(L('Experiências', 'Experience'), entryList())],
    stack: () => [fields(heading), group(L('Categorias', 'Categories'), categoryList(true))],
    readme: () => [sectionList({
      banner: [L('Topo', 'Top'), control('title', L('Nome', 'Name')), control('desc', L('O que você faz', 'What you do'), { rows: 2 })],
      links: [L('Botões de link', 'Link buttons'), rowList('links', {
        columns: [['label', L('Texto', 'Text')], ['url', L('Endereço', 'Address'), L('https:// ou mailto: para e-mail', 'https:// or mailto: for email')]],
        headline: 'label', untitled: L('Botão sem texto', 'Button without text'), add: L('Adicionar botão', 'Add button'), removed: L('Botão removido.', 'Button removed.'),
      })],
      metrics: [L('Números', 'Numbers'), rowList('metrics', {
        columns: [['value', L('Número', 'Number')], ['label', L('O que ele conta', 'What it counts')]],
        headline: 'value', untitled: L('Sem número', 'No number'), add: L('Adicionar número', 'Add number'), removed: L('Número removido.', 'Number removed.'),
      })],
      about: [L('Sobre', 'About'), control('about', L('Texto', 'Text'), { rows: 4 })],
      projects: [L('Projetos', 'Projects'), control('projectsTitle', L('Título da seção', 'Section title')), fromGitHub(),
        rowList('projects', {
          columns: [['title', L('Título', 'Title')], ['desc', L('Descrição', 'Description'), '', 3], ['kicker', L('Categoria', 'Category')], ['metric', L('Destaque', 'Highlight')], ['stack', L('Tecnologias', 'Tech')], ['cta', L('Texto do botão', 'Button text')], ['url', L('Link', 'Link'), L('Comece com https://', 'Start with https://')]],
          headline: 'title', untitled: L('Projeto sem título', 'Project without a title'), add: L('Adicionar projeto', 'Add project'), removed: L('Projeto removido.', 'Project removed.'),
        }),
        control('perRow', L('Projetos por linha', 'Projects per row'), { names: { 1: '1', 2: '2', 3: '3' } }),
        control('shown', L('Projetos sempre visíveis', 'Projects always visible')),
        control('moreTitle', L('Título da parte recolhida', 'Title of the folded part'), { when: (s) => s.projects.length > s.shown, hint: L('Os outros projetos abrem ao clicar aqui.', 'The other projects open with a click here.') })],
      timeline: [L('Trajetória', 'Timeline'), control('timelineTitle', L('Título da seção', 'Section title')), entryList()],
      stack: ['Stack', control('stackTitle', L('Título da seção', 'Section title')), categoryList()],
      text: [L('Texto livre', 'Free text'), control('markdown', 'Markdown', { rows: 6, hint: L('Vai para o README como está. A prévia mostra sem formatar.', 'Goes into the README as it is. The preview shows it unformatted.') })],
      contact: [L('Contato', 'Contact'), control('contact', L('Frase final', 'Closing line'), { hint: L('Os botões de link aparecem de novo logo abaixo.', 'The link buttons show up again right below.') })],
    })],
  }[type];
  $('panel-content').replaceChildren(
    head(L('Conteúdo', 'Content'), L('Clique ou toque em um texto da prévia para editá-lo aqui. Campo vazio sai do card.', 'Click or tap any text in the preview to edit it here. An empty field leaves the card.')),
    ...content(),
    ...(readme ? [] : [group(L('Link e acessibilidade', 'Link and accessibility'),
      control('url', L('Link do card', 'Card link'), { hint: L('O card inteiro abre este endereço. Comece com https://', 'The whole card opens this address. Start with https://') }),
      control('alt', L('Texto alternativo', 'Alt text'), { hint: L('Lido por leitores de tela. Vazio, é montado com o texto do card.', 'Read by screen readers. When empty, it is made from the card text.') }))]),
  );

  // each tab opens with what most people change; the rest waits under "more options"
  const more = L('Mais opções', 'More options');
  $('panel-layout').replaceChildren(...[
    head('Layout', readme ? L('Vale para todos os cards do README.', 'Applies to every card in the README.') : L('O card cresce sozinho se o texto não couber.', 'The card grows by itself when the text does not fit.')),
    fields(
      !readme && control('width', L('Largura', 'Width')),
      (project || readme) && control('align', L('Alinhamento', 'Alignment'), { names: { left: L('Esquerda', 'Left'), center: L('Centro', 'Center') } }),
      !readme && control('pad', L('Margem interna', 'Padding')),
      (timeline || stack) && control('itemGap', timeline ? L('Espaço entre experiências', 'Space between entries') : L('Espaço entre categorias', 'Space between categories'))),
    (timeline || readme) && group(L('Linha do tempo', 'Timeline'),
      control('flow', L('Direção', 'Direction'), { names: { down: L('Lista', 'List'), across: L('Rota com planetas', 'Route with planets'), stars: L('Mapa de constelações', 'Constellation map') } }),
      control('marker', L('Marcador', 'Marker'), { names: { dot: L('Ponto', 'Dot'), ring: L('Anel', 'Ring'), square: L('Quadrado', 'Square'), diamond: L('Losango', 'Diamond'), number: L('Número', 'Number'), none: L('Só a linha', 'Line only') } }),
      control('dateSide', L('Período', 'Dates'), { names: { right: L('À direita', 'On the right'), under: L('Abaixo', 'Below') } }),
      control('itemBox', L('Caixa em cada experiência', 'Box around each entry'))),
    (stack || readme) && group(readme ? 'Stack' : L('Tecnologias', 'Tech'),
      control('stackStyle', L('Estilo', 'Style'), { names: { text: L('Texto', 'Text'), outline: L('Contorno', 'Outline'), tint: L('Suave', 'Tint'), solid: L('Cheia', 'Solid'), stars: L('Mapa de estrelas', 'Star map'), worlds: L('Um astro por categoria', 'A world for each category') } }),
      control('labelSide', L('Nome da categoria', 'Category name'), { names: { left: L('Ao lado', 'Beside'), top: L('Acima', 'Above') } })),
    group(L('Moldura', 'Frame'),
      control('radius', L('Cantos', 'Corners')),
      control('bar', L('Faixa de cor', 'Color bar'), { names: { none: L('Sem', 'None'), left: L('Lado', 'Side'), top: L('Topo', 'Top'), bottom: L('Base', 'Base') } }),
      control('windowBar', L('Barra de janela no topo', 'Window bar on top'))),
    (project || readme) && group(readme ? L('Botão dos projetos', 'Project button') : L('Botão', 'Button'),
      control('ctaStyle', L('Estilo', 'Style'), { names: { outline: L('Contorno', 'Outline'), solid: L('Preenchido', 'Filled') } }),
      control('ctaPos', L('Posição', 'Position'), { when: (s) => (readme || hasButton(s)) && s.align === 'left', names: { top: L('Em cima', 'Top'), bottom: L('Embaixo', 'Bottom') } })),
    fold('layout', more,
      !readme && control('height', L('Altura mínima', 'Minimum height')),
      !readme && control('gap', L('Espaço entre textos', 'Text spacing'), { when: (s) => s.type !== 'stack' || s.labelSide === 'top' }),
      control('borderWidth', L('Espessura da borda', 'Border width')),
      control('borderStyle', L('Estilo da borda', 'Border style'), { when: (s) => s.borderWidth > 0, names: { solid: L('Neutra', 'Neutral'), accent: L('Cor', 'Color'), gradient: L('Degradê', 'Gradient'), dashed: L('Tracejada', 'Dashed') } }),
      control('barSize', L('Espessura da faixa de cor', 'Color bar thickness'), { when: (s) => s.bar !== 'none' }),
      (project || readme) && control('ctaRadius', L('Cantos do botão', 'Button corners'), { when: (s) => readme || hasButton(s) }),
      (stack || readme) && control('chipRadius', L('Cantos das etiquetas', 'Tag corners'), { when: (s) => ['outline', 'tint', 'solid'].includes(s.stackStyle) }),
      (timeline || stack) && control('underline', L('Traço abaixo do título', 'Line under the title'))),
  ].filter(Boolean));

  const spaceHint = el('p', { className: 'hint', textContent: L('O desenho se move quando o card tem animação. Escolha uma em Animação.', 'The picture moves when the card has an animation. Pick one under Motion.') });
  syncs.push(() => { spaceHint.hidden = state.space === 'none' || animated(state); });
  $('panel-colors').replaceChildren(
    head(L('Cores', 'Colors'), L('Cada tema do GitHub tem as próprias cores.', 'Each GitHub theme has its own colors.')),
    paletteGrid(),
    group(L('Fundo', 'Background'),
      control('fill', L('Preenchimento', 'Fill'), { names: { solid: L('Cor única', 'Solid'), gradient: L('Degradê', 'Gradient'), none: L('Sem fundo', 'None') } }),
      control('angle', L('Ângulo do degradê', 'Gradient angle'), { when: (s) => s.fill === 'gradient' }),
      control('pattern', L('Textura', 'Texture'), { names: { none: L('Sem textura', 'None'), glow: L('Brilho', 'Glow'), aurora: L('Aurora, duas luzes', 'Aurora, two lights'), dots: L('Pontos', 'Dots'), grid: L('Grade', 'Grid'), lines: L('Listras', 'Stripes'), waves: L('Ondas', 'Waves'), plus: L('Cruzes', 'Crosses'), stars: L('Estrelas', 'Stars') } }),
      control('patternOpacity', L('Força da textura', 'Texture strength'), { when: (s) => s.pattern !== 'none' }),
      control('space', L('Espaço', 'Space'), { names: { none: L('Sem desenho', 'None'), star: L('Estrela brilhante', 'Shining star'), blackhole: L('Buraco negro', 'Black hole'), planet: L('Planeta com luas', 'Planet with moons'), rings: L('Planeta com anéis', 'Ringed planet'), system: L('Sistema solar', 'Solar system'), moon: L('Fases da lua', 'Phases of the moon'), eclipse: L('Eclipse', 'Eclipse'), pulsar: L('Pulsar', 'Pulsar'), supernova: L('Supernova', 'Supernova'), binary: L('Duas estrelas', 'Two stars'), galaxy: L('Galáxia', 'Galaxy'), constellation: L('Constelação', 'Constellation'), comet: L('Cometa', 'Comet'), meteors: L('Chuva de meteoros', 'Meteor shower'), satellite: L('Satélite', 'Satellite') } }),
      spaceHint),
    fold('colors', L('Ajustar cada cor', 'Adjust each color'), colorTable()),
  );

  const [textSize, ...otherSizes] = {
    project: () => [['descSize', L('Tamanho da descrição', 'Description size')], ['kickerSize', L('Tamanho da categoria', 'Category size')], ['metricSize', L('Tamanho do destaque', 'Highlight size')], ['stackSize', L('Tamanho das tecnologias', 'Tech size')], ['ctaSize', L('Tamanho do botão', 'Button size')]],
    timeline: () => [['itemSize', L('Tamanho do cargo', 'Role size')], ['metricSize', L('Tamanho da empresa', 'Company size')], ['descSize', L('Tamanho da descrição', 'Description size')], ['stackSize', L('Tamanho do período', 'Dates size')]],
    stack: () => [['descSize', L('Tamanho das tecnologias', 'Tech size')], ['kickerSize', L('Tamanho da categoria', 'Category size')]],
    readme: () => [],
  }[type]().map(([k, label]) => control(k, label));
  $('panel-type').replaceChildren(
    head(L('Letras', 'Type'), L('O texto vira desenho no arquivo, então aparece igual em todo lugar.', 'Text becomes shapes in the file, so it looks the same everywhere.')),
    fields(
      control('titleFont', L('Fonte do título', 'Title font'), { names: fontNames }),
      control('titleWeight', L('Peso do título', 'Title weight'), { names: weights }),
      !readme && control('titleSize', L('Tamanho do título', 'Title size')),
      control('bodyFont', L('Fonte do texto', 'Body font'), { names: fontNames }),
      textSize),
    fold('type', more,
      ...otherSizes,
      control('bodyWeight', L('Peso do texto', 'Body weight'), { names: weights }),
      !readme && control('lineHeight', L('Altura da linha', 'Line height')),
      !timeline && control('kickerUpper', L('Categoria em maiúsculas', 'Category in capital letters')),
      !timeline && control('kickerSpacing', L('Espaço entre letras da categoria', 'Category letter spacing')),
      filePicker(L('Usar sua fonte', 'Use your own font'), L('TTF, OTF ou WOFF. Fica só no seu navegador.', 'TTF, OTF or WOFF. It stays in your browser.'), '.ttf,.otf,.woff', useFont)),
  );

  const own = el('button', { type: 'button', className: 'button primary', onclick: () => { Object.assign(state, animate(state)); update(); } });
  const off = el('button', { type: 'button', className: 'button', textContent: L('Tirar a animação', 'Remove the animation'), onclick: () => { Object.assign(state, { textMotion: 'none', cardMotion: 'none' }); update(); own.focus(); } });
  const lessMotion = el('p', { className: 'hint', textContent: L('Seu sistema pede menos movimento, então a prévia fica parada.', 'Your system asks for less motion, so the preview stays still.') });
  syncs.push(() => {
    const t = closestTemplate(state);
    own.textContent = L(`Usar a animação do modelo ${t.pt}`, `Use the ${t.en} animation`);
    own.hidden = state.textMotion === t.motion[0] && state.cardMotion === t.motion[1];
    off.hidden = !animated(state);
    lessMotion.hidden = !calm.matches;
  });
  const loop = control('motionLoop', L('Repetir sem parar', 'Keep repeating'));
  const loopHint = el('span', { className: 'hint', id: 'hint-loop', textContent: L('Só o card repete, o texto entra uma vez. Sem repetir, tudo para em até 5 segundos e a leitura fica mais calma.', 'Only the card repeats; the text comes in once. Without it everything stops within 5 seconds, which is calmer to read.') });
  loop.querySelector('input').setAttribute('aria-describedby', loopHint.id);
  const loopField = el('div', { className: 'field' }, loop, loopHint);
  syncs.push(() => { loopField.hidden = PLAYS_ONCE.includes(state.cardMotion) && (state.space === 'none' || !animated(state)); });
  $('panel-motion').replaceChildren(
    head(L('Animação', 'Motion'), L('Opcional. Cada modelo tem a sua, e dá para misturar. Quem prefere menos movimento vê o card parado.', 'Optional. Each template has its own, and you can mix them. People who prefer less motion see a still card.')),
    fields(
      own,
      control('textMotion', L('Texto', 'Text'), { names: { none: L('Sem animação', 'None'), fade: L('Surge', 'Fade in'), rise: L('Sobe', 'Rise'), slide: L('Entra pelo lado', 'Slide in'), wipe: L('Escrito da esquerda para a direita', 'Written left to right'), focus: L('Entra em foco', 'Come into focus'), letters: L('Letra por letra', 'Letter by letter'), type: L('Digitado, com cursor', 'Typed, with a cursor'), draw: L('Contorno desenhado', 'Drawn outline'), flicker: L('Letreiro acendendo', 'Sign switching on'), wave: L('Onda', 'Wave') } }),
      control('cardMotion', 'Card', { names: { none: L('Sem animação', 'None'), trace: L('Borda desenhada', 'Drawn border'), scan: L('Linha de varredura', 'Scan line'), breathe: L('Luz que respira', 'Breathing light'), ripple: L('Anéis que se abrem', 'Opening rings'), spark: L('Faísca na lateral', 'Spark on the side'), sheen: L('Reflexo que passa', 'Passing sheen'), pop: L('Salta para dentro', 'Pop in'), line: L('Linha na base', 'Line at the bottom'), load: L('Carregamento', 'Loading bar'), twinkle: L('Estrelas piscando', 'Twinkling stars'), orbit: L('Luzes na borda', 'Lights around the border'), guides: L('Linhas de projeto', 'Construction lines'), sun: L('Sol nascendo', 'Rising sun'), curtain: L('Cortina de cor', 'Color curtain'), doodle: L('Sublinhado à mão', 'Hand-drawn underline'), tide: L('Ondas na base', 'Waves at the bottom') } }),
      loopField,
      lessMotion,
      off),
  );

  $('export-fields').replaceChildren(
    el('div', { className: 'pair' }, ...[control('folder', L('Pasta no repositório', 'Folder in the repository')), !readme && control('file', L('Nome do arquivo', 'File name'))].filter(Boolean)),
    readme ? '' : control('readmeWidth', L('Largura no README', 'Width in the README'), { names: { auto: 'Original', '100%': L('Linha toda', 'Full row'), '49%': L('2 por linha', '2 per row'), '32%': L('3 por linha', '3 per row') } }),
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
  setView(narrow.matches || state.type === 'readme' ? 'dark' : 'both'); // a README is long: one at a time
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
/** Click a text in a picture to edit it. Pointer shortcut only: with a keyboard, the form itself reaches every field. */
function clickable(img, spot, getCard, toField) {
  const nearest = (e) => {
    const card = getCard();
    if (!card) return null;
    const box = img.getBoundingClientRect(), scale = box.width / card.width, x = (e.clientX - box.left) / scale, y = (e.clientY - box.top) / scale;
    const away = (a) => Math.hypot(Math.max(a.x - x, 0, x - a.x - a.w), Math.max(a.y - y, 0, y - a.y - a.h)) * scale;
    const best = card.areas.reduce((a, b) => (a && away(a) <= away(b) ? a : b), null);
    return best && away(best) <= 14 ? best : null;
  };
  img.onpointermove = (e) => {
    const a = e.pointerType === 'mouse' ? nearest(e) : null;
    spot.hidden = !a;
    img.style.cursor = a ? 'pointer' : '';
    if (!a) return;
    const { width, height } = getCard(), pct = (n, of) => `${n / of * 100}%`;
    Object.assign(spot.style, { left: pct(a.x - 4, width), top: pct(a.y - 2, height), width: pct(a.w + 8, width), height: pct(a.h + 4, height) });
  };
  img.onpointerleave = () => { spot.hidden = true; };
  img.onclick = (e) => { const a = nearest(e); if (a) goTo(toField(a.field)); };
}
for (const t of THEMES) clickable($(`preview-${t}`), $(`preview-${t}`).nextElementSibling, () => cards?.[t], (field) => field);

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
  (document.querySelector('dialog[open]') ?? document.body).append(box);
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

// The preview plays when the movement itself changes or on request. While anything else is edited it shows the
// finished card, so typing never makes the text leave and come back.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const animated = (o) => o.textMotion !== 'none' || o.cardMotion !== 'none';
let playNext = false, lastMotion = '';
$('play').onclick = () => { playNext = true; update(); };
calm.onchange = () => update();

async function update() {
  const mine = ++run;
  syncs.forEach((s) => s());
  record();
  const motion = JSON.stringify([state.type, state.textMotion, state.cardMotion, state.motionLoop, state.space]);
  if (motion !== lastMotion) playNext = true;
  lastMotion = motion;
  $('play').hidden = !animated(state) || calm.matches;
  $('undo').disabled = !past.length;
  $('redo').disabled = !future.length;
  saved[state.type] = state;
  showSaved(store.set('cards', JSON.stringify(saved)) && store.set('type', state.type));
  for (const radio of document.querySelectorAll('[name=card-type]')) radio.checked = radio.value === state.type;
  document.body.dataset.type = state.type;
  const readme = state.type === 'readme';
  if (readme && zoomed()) $('zoom').click();
  if (!readme) $('code').textContent = readmeCode(state);
  const where = state.folder.trim() ? L(`na pasta "${state.folder}"`, `in the "${state.folder}" folder`) : L('na raiz', 'at the root');
  $('howto').textContent = L(`Coloque ${fileName('dark', 'svg')} e ${fileName('light', 'svg')} ${where} do repositório. O GitHub escolhe um deles conforme o tema de quem lê.`,
    `Put ${fileName('dark', 'svg')} and ${fileName('light', 'svg')} ${where} of your repository. GitHub picks one to match the reader's theme.`);
  try { await loadFontsFor(state); } catch {
    toast(L('Uma fonte não carregou. Verifique a conexão e mude qualquer opção para tentar de novo.', 'A font did not load. Check your connection and change any option to try again.'));
    return;
  }
  if (mine !== run) return; // a newer change is already rendering
  if (readme) return drawReadme(mine);
  parts = null;
  const shown = playNext ? state : still(state);
  playNext = false;
  cards = Object.fromEntries(THEMES.map((t) => [t, renderCard(shown, t, getFont)]));
  for (const t of THEMES) {
    show($(`preview-${t}`), cards[t]);
    $(`preview-${t}`).alt = L(`Card no tema ${t === 'dark' ? 'escuro' : 'claro'}`, `Card in the ${t} theme`);
  }
  $('size').textContent = `${cards.dark.width} × ${cards.dark.height} px`;
  showWarnings(cards.dark.missing, state.url.trim() && !isLink(state.url) ? ['url'] : []);
  fitZoom();
  renderThumbs();
}

// whole README --------------------------------------------------------------
let parts = null, pictures = new Map(), moreOpen = false;
async function drawReadme(mine) {
  cards = null;
  parts = readmeParts(state, getFont);
  const play = playNext;
  playNext = false;
  const kept = new Map(), missing = new Set(), loading = [];
  /** A picture that did not change keeps its element, so typing redraws only one. */
  const picture = (t, id, piece) => {
    const key = JSON.stringify([t, id, piece.o]);
    let p = play && animated(piece.o) ? kept.get(key) : pictures.get(key);
    if (!p) {
      const img = el('img'), spot = el('span', { className: 'spot', hidden: true }), made = { card: renderCard(play ? piece.o : still(piece.o), t, getFont), box: el('span', { className: 'card' }, img, spot) };
      p = made;
      show(img, p.card);
      img.alt = altText(piece.o);
      clickable(img, spot, () => made.card, (field) => made.field(field));
      loading.push(img.decode().catch(() => {}));
    }
    p.field = piece.field;
    p.box.style.width = piece.size.width ?? '';
    for (const ch of p.card.missing) missing.add(ch);
    kept.set(key, p);
    return p.box;
  };
  const docs = THEMES.map((t) => parts.map((part) => {
    const row = (pieces) => el('div', { className: 'pictures' }, ...pieces.map((piece) => picture(t, part.id, piece)));
    const section = el('div', { className: 'part' }, ...(part.rows ?? []).map(row));
    section.dataset.part = part.id;
    if (part.text) section.append(el('p', { className: 'markdown', textContent: part.text }));
    if (part.more) {
      const more = el('details', { open: moreOpen }, el('summary', { textContent: part.more.title }), row(part.more.pieces));
      more.ontoggle = () => { moreOpen = more.open; };
      section.append(more);
    }
    return section;
  }));
  await Promise.all(loading);
  if (mine !== run) return;
  pictures = kept;
  for (const [i, t] of THEMES.entries()) {
    $(`doc-${t}`).replaceChildren(...(docs[i].length ? docs[i] : [el('p', { className: 'markdown', textContent: L('Preencha uma seção em Conteúdo para começar.', 'Fill in a section under Content to start.') })]));
  }
  $('code').textContent = readmeMarkdown(parts, state);
  const n = readmePieces(parts).length;
  $('size').textContent = `${n} ${n === 1 ? L('imagem', 'picture') : L('imagens', 'pictures')}`;
  // a project may go without a link, but a button with no address does nothing
  const badLinks = readmePieces(parts).filter((p) => (p.o.url.trim() || p.field('url').startsWith('links.')) && !isLink(p.o.url)).map((p) => p.field('url'));
  showWarnings([...missing], badLinks);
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
const forThumb = (o) => (o.type === 'project' ? o : o.type === 'readme' ? projectOptions({ ...o, perRow: '2' }, o.projects[0] ?? EXAMPLES.project()) : { ...o, width: 420, items: o.items.slice(0, 2), groups: o.groups.slice(0, 3) });

function renderThumbs() {
  if (current?.id !== 'tab-templates') return;
  for (const [t, img] of thumbs) {
    if (!onScreen.has(img)) continue;
    const card = forThumb(applyTemplate(state, t));
    loadFontsFor(card).then(() => show(img, renderCard(still(card), 'dark', getFont)), () => { /* the main preview reports font errors */ });
  }
}

let lastProblems = null;
/** Each problem is told under the preview, with a way to reach it, and again beside the field that fixes it. */
function showWarnings(missing, badLinks) {
  lastProblems = [missing, badLinks];
  const out = [], notes = new Map(); // notes: field name => message
  const warn = (field, text) => out.push({ field, text });
  if (missing.length) {
    const names = [...document.querySelectorAll('#panel-content [data-field]')].filter((i) => i.matches('textarea, [type=text]') && i.dataset.field !== 'alt' && missing.some((ch) => i.value.includes(ch))).map((i) => i.dataset.field);
    for (const n of names) notes.set(n, L('Há um símbolo que as fontes não têm.', 'There is a symbol the fonts do not have.'));
    warn(names[0], L(`As fontes não têm: ${missing.join(' ')}. Para emoji ou símbolo, use uma imagem.`, `The fonts do not have: ${missing.join(' ')}. For emoji or symbols, use an image.`));
  }
  const lost = customFont ? [] : ['titleFont', 'bodyFont'].filter((k) => state[k] === 'custom');
  for (const k of lost) notes.set(k, L('Envie a fonte de novo ou escolha outra.', 'Upload the font again or pick another one.'));
  if (lost.length) warn(lost[0], L('Este card usava uma fonte enviada. Envie de novo em Letras.', 'This card used an uploaded font. Upload it again under Type.'));
  for (const name of badLinks) {
    const input = findField(name);
    if (input === document.activeElement && input.ariaInvalid !== 'true') continue; // still being typed: not wrong yet
    notes.set(name, L('Comece com https:// (ou mailto: para e-mail) e não use espaços.', 'Start with https:// (or mailto: for email) and use no spaces.'));
    const of = name === 'url' ? '' : state[name.split('.')[0]][name.split('.')[1]];
    warn(name, of ? L(`O link de "${of.title ?? of.label}" precisa começar com https:// ou mailto:.`, `The link of "${of.title ?? of.label}" must start with https:// or mailto:.`)
      : L('O link do card precisa começar com https:// e não ter espaços.', 'The card link must start with https:// and have no spaces.'));
  }
  const names = {
    project: { title: L('título', 'title'), desc: L('descrição', 'description'), kicker: L('categoria', 'category'), metric: L('destaque', 'highlight'), stack: L('tecnologias', 'tech') },
    timeline: { title: L('título e cargos', 'title and roles'), metric: L('empresa', 'company'), stack: L('período', 'dates'), desc: L('descrição', 'description') },
    stack: { title: L('título e tecnologias', 'title and tech'), kicker: L('categorias', 'categories') },
    readme: { title: L('títulos', 'titles'), desc: L('descrições', 'descriptions'), kicker: L('categorias', 'categories'), metric: L('destaques e empresas', 'highlights and companies'), stack: L('tecnologias e períodos', 'tech and dates') },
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
  const { svg, width, height } = renderCard(still(state), theme, getFont), img = new Image();
  img.src = dataUrl(svg);
  await img.decode();
  const canvas = el('canvas', { width: width * 3, height: height * 3 });
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  canvas.toBlob((b) => { download(fileName(theme, 'png'), b); toast(L('PNG baixado.', 'PNG downloaded.')); });
}

$('open-export').onclick = () => $('export').showModal();
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('.dialog-head button').onclick = () => dialog.close();
  dialog.onclick = (e) => { if (e.target === dialog) dialog.close(); }; // backdrop
  dialog.onclose = () => document.body.append($('toast'));
}
$('copy').onclick = () => copy($('code').textContent, L('Código copiado.', 'Code copied.'));
$('svg').onclick = () => {
  if (!cards) return;
  for (const t of THEMES) download(fileName(t, 'svg'), new Blob([renderCard(state, t, getFont).svg], { type: 'image/svg+xml' }));
  toast(L('SVGs baixados.', 'SVGs downloaded.'));
};
$('zip').onclick = () => {
  if (!parts) return;
  download('readme.zip', zip(readmeFiles(parts, getFont, state)));
  toast(L('Pacote baixado.', 'Package downloaded.'));
};
$('png-dark').onclick = () => png('dark');
$('png-light').onclick = () => png('light');
$('share').onclick = () => {
  copy(`${location.origin}${location.pathname}#c=${encodeURIComponent(JSON.stringify(changes(state)))}`, state.image ? L('Link copiado, sem a imagem.', 'Link copied, without the image.') : L('Link copiado.', 'Link copied.'));
};
$('lang').onclick = () => { lang = lang === 'pt' ? 'en' : 'pt'; store.set('lang', lang); $('find-status').textContent = ''; translatePage(); buildPanels(); update(); };
$('undo').onclick = () => travel(past, future);
$('redo').onclick = () => travel(future, past);
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (!(e.ctrlKey || e.metaKey) || e.altKey || (k !== 'z' && k !== 'y')) return;
  e.preventDefault(); // the browser's own undo only knows about one text field
  if (k === 'y' || e.shiftKey) travel(future, past); else travel(past, future);
});
// the link is checked when the person leaves the field
document.querySelector('.panels').addEventListener('focusout', (e) => { if (e.target.dataset.field?.endsWith('url')) setTimeout(() => lastProblems && showWarnings(...lastProblems)); });
// and the README preview follows the section being edited
document.querySelector('.panels').addEventListener('focusin', (e) => {
  const id = e.target.closest('[data-section]')?.dataset.section;
  if (!id) return;
  // only the preview moves: scrollIntoView would also move the page, away from the field on a phone
  for (const part of document.querySelectorAll(`[data-part="${id}"]`)) if (part.offsetParent) {
    const view = narrow.matches ? part.closest('.readme > div') : document.querySelector('.stage'), a = part.getBoundingClientRect(), b = view.getBoundingClientRect();
    if (a.top < b.top || a.bottom > b.bottom) view.scrollTop += a.top - b.top - 12;
  }
});
document.querySelector('.panels').onsubmit = (e) => e.preventDefault();
$('card-type').onchange = (e) => switchType(e.target.value);
window.addEventListener('hashchange', openShared);

// a file dropped anywhere opens, except on a field that takes files itself
const dropping = (e) => e.dataTransfer?.types.includes('Files') && !e.target.closest?.('input[type=file]') && !document.querySelector('dialog[open]');
window.addEventListener('dragover', (e) => { const on = dropping(e); document.body.classList.toggle('dropping', on); if (on) e.preventDefault(); });
window.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dropping'); });
window.addEventListener('drop', (e) => {
  document.body.classList.remove('dropping');
  if (!dropping(e)) return;
  e.preventDefault();
  if (e.dataTransfer.files[0]) openFile(e.dataTransfer.files[0]);
});

// GitHub ---------------------------------------------------------------------
let profile = null;
const picked = () => [...$('repos').querySelectorAll('input:checked')].map((input) => profile.repos[input.value]);
function openGitHub() {
  if (profile) showRepos(); // the choice is one project or many, depending on what is being made
  $('github').showModal();
}
function countPicked() {
  const n = picked().length, { max } = FIELDS.projects;
  $('bring').disabled = !n || n > max;
  $('bring').textContent = state.type !== 'readme' ? L('Usar este projeto', 'Use this project') : n > max ? L(`Escolha até ${max}`, `Pick up to ${max}`) : L(`Trazer ${n} ${n === 1 ? 'projeto' : 'projetos'}`, `Bring ${n} ${n === 1 ? 'project' : 'projects'}`);
}
function showRepos() {
  const many = state.type === 'readme';
  $('repos').replaceChildren(...profile.repos.map((r, i) => {
    const p = repoProject(r, L), input = el('input', { type: many ? 'checkbox' : 'radio', name: 'repo', value: i, checked: many ? i < 6 : i === 0 });
    return el('li', {}, el('label', {}, input, el('span', {}, el('b', { textContent: r.name }), ...[p.desc, p.stack].filter(Boolean).map((textContent) => el('span', { className: 'hint', textContent })))));
  }));
  $('with-top').checked = state.title === EXAMPLES.readme().title; // a name already written stays, unless asked
  $('found').hidden = !profile.repos.length;
  countPicked();
}
$('repos').onchange = countPicked;
$('find').onsubmit = async (e) => {
  e.preventDefault();
  const say = (text) => { $('find-status').textContent = text; }, name = userName($('username').value), go = $('find').querySelector('button');
  $('found').hidden = true;
  if (!name) { $('username').focus(); return say(L('Digite um nome de usuário do GitHub, como torvalds.', 'Type a GitHub username, such as torvalds.')); }
  go.disabled = true;
  say(L('Buscando…', 'Searching…'));
  try {
    profile = await findProfile(name);
    const n = profile.repos.length;
    say(n ? L(`${n} ${n === 1 ? 'projeto público' : 'projetos públicos'}, sem contar forks.`, `${n} public ${n === 1 ? 'project' : 'projects'}, not counting forks.`) : L('Esse usuário não tem projetos públicos próprios.', 'This user has no public projects of their own.'));
    showRepos();
  } catch ({ message }) {
    say({ missing: L(`Não existe o usuário "${name}" no GitHub.`, `There is no user "${name}" on GitHub.`), limit: L('O GitHub limita as buscas por hora. Tente de novo mais tarde.', 'GitHub limits searches per hour. Try again later.') }[message]
      ?? L('Não deu para falar com o GitHub. Verifique a conexão e tente de novo.', 'Could not reach GitHub. Check your connection and try again.'));
  }
  go.disabled = false;
};
$('bring').onclick = () => {
  const repos = picked(), readme = state.type === 'readme';
  $('github').close();
  const next = readme ? { projects: repos.map((r) => repoProject(r, L)), ...($('with-top').checked ? profileTop(profile.user) : {}) } : { ...repoProject(repos[0], L), file: slug(repos[0].name) };
  replaceCard(sanitize({ ...state, ...next }), readme && repos.length > 1 ? L('Projetos trazidos. Ajuste os textos em Conteúdo.', 'Projects added. Adjust the text under Content.') : L('Projeto trazido. Ajuste o texto em Conteúdo.', 'Project added. Adjust the text under Content.'));
};

translatePage();
buildPanels();
fitScreen();
selectTab(tabs.find((t) => t.id === store.get('tab')) ?? tabs[0]);
update();
openShared();
