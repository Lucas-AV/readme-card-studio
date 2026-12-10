// Something from space drawn in the corner of a card, under the text. It is a picture on its own; it moves only when
// the card has movement, and adds to whatever the card does, so "pop" can bring in a card whose planet keeps turning.
// Like in motion.js, the attributes hold the finished picture and every turn ends where it started.

export const SPACES = ['none', 'star', 'blackhole', 'planet', 'rings', 'system', 'moon', 'eclipse', 'pulsar', 'supernova', 'binary', 'galaxy', 'constellation', 'comet', 'meteors', 'satellite'];

const n2 = (n) => Math.round(n * 100) / 100;
const ONCE = 4.6; // seconds of a card that does not repeat: under five, the limit for movement a reader cannot pause
/** The same color at another lightness (0 to 1), turned a few degrees. Mixing with white or black would make it dull. */
function tone(hex, l, turn = 0) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), d = hi - Math.min(r, g, b), mid = hi - d / 2;
  const h = (d && (hi === r ? (g - b) / d : hi === g ? (b - r) / d + 2 : (r - g) / d + 4)) * 60 + turn, a = (d && d / (1 - Math.abs(2 * mid - 1))) * Math.min(l, 1 - l);
  return '#' + [0, 8, 4].map((n) => { const k = (n + h / 30 + 24) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }).join('');
}
const SINE = 'cubic-bezier(.37,0,.63,1)';
// between the lines of text, so a star never looks like a full stop
const SKY = [[.42, .04, 1], [.2, .965, .8], [.31, .05, .9], [.46, .95, .7], [.55, .16, .8], [.6, .7, 1], [.67, .3, .8], [.76, .93, 1], [.95, .27, .9], [.98, .6, .8], [.09, .035, .8]];

const FRAMES = {
  turn: 'to{transform:rotate(360deg)}',
  x: 'from{transform:translateX(calc(var(--a)*-1))}to{transform:translateX(var(--a))}',
  y: 'from{transform:translateY(calc(var(--a)*-1))}to{transform:translateY(var(--a))}',
  front: '0%,50%{opacity:1}50.01%,to{opacity:0}',
  blink: 'from{opacity:.75}to{opacity:.15}',
  float: 'from{transform:translate(0,0)}to{transform:translate(5px,-3px)}',
  sweep: 'from{transform:none}to{transform:translate(-13px,9px)}',
  slip: 'from{transform:translate(-1.6px,1.1px)}to{transform:translate(-.2px,.2px)}',
  shine: 'from{transform:none}to{transform:scale(.8)}',
  glow: 'from{opacity:1}to{opacity:.72}',
  wave: '0%{opacity:0;transform:scale(.12)}20%{opacity:.7}to{opacity:0;transform:scale(1)}',
  flow: 'to{stroke-dashoffset:var(--a)}',
  trace: '0%{opacity:0;stroke-dashoffset:1}6%{opacity:1}40%,88%{opacity:1;stroke-dashoffset:0}to{opacity:0;stroke-dashoffset:0}',
  fly: '0%{opacity:0;transform:none}8%,44%{opacity:1}60%,to{opacity:0;transform:translateX(var(--a))}',
};

const WORLDS = ['planet', 'star', 'rings', 'blackhole', 'system', 'binary', 'galaxy', 'moon', 'pulsar', 'eclipse']; // one for each category of a stack
/** Real constellations, for a timeline: stars as [x, y, magnitude] in a box from -1 to 1 (a bright star has a low magnitude), and the lines between them. */
export const FIGURES = {
  carina: { stars: [[1, -.01, -0.7], [.28, -.43, 3.5], [-.04, -.13, 1.9], [-.44, -.21, 2.2], [-.65, .13, 3], [-1, .14, 2.7], [-.77, .43, 3.3], [-.46, .40, 1.7], [-.87, -.07, 3.4]], lines: [[0, 1, 2, 3, 8, 5, 6, 7, 0], [7, 4, 5]] },
  auriga: { stars: [[-.16, -.39, 0.1], [-.38, .17, 1.9], [.13, .50, 2.6], [1, .37, 1.65], [.89, -.24, 2.7], [.09, -.50, 3], [.25, -.36, 3.2], [-1, -.25, 3.7]], lines: [[7, 0, 1, 2, 3, 4, 6, 5, 0], [7, 1]] },
  gemini: { stars: [[-.74, -.76, 1.1], [-.40, -1, 1.6], [.22, .75, 1.9], [.69, .30, 2.9], [.34, -.06, 3], [.86, .35, 3.3], [-.04, 1, 3.35], [-.47, -.05, 3.5], [-.86, -.45, 3.6], [-.61, .44, 3.6], [.43, -.89, 3.6], [-.38, -.58, 3.8], [-.20, .19, 3.8], [-.60, -.59, 4.1], [-.03, -.68, 4.4], [.51, .47, 4.1]], lines: [[1, 14, 4, 3, 5], [14, 10], [4, 15], [0, 13, 7, 12, 2], [7, 9, 6], [13, 8], [13, 11, 14]] },
  orion: { stars: [[.54, -.83, 0.5], [.77, -.07, 1.6], [.07, .06, 2.2], [-.07, 0, 1.7], [-.18, -.07, 1.8], [-1, .11, 2.1], [-.49, .83, 0.1], [1, -.46, 3.4]], lines: [[0, 7, 1, 2, 6, 5, 4, 0], [2, 3, 4]] },
  cassiopeia: { stars: [[-1, -.62, 3.4], [-.55, .02, 2.7], [.02, -.04, 2.2], [.39, .62, 2.2], [1, .12, 2.3]], lines: [[0, 1, 2, 3, 4]] },
  dipper: { stars: [[.85, -.48, 1.8], [1, -.07, 2.4], [.45, .27, 2.4], [.19, .02, 3.3], [-.25, .08, 1.8], [-.60, .12, 2.2], [-1, .48, 1.9]], lines: [[3, 0, 1, 2, 3, 4, 5, 6]] },
};
const FULL = ['comet']; // its tail runs along the whole card instead of staying in the corner
const scale = (W, H) => Math.min(W * .1 + 23, W * .17, H * .31, 100) / 50;

/** How much width a paragraph gives up so it does not run over the picture. A narrow card has none to spare: there the picture sits below. */
export function spaceRoom(o) {
  const room = scale(o.width, o.height) * 117 - o.pad + 6;
  return o.space === 'none' || FULL.includes(o.space) || o.align === 'center' || o.width - room < o.width * .66 ? 0 : room;
}

/**
 * @param box {W, H, theme, c: colors of the theme, inside: what is behind the picture, barH: height of the window bar,
 *   own: {name, at} a picture that belongs to the content, with the places the layout gave it. It takes the place of the one in the corner}
 * @returns {{defs?: string, back?: string, css?: string}}
 */
export function spaceScene(o, { W, H, theme, c, inside, barH = 0, own }) {
  if (o.space === 'none' && !own) return {};
  const moves = o.textMotion !== 'none' || o.cardMotion !== 'none', A = c.accent, T = c.title, dark = theme === 'dark', core = dark ? T : tone(A, .24, -6), night = dark ? inside : tone(A, .16, -8), shine = dark ? T : inside, gold = dark ? A : tone(A, .7, 10), deep = dark ? A : tone(A, .2, -8), vivid = dark ? A : tone(A, .46, 4), used = new Set();
  let css = '', count = 0;
  /** Class that plays one of the FRAMES. at: how much of the turn is already done in the still picture. */
  const play = (name, seconds, { at = 0, ease = 'linear', alternate = false, a } = {}) => {
    const turn = o.motionLoop ? seconds : ONCE, one = alternate ? turn / 2 : turn;
    used.add(name);
    css += `.s${count}{${a === undefined ? '' : `--a:${a};`}animation:${name} ${n2(one)}s ${ease} ${n2(-at * turn)}s ${o.motionLoop ? 'infinite' : n2((1 + at) * turn / one)}${alternate ? ' alternate' : ''} both}`;
    return ` class="s${count++}"`;
  };
  const light = (id, color, stops, at = '') => `<radialGradient id="${id}"${at}>${stops.map(([p, a]) => `<stop offset="${p}" stop-color="${color}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
  const tail = (id, color, a) => `<linearGradient id="${id}"><stop stop-color="${color}" stop-opacity="0"/><stop offset="1" stop-color="${color}" stop-opacity="${a}"/></linearGradient>`;
  const GLOW = dark ? light('sg', A, [[0, .55], [.45, .16], [1, 0]]) : light('sg', gold, [[0, .8], [.45, .28], [1, 0]]) + `<radialGradient id="ss"><stop offset=".2" stop-color="${inside}"/><stop offset=".62" stop-color="${gold}"/><stop offset="1" stop-color="${A}"/></radialGradient>`;
  const sun = (r) => dark ? `<circle r="${r}" fill="${A}"/><circle r="${n2(r * .72)}" fill="${shine}"/>` : `<circle r="${r}" fill="url(#ss)"/>`;
  /**
   * A body going around the middle: across and down are two swings a quarter of a turn apart, which makes an ellipse.
   * @returns {[string, string]} what goes behind the middle and what goes in front, since the body passes on both sides
   */
  const orbit = (a, b, seconds, at, shape) => {
    const x = n2(-a * Math.cos(at * 2 * Math.PI)), y = n2(b * Math.sin(at * 2 * Math.PI));
    const body = () => `<g transform="translate(${x} 0)"${play('x', seconds, { at, ease: SINE, alternate: true, a: `${a}px` })}><g transform="translate(0 ${y})"${play('y', seconds, { at: at + .25, ease: SINE, alternate: true, a: `${b}px` })}>${shape}</g></g>`;
    return [body(), `<g opacity="${at % 1 <= .5 ? 1 : 0}"${play('front', seconds, { at })}>${body()}</g>`];
  };

  // The light always comes from the upper right. On a dark card the far side of everything melts into the dark; on a
  // light card it is the near side that melts, into the light, and the far side carries the color.
  /** Strong on the side that stays, gone on the side that melts. */
  const fade = (id, r, a, color = dark ? A : tone(A, .32)) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${dark ? -r : r}" y1="0" x2="${dark ? r : -r}" y2="0"><stop offset=".08" stop-color="${color}" stop-opacity="0"/><stop offset=".5" stop-color="${color}" stop-opacity="${n2(a * .35)}"/><stop offset="1" stop-color="${color}" stop-opacity="${a}"/></linearGradient>`;
  /** A small ball of stone, as the fill "sm". */
  const pebble = dark ? fade('sm', 5, 1, T) : `<linearGradient id="sm" gradientUnits="userSpaceOnUse" x1="4" y1="-3" x2="-4" y2="3"><stop stop-color="${inside}"/><stop offset=".45" stop-color="${tone(c.desc, .62)}"/><stop offset="1" stop-color="${T}"/></linearGradient>`;
  const backlit = (r, ground = `<circle r="${r}" fill="url(#sd)"/>`, color = A, paler = 0) => {
    const at = (id, x, y, size, stops) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n2(x * r)}" cy="${n2(y * r)}" r="${n2(size * r)}">${stops.map(([p, color, a]) => `<stop offset="${p}" stop-color="${color}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
    const clip = `<clipPath id="sc"><circle r="${r}"/></clipPath><clipPath id="sx"><path clip-rule="evenodd" d="M-90 -90H90V90H-90zM${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z"/></clipPath><filter id="sz" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.5"/></filter>`;
    if (!dark) return at('sd', .66, -.5, 1.85, [[0, tone(color, .95, 12), 1], [.2, tone(color, .82, 12), 1], [.42, tone(color, .62 + paler, 6), 1], [.66, tone(color, .42 + paler), 1], [.86, tone(color, .27 + paler, -5), 1], [1, tone(color, .19 + paler, -8), 1]])
      + at('se', -.95, .66, 1.5, [[0, '#fff', 1], [.5, '#fff', .55], [1, '#fff', 0]]) + at('sh', .7, -.49, 1.75, [[0, gold, .75], [.35, gold, .4], [.7, gold, .1], [1, gold, 0]]) + at('sf', .82, -.57, .8, [[0, inside, 1], [.35, inside, .55], [1, inside, 0]])
      + `<mask id="sr" maskUnits="userSpaceOnUse" x="-60" y="-60" width="120" height="120"><circle r="60" fill="url(#se)"/></mask><filter id="sw" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${n2(r * .16)}"/></filter>` + clip;
    return at('sd', .82, -.57, 1.8, [1, .9, .42, .13, .05, .04].map((a, i) => [[0, .22, .45, .64, .85, 1][i], '#fff', a]))
      + at('se', .95, -.66, 1.5, [[0, '#fff', 1], [.5, '#fff', .55], [1, '#fff', 0]])
      + at('sh', .7, -.49, 1.75, [[0, .5], [.3, .3], [.6, .09], [.82, .02], [1, 0]].map(([p, a]) => [p, A, a])) + at('sf', .82, -.57, .75, [[0, shine, .75], [.25, A, .35], [1, A, 0]])
      + `<mask id="sn" maskUnits="userSpaceOnUse" x="-60" y="-60" width="120" height="120">${ground}</mask><mask id="sr" maskUnits="userSpaceOnUse" x="-60" y="-60" width="120" height="120"><circle r="60" fill="url(#se)"/></mask>`
      + clip;
  };
  /** Wide curved bands, each [y, height, strength]. */
  const bands = (r, list) => list.map(([y, h, a]) => `<path d="M${-r} ${y - 4}Q0 ${y + 5} ${r} ${y - 4}V${y + h - 4}Q0 ${y + h + 6} ${-r} ${y + h - 4}z" fill="${night}" fill-opacity="${a}"/>`).join('');
  /** A ball with its surface, then the edge of light. Needs the definitions of backlit(r). */
  const world = (r, surface, color = A, ground = `<circle r="${r}" fill="url(#sd)"/>`) => dark ? dusk(r, surface, color) : day(r, surface, ground);
  const day = (r, surface, ground) => `<circle cx="${n2(.7 * r)}" cy="${n2(-.49 * r)}" r="${n2(1.75 * r)}" fill="url(#sh)"${play('glow', 9, { ease: SINE, alternate: true })}/><circle cx="${n2(-.14 * r)}" cy="${n2(.2 * r)}" r="${n2(.94 * r)}" fill="${deep}" fill-opacity=".3" filter="url(#sw)"/><g clip-path="url(#sc)">${ground}${surface}<g mask="url(#sr)"><circle r="${n2(r + .6)}" fill="none" stroke="${gold}" stroke-opacity=".75" stroke-width="2.6" filter="url(#sz)"/></g></g>${flare(r)}`;
  const dusk = (r, surface, color) => `<circle cx="${n2(.7 * r)}" cy="${n2(-.49 * r)}" r="${n2(1.75 * r)}" fill="url(#sh)"${play('glow', 9, { ease: SINE, alternate: true })}/><circle r="${r}" fill="${c.bg2}" fill-opacity=".8"/><g mask="url(#sn)"><g clip-path="url(#sc)"><circle r="${r}" fill="${color}"/>${surface}</g></g>`
    + `<g mask="url(#sr)" fill="none" stroke="${shine}"><circle r="${n2(r - .2)}" stroke="${A}" stroke-width="3" filter="url(#sz)"/><circle r="${n2(r - .4)}" stroke-width=".9"/></g>${flare(r)}`;
  const flare = (r) => `<circle cx="${n2(.82 * r)}" cy="${n2(-.57 * r)}" r="${n2(.75 * r)}" fill="url(#sf)"${play('glow', 9, { ease: SINE, alternate: true })}/>`;
  /** A world so near that only its horizon shows. */
  const horizon = (x, y, size) => `<g transform="translate(${x} ${y}) rotate(-16) scale(${size})">${world(35, bands(35, [[-24, 6, .16], [-10, 9, .22], [8, 6, .14]]))}</g>`;
  /** A point of light: soft around, sharp inside. */
  const point = (x, y, r, more = '') => `<g transform="translate(${x} ${y})"><circle r="${n2(r * 5)}" fill="url(#sg)"${more}/><circle r="${r}" fill="${core}"/></g>`;

  // drawn around 0,0 inside a circle of about 50; comet and meteors use the whole card instead
  const scenes = {
    // both planets are lit from behind, up on the right: half of the ball melts into the card
    planet: () => {
      const r = 35, moon = orbit(54, 11.4, 22, .07, `<circle r="4.6" fill="${inside}"/><circle r="4.6" fill="url(#sm)"/>`);
      return { defs: backlit(r) + fade('so', 55, .7) + pebble, draw: `<g transform="rotate(-16)"><g clip-path="url(#sx)">${moon[0]}<path d="M-54 0A54 11.4 0 0 1 54 0" fill="none" stroke="url(#so)" stroke-width=".7"/></g>${world(r, bands(r, [[-21, 7, .2], [-7, 4, .13], [4, 10, .26], [21, 5, .16]]))}`
        + `<path d="M-54 0A54 11.4 0 0 0 54 0" fill="none" stroke="url(#so)" stroke-width=".9"/>${moon[1]}</g>` };
    },
    rings: () => {
      const r = 30, around = [[40, 8.8, 1.6, .55], [46, 10.2, 5.6, .85], [53, 11.8, 1.2, .6]];
      const half = (front) => around.map(([a, b, width, strength]) => `<path d="M${-a} 0A${a} ${b} 0 0 ${front ? 0 : 1} ${a} 0" fill="none" stroke="url(#so)" stroke-opacity="${front ? strength : n2(strength * .55)}" stroke-width="${width}"/>`).join('');
      // one glint of light runs along the widest ring
      const glint = (front, at) => `<path d="M${front ? -46 : 46} 0A46 10.2 0 0 0 ${front ? 46 : -46} 0" fill="none" stroke="url(#st)" stroke-opacity="${front ? 1 : .5}" stroke-width="1.6" stroke-linecap="round" pathLength="100" stroke-dasharray="9 191" stroke-dashoffset="${-at * 200}"${play('flow', 18, { at, a: -200 })}/>`;
      return { defs: backlit(r) + (dark ? fade('so', 54, .95) : `<linearGradient id="so" gradientUnits="userSpaceOnUse" x1="-54" y1="0" x2="54" y2="0"><stop stop-color="${tone(A, .3, -5)}"/><stop offset=".35" stop-color="${tone(A, .8, 12)}"/><stop offset=".7" stop-color="${gold}"/><stop offset="1" stop-color="${tone(A, .5, 4)}"/></linearGradient>`) + fade('st', 50, .95, shine), draw: `<g transform="rotate(-18)"><g clip-path="url(#sx)">${half(false)}${glint(false, .62)}</g>${world(r, `${bands(r, [[-16, 5, .18], [-5, 3, .12], [12, 7, .22]])}<path d="M${-r} 3Q0 17 ${r} 3" fill="none" stroke="${night}" stroke-opacity="${dark ? .5 : .4}" stroke-width="3.4"/>`)}${half(true)}${glint(true, .12)}</g>` };
    },
    star: () => {
      // four points, the upright ones longer: a thin body with hollow sides, rays of light through it and a hot middle
      const body = (fill) => `<path d="M0 -44Q1.8 -5.5 5.2 -5.2Q5.5 -1.8 37 0Q5.5 1.8 5.2 5.2Q1.8 5.5 0 44Q-1.8 5.5 -5.2 5.2Q-5.5 1.8 -37 0Q-5.5 -1.8 -5.2 -5.2Q-1.8 -5.5 0 -44z" fill="${fill}"/>`;
      const ray = (a, b) => `<ellipse rx="${a}" ry="${b}" fill="url(#sl)"/>`, hot = dark ? T : inside;
      return { defs: GLOW + `<radialGradient id="sk" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="42"><stop offset=".1" stop-color="${hot}"/><stop offset=".36" stop-color="${gold}"/><stop offset="1" stop-color="${vivid}"/></radialGradient><radialGradient id="sl"><stop stop-color="${gold}"/><stop offset=".4" stop-color="${vivid}" stop-opacity=".55"/><stop offset="1" stop-color="${vivid}" stop-opacity="0"/></radialGradient>`
        + `<radialGradient id="sh"><stop offset=".22" stop-color="${hot}"/><stop offset=".48" stop-color="${gold}" stop-opacity=".85"/><stop offset="1" stop-color="${dark ? A : vivid}" stop-opacity="0"/></radialGradient><filter id="sz" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>`,
        draw: `<circle r="58" fill="url(#sg)"${play('glow', 6, { ease: SINE, alternate: true })}/><g${play('shine', 6, { ease: SINE, alternate: true })}>${ray(52, 1.1)}${ray(1.1, 58)}<g transform="rotate(45)" opacity=".7">${ray(19, .8)}${ray(.8, 19)}</g></g>`
          + `<g filter="url(#sz)">${body(vivid)}</g>${body('url(#sk)')}<circle r="14" fill="url(#sh)"${play('glow', 3, { ease: SINE, alternate: true })}/>` };
    },
    blackhole: () => {
      // the disc passes in front of the hole; what is behind it shows above and below, since the light bends around
      const r = 17, half = (front) => `<g clip-path="url(#${front ? 'sc' : 'sx'})"><path d="M-57 0A57 11 0 1 0 57 0A57 11 0 1 0 -57 0zM-20 0A20 3 0 1 1 20 0A20 3 0 1 1 -20 0z" fill="url(#sk)"/></g>`;
      const streak = (a, seconds, at, width, color) => `<path d="M${-a} 0A${a} ${n2(a * .185)} 0 0 0 ${a} 0" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" pathLength="100" stroke-dasharray="26 74" stroke-dashoffset="${-at * 100}"${play('flow', seconds, { at, a: -100 })}/>`;
      const hot = dark ? T : tone(A, .86, 14);
      return { defs: GLOW + `<radialGradient id="sk"><stop offset=".34" stop-color="${hot}"/><stop offset=".46" stop-color="${gold}"/><stop offset=".66" stop-color="${vivid}" stop-opacity=".75"/><stop offset="1" stop-color="${vivid}" stop-opacity="0"/></radialGradient>`
        + `<radialGradient id="sl" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="30"><stop offset=".56" stop-color="${hot}"/><stop offset=".63" stop-color="${gold}"/><stop offset=".76" stop-color="${vivid}" stop-opacity=".6"/><stop offset="1" stop-color="${vivid}" stop-opacity="0"/></radialGradient>`
        + `<clipPath id="sc"><rect x="-60" width="120" height="30"/></clipPath><clipPath id="sx"><rect x="-60" y="-30" width="120" height="30"/></clipPath><filter id="sz" x="-20%" y="-80%" width="140%" height="260%"><feGaussianBlur stdDeviation="2.4"/></filter>`,
        draw: `<g transform="rotate(-16)"><circle r="58" fill="url(#sg)" opacity="${dark ? .8 : .7}"${play('glow', 9, { ease: SINE, alternate: true })}/>${half(false)}<circle r="30" fill="url(#sl)"/><circle r="${r}" fill="${dark ? c.bg : tone(A, .07, -8)}"/><circle r="${r + .3}" fill="none" stroke="${hot}" stroke-width=".8"/>`
          + `<g filter="url(#sz)" opacity=".7">${half(true)}</g>${half(true)}${streak(27, 7, .2, .9, hot)}${streak(36, 11, .55, .8, gold)}${streak(45, 16, .1, .6, vivid)}</g>` };
    },
    system: () => {
      const paths = [[20, 5], [36, 9], [54, 13.5]], bodies = [[12, .1, 2.1], [20, .44, 3.4], [32, .86, 4.6]].map(([seconds, at, r], i) => orbit(...paths[i], seconds, at, `<circle r="${r}" fill="${inside}"/><circle r="${r}" fill="url(#sm)"/>`));
      return { defs: GLOW + fade('so', 55, .75) + pebble, draw: `<g transform="rotate(-16)">${paths.map(([a, b]) => `<ellipse rx="${a}" ry="${b}" fill="none" stroke="${A}" stroke-opacity=".2" stroke-width=".7"/><ellipse rx="${a}" ry="${b}" fill="none" stroke="url(#so)" stroke-width=".8"/>`).join('')}${bodies.map((b) => b[0]).join('')}`
        + `<circle r="34" fill="url(#sg)"${play('glow', 9, { ease: SINE, alternate: true })}/>${sun(7.5)}${bodies.map((b) => b[1]).join('')}</g>` };
    },
    moon: () => {
      const r = 34, hole = (x, y, size) => `<circle cx="${x}" cy="${y}" r="${size}" fill="${dark ? night : T}" fill-opacity="${dark ? .3 : .22}"/><path d="M${n2(x - size * .8)} ${n2(y + size * .6)}A${size} ${size} 0 0 0 ${n2(x + size * .98)} ${n2(y + size * .2)}" fill="none" stroke="${shine}" stroke-opacity="${dark ? .5 : .35}" stroke-width=".7"/>`;
      // the edge of the shadow moves slowly back and forth over the ground
      const ground = `<rect x="-90" y="-90" width="180" height="180" fill="url(#sd)"${play('sweep', 26, { ease: SINE, alternate: true })}/>`;
      return { defs: backlit(r, ground, c.desc, .12), draw: world(r, hole(9, -14, 6.5) + hole(20, 3, 4.2) + hole(-5, 1, 5) + hole(11, 17, 5.6) + hole(-12, -18, 3.4), T, ground) };
    },
    eclipse: () => {
      const r = 29;
      // higher and smaller than at night: dark text must not run over the dark disc
      if (!dark) return { defs: GLOW + `<linearGradient id="sm" x1="1" y1="0" x2="0" y2="1"><stop stop-color="${tone(A, .34)}"/><stop offset=".5" stop-color="${deep}"/><stop offset="1" stop-color="${T}"/></linearGradient>`,
        draw: `<g transform="translate(12 -14)"><circle r="62" fill="url(#sg)"${play('glow', 8, { ease: SINE, alternate: true })}/><circle r="25" fill="url(#ss)"/></g><g transform="translate(2 -5)"><g${play('slip', 16, { ease: SINE, alternate: true })}><circle r="25" fill="url(#sm)"/></g></g>` };
      return { defs: backlit(r) + `<radialGradient id="sk">${[[.4, .85], [.52, .4], [.7, .12], [1, 0]].map(([p, a]) => `<stop offset="${p}" stop-color="${A}" stop-opacity="${a}"/>`).join('')}</radialGradient>`,
        draw: `<ellipse rx="66" ry="60" transform="rotate(-35)" fill="url(#sk)"${play('glow', 8, { ease: SINE, alternate: true })}/><circle r="${r}" fill="${A}"/><circle r="${r - .3}" fill="${T}" fill-opacity=".7"/>${flare(r)}<g${play('slip', 16, { ease: SINE, alternate: true })}><circle r="${r}" fill="${c.bg2}"/></g>` };
    },
    pulsar: () => ({
      defs: GLOW + fade('so', 50, .8) + `<linearGradient id="sl" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="68" y2="0"><stop stop-color="${vivid}" stop-opacity=".6"/><stop offset=".35" stop-color="${vivid}" stop-opacity="${dark ? .26 : .36}"/><stop offset="1" stop-color="${gold}" stop-opacity="0"/></linearGradient>`,
      // three cones inside each other give the beam a soft edge
      draw: `<g transform="rotate(-38)"><g${play('turn', 16)}>${[0, 180].map((turn) => `<g transform="rotate(${turn})" fill="url(#sl)">${[11, 7, 3].map((far) => `<path d="M0 -1L68 ${-far}V${far}L0 1z" fill-opacity="${far === 3 ? .9 : .5}"/>`).join('')}</g>`).join('')}</g></g>`
        + `<g transform="rotate(-18)"><path d="M-46 0A46 11 0 0 1 46 0" fill="none" stroke="url(#so)" stroke-opacity=".6" stroke-width=".8"/></g><circle r="30" fill="url(#sg)"${play('glow', 4, { ease: SINE, alternate: true })}/>${sun(7)}`
        + `<g transform="rotate(-18)"><path d="M-46 0A46 11 0 0 0 46 0" fill="none" stroke="url(#so)" stroke-width="1.1"/></g>`,
    }),
    supernova: () => {
      // shells of gas thrown out one after the other, each a bit off the middle, and a streak of light through the star
      const shell = (x, y, r, a) => `<g transform="translate(${x} ${y}) scale(${n2(r / 46)})"><circle r="46" fill="url(#sk)" opacity="${n2(a * .3)}"/><g mask="url(#sr)" opacity="${a}"><circle r="46" fill="url(#sk)"/><circle r="45" fill="none" stroke="${A}" stroke-width="3.4" filter="url(#sz)"/><circle r="45.4" fill="none" stroke="${dark ? T : core}" stroke-opacity=".8" stroke-width=".9"/></g></g>`;
      return { defs: backlit(40) + GLOW + `<radialGradient id="sk"><stop offset=".45" stop-color="${A}" stop-opacity="0"/><stop offset="1" stop-color="${A}" stop-opacity=".5"/></radialGradient><radialGradient id="sl"><stop stop-color="${core}"/><stop offset=".25" stop-color="${A}" stop-opacity=".7"/><stop offset="1" stop-color="${A}" stop-opacity="0"/></radialGradient>`,
        draw: `${shell(3, -2, 47, 1)}${shell(-3, 3, 31, .6)}<circle r="52" fill="none" stroke="${A}" stroke-width=".9" vector-effect="non-scaling-stroke" opacity=".3" transform="scale(.65)"${play('wave', 12, { at: .6 })}/>`
          + `<circle r="34" fill="url(#sg)"${play('glow', 6, { ease: SINE, alternate: true })}/><ellipse rx="56" ry="1.3" transform="rotate(-16)" fill="url(#sl)"${play('glow', 6, { ease: SINE, alternate: true })}/>${sun(6)}` };
    },
    binary: () => {
      // two of the same world, one half the size of the other, around an empty middle
      const ball = (size) => `<g transform="scale(${size})">${world(30, bands(30, [[-15, 7, .2], [4, 10, .24]]))}</g>`, one = orbit(22, 12, 24, .6, ball(.66)), two = orbit(44, 24, 24, .1, ball(.36));
      return { defs: backlit(30) + fade('so', 46, .7), draw: `<g transform="rotate(-16)"><ellipse rx="44" ry="24" fill="none" stroke="url(#so)" stroke-width=".8"/><ellipse rx="22" ry="12" fill="none" stroke="url(#so)" stroke-opacity=".5" stroke-width=".7"/>${one[0]}${two[0]}${one[1]}${two[1]}</g>` };
    },
    galaxy: () => {
      // each arm is one curve drawn three times, wide and faint to thin and bright
      const arm = (turn) => { const at = (i) => { const t = i / 26, a = t * 4.9 + turn, r = 5 + t * 46; return `${n2(Math.cos(a) * r)} ${n2(Math.sin(a) * r)}`; }; return `M${Array.from({ length: 27 }, (_, i) => at(i)).join('L')}`; };
      const arms = arm(0) + arm(Math.PI), dots = Array.from({ length: 34 }, (_, i) => { const t = .2 + (i % 17) / 21, a = t * 4.9 + (i < 17 ? 0 : Math.PI) + ((i * 7) % 5 - 2) * .07, r = 5 + t * 46 + ((i * 5) % 7 - 3); return `<circle cx="${n2(Math.cos(a) * r)}" cy="${n2(Math.sin(a) * r)}" r="${n2(.45 + (i * 3 % 4) * .2)}"/>`; }).join('');
      return { defs: GLOW + `<radialGradient id="sk" gradientUnits="userSpaceOnUse" r="53" cx="0" cy="0"><stop stop-color="${core}"/><stop offset=".35" stop-color="${vivid}"/><stop offset="1" stop-color="${vivid}" stop-opacity="0"/></radialGradient><linearGradient id="se" x1="0" x2="1"><stop stop-color="#fff" stop-opacity=".3"/><stop offset=".75" stop-color="#fff"/></linearGradient><mask id="sr" maskUnits="userSpaceOnUse" x="-60" y="-60" width="120" height="120"><rect x="-60" y="-60" width="120" height="120" fill="url(#se)"/></mask>`,
        draw: `<g transform="rotate(-22) scale(1.1 .6)"><circle r="56" fill="url(#sg)" opacity=".6"/><g mask="url(#sr)"><g${play('turn', 60)}><g fill="none" stroke="url(#sk)" stroke-linecap="round" stroke-linejoin="round"><path d="${arms}" stroke-width="17" stroke-opacity=".2"/><path d="${arms}" stroke-width="8" stroke-opacity=".34"/><path d="${arms}" stroke-width="2" stroke-opacity=".85"/></g><g fill="${core}" fill-opacity=".85">${dots}</g></g></g></g><circle r="24" fill="url(#sg)"/>${dark ? `<ellipse rx="6.5" ry="4.2" transform="rotate(-22)" fill="${core}"/>` : `<g transform="rotate(-22) scale(1.2 .8)">${sun(6.5)}</g>`}` };
    },
    constellation: () => {
      const at = [[-15, 42, 1.5], [-15, 2, 1.8], [-15, -40, 2.6], [19, -21, 1.8], [23, 40, 2]];
      return { defs: GLOW + `<linearGradient id="so" gradientUnits="userSpaceOnUse" x1="0" y1="44" x2="0" y2="-42"><stop stop-color="${A}" stop-opacity=".3"/><stop offset="1" stop-color="${A}" stop-opacity=".95"/></linearGradient>`,
        draw: `<circle cx="10" cy="-16" r="62" fill="url(#sg)" opacity=".3"/><path d="M-15 42V-40L19 -21L-15 2L23 40" fill="none" stroke="url(#so)" stroke-width=".9" stroke-linejoin="round" pathLength="1" stroke-dasharray="1"${play('trace', 16, { at: .6 })}/>${at.map(([x, y, r], i) => point(x, y, r, play('glow', 5 + i, { ease: SINE, alternate: true }))).join('')}` };
    },
    satellite: () => ({
      defs: backlit(35) + `<linearGradient id="sm" x1="0" y1="1" x2="1" y2="0"><stop stop-color="${A}" stop-opacity=".12"/><stop offset="1" stop-color="${A}" stop-opacity=".85"/></linearGradient><linearGradient id="sl" x1="0" x2="1"><stop stop-color="${dark ? c.desc : T}"/><stop offset="1" stop-color="${dark ? T : tone(c.desc, .6)}"/></linearGradient>`,
      draw: `${horizon(22, 62, 1.45)}<g transform="translate(-6 -18)"${play('float', 10, { ease: SINE, alternate: true })}><g transform="rotate(48)">${[.45, .95].map((at) => `<path d="M30 -15A34 34 0 0 1 30 15" fill="none" stroke="${A}" stroke-width="1.1" vector-effect="non-scaling-stroke" stroke-linecap="round" opacity="${n2(.8 * (1 - at))}" transform="scale(${n2(.12 + .88 * at)})"${play('wave', 6, { at })}/>`).join('')}</g>`
        + `<g transform="rotate(-28)"><path d="M-9 0H9" stroke="${c.desc}"/><g fill="url(#sm)" stroke="${A}" stroke-width=".7"><rect x="-27" y="-5" width="18" height="10" rx="1"/><rect x="9" y="-5" width="18" height="10" rx="1"/></g><path d="M-18 -5V5M18 -5V5" stroke="${A}" stroke-opacity=".6" stroke-width=".6"/><rect x="-4.5" y="-6.5" width="9" height="13" rx="2" fill="url(#sl)"/></g></g>`,
    }),
    comet: () => {
      const long = n2(W * .5), veil = (length, up, down, a) => `<path d="M${n2(-length)} 4Q${n2(-length * .3)} ${-up * 1.3} 0 ${-up}A${up} ${up} 0 0 1 0 ${down}Q${n2(-length * .3)} ${down * 1.2} ${n2(-length)} 4z" fill-opacity="${a}"/>`;
      return { defs: GLOW + `<filter id="sz" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="2.2"/></filter><linearGradient id="st" gradientUnits="userSpaceOnUse" x1="${-long}" y1="0" x2="0" y2="0"><stop stop-color="${gold}" stop-opacity="0"/><stop offset=".6" stop-color="${vivid}" stop-opacity="${dark ? .2 : .28}"/><stop offset="1" stop-color="${vivid}" stop-opacity=".8"/></linearGradient>`,
        draw: `<g transform="translate(${n2(W * .85)} ${n2(H * .66)})"><g${play('float', 12, { ease: SINE, alternate: true })}><circle r="34" fill="url(#sg)"${play('glow', 6, { ease: SINE, alternate: true })}/><g transform="rotate(-11)"><g fill="url(#st)" filter="url(#sz)">${veil(long, 9, 9, .45)}${veil(long * .8, 5, 5, .75)}</g>`
          + `<g fill="none" stroke="url(#st)" stroke-linecap="round" stroke-width="1">${[[-3.5, 7, 0], [1, 9, .4], [4.5, 11, .7]].map(([y, seconds, at]) => `<path pathLength="100" d="M0 ${y}L${-long} ${n2(y * .4 + 3)}" stroke-dasharray="10 90" stroke-dashoffset="${-at * 100}"${play('flow', seconds, { at, a: -100 })}/>`).join('')}</g></g>${sun(5.6)}</g></g>` };
    },
    meteors: () => {
      const fall = [[-48, -30, 34, 9, .34], [-2, -34, 42, 12, .22], [-70, -12, 26, 14, .9]];
      return { defs: backlit(35) + tail('st', A, .95), draw: `${fall.map(([x, y, length, seconds, at]) => `<g transform="translate(${x} ${y}) rotate(24)"><g opacity="${at < .5 ? 1 : 0}" transform="translate(${n2(Math.min(1, at / .6) * 80)} 0)"${play('fly', seconds, { at, a: '80px' })}><path d="M${-length} 0L0 -1.1A1.1 1.1 0 0 1 0 1.1z" fill="url(#st)"/><circle r="1.5" fill="${core}"/></g></g>`).join('')}${horizon(16, 64, 1.5)}` };
    },
  };

  const line = dark ? A : tone(A, .42);
  const noise = (i, k) => ((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1 + 1) % 1; // the same sky every time
  /** A star chart: its grid, a band of milky way and the small stars. The grid fades out at `end` (0: never). Nothing is drawn inside the boxes in `clear`. */
  const heavens = (low, end, clear) => {
    const far = W * .95, cx = W * .56, cy = Math.min(low, H * .6) + far * .62, hidden = (x, y) => clear.some((b) => x > b.x - 4 && x < b.x + b.w + 4 && y > b.y - 3 && y < b.y + b.h + 3);
    const grid = Array.from({ length: 6 }, (_, i) => `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(far * (.46 + i * .14))}"/>`).join('') + Array.from({ length: 13 }, (_, i) => { const a = (i - 6) * .15; return `<path d="M${n2(cx + Math.sin(a) * far * .3)} ${n2(cy - Math.cos(a) * far * .3)}L${n2(cx + Math.sin(a) * far * 1.5)} ${n2(cy - Math.cos(a) * far * 1.5)}"/>`; }).join('');
    const tilt = -.16, mid = low * .5, wide = low * .3, along = (x) => mid + (x - W / 2) * tilt;
    const dust = Array.from({ length: Math.round(W * low / 520) }, (_, i) => {
      // two in three belong to the band: the closer to its middle, the more of them
      const x = noise(i, 1) * W, y = i % 3 ? along(x) + (noise(i, 2) + noise(i, 5) + noise(i, 6) - 1.5) * wide * 1.3 : noise(i, 2) * low;
      return y < 4 || y > low - 4 || hidden(x, y) ? '' : `<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(.3 + noise(i, 3) ** 6 * 1)}" fill="${noise(i, 7) > .7 ? A : core}" opacity="${n2(.15 + noise(i, 4) * .5)}"/>`;
    }).join('');
    const cloud = (x, rx, ry, a) => `<ellipse cx="${n2(x * W)}" cy="${n2(along(x * W))}" rx="${n2(rx * W)}" ry="${n2(ry * low)}" transform="rotate(${n2(Math.atan(tilt) * 180 / Math.PI)} ${n2(x * W)} ${n2(along(x * W))})" fill="url(#sk)" opacity="${a}"/>`;
    return { defs: GLOW + `<linearGradient id="so" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${n2(end || H)}"><stop stop-color="${line}" stop-opacity=".13"/><stop offset="1" stop-color="${line}" stop-opacity="${end ? 0 : .07}"/></linearGradient>` + light('sk', gold, [[0, dark ? .13 : .22], [.5, dark ? .05 : .09], [1, 0]]),
      back: `${cloud(.5, .62, .42, 1)}${cloud(.3, .26, .24, .9)}${cloud(.72, .3, .28, .9)}<g fill="none" stroke="url(#so)" stroke-width=".6">${grid}</g>${dust}` };
  };
  /** One constellation: thin lines that stop short of the stars, and stars as bright as they are big. */
  const asterism = (at, pairs, seed) => {
    const top = Math.max(...at.map((p) => p.r));
    return `<path d="${pairs.map(([i, j]) => { const a = at[i], b = at[j], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, u = Math.min(.42, (a.r + 3) / d), v = Math.min(.42, (b.r + 3) / d); return `M${n2(a.x + (b.x - a.x) * u)} ${n2(a.y + (b.y - a.y) * u)}L${n2(b.x - (b.x - a.x) * v)} ${n2(b.y - (b.y - a.y) * v)}`; }).join('')}" fill="none" stroke="${line}" stroke-opacity="${dark ? .5 : .6}" stroke-width=".7"/>`
      + at.map((p, i) => `<g transform="translate(${n2(p.x)} ${n2(p.y)})"><circle r="${n2(p.r * (p.r === top ? 6 : 4.2))}" fill="url(#sg)"${play('glow', 3 + (seed * 3 + i * 2) % 5, { ease: SINE, alternate: true })}/>${p.r === top ? `<path d="M0 -9Q.35 -.35 8 0Q.35 .35 0 9Q-.35 .35 -8 0Q-.35 -.35 0 -9z" fill="${core}" opacity=".8"/>` : ''}<circle r="${n2(p.r)}" fill="${core}"/></g>`).join('');
  };
  /** Pictures that follow the content: a route through the entries of a timeline, and a star for every tech. */
  const follow = {
    route: (stops) => {
      const last = stops.at(-1), first = stops[0], rise = stops.length > 1 ? (first.y - last.y) / (stops.length - 1) : 14;
      // one smooth curve from outside the card, through every stop, and out again on the other side
      const all = [{ x: -W * .12, y: first.y + rise * .9 }, { x: -8, y: first.y + rise * .55 }, ...stops, { x: W + 8, y: last.y - rise * .3 }, { x: W * 1.12, y: last.y - rise * .2 }];
      const curve = (from, to) => `M${n2(all[from].x)} ${n2(all[from].y)}` + all.slice(from, to).map((p, i) => { const a = all[from + i - 1], b = all[from + i + 1], d = all[from + i + 2]; return `C${n2(p.x + (b.x - a.x) / 6)} ${n2(p.y + (b.y - a.y) / 6)} ${n2(b.x - (d.x - p.x) / 6)} ${n2(b.y - (d.y - p.y) / 6)} ${n2(b.x)} ${n2(b.y)}`; }).join('');
      const end = stops.length + 1, past = curve(1, end), near = scenes.planet();
      const ball = (i) => world(35, bands(35, [[[-18, 9, .2], [2, 6, .16], [14, 8, .22]], [[-24, 5, .16], [-12, 10, .22], [8, 4, .14], [17, 9, .2]]][i % 2]));
      return { defs: near.defs + `<linearGradient id="st" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${n2(last.x)}" y2="0"><stop stop-color="${line}" stop-opacity="0"/><stop offset="1" stop-color="${line}" stop-opacity=".9"/></linearGradient><linearGradient id="sl" gradientUnits="userSpaceOnUse" x1="${n2(last.x)}" y1="0" x2="${W}" y2="0"><stop stop-color="${line}" stop-opacity=".8"/><stop offset="1" stop-color="${line}" stop-opacity=".1"/></linearGradient>`,
        // solid up to today, dotted from there on; a light travels along it
        draw: `<g fill="none" stroke-linecap="round"><path d="${curve(end, end + 1)}" stroke="url(#sl)" stroke-width="1.6" stroke-dasharray=".1 7"/><path d="${past}" stroke="url(#st)" stroke-width="1.4"/>${[[9, .25], [5, .4], [2, .8], [.1, 1]].map(([length, a], i) => `<path d="${past}" pathLength="100" stroke="${dark ? T : vivid}" stroke-opacity="${a}" stroke-width="${n2(1.2 + i * .65)}" stroke-dasharray="${length} ${n2(100 - length)}" stroke-dashoffset="${length - 45}"${play('flow', 14, { at: (45 - length) / 100, a: -100 })}/>`).join('')}</g>`
          + stops.map((s, i) => `<g transform="translate(${n2(s.x)} ${n2(s.y)}) scale(${n2(s.r / 35)})">${s === last ? near.draw : `<g transform="rotate(-16)">${ball(i)}</g>`}</g>`).join('') };
    },
    chart: (stops) => {
      const low = Math.max(...stops.map((s) => s.y + s.r)) + 12, all = Object.values(FIGURES);
      const drawn = stops.map((s, i) => { const f = Object.hasOwn(FIGURES, s.figure) ? FIGURES[s.figure] : all[i % all.length], k = s.r * Math.min(1, .85 / Math.max(...f.stars.map((p) => Math.abs(p[1])))); return { lines: f.lines, at: f.stars.map(([x, y, mag]) => ({ x: s.x + x * k, y: s.y + y * k, r: Math.max(.75, Math.min(2.7, 2.75 - mag * .5)) })) }; });
      const { defs, back } = heavens(low, low + 22, []), side = (at, way) => at.reduce((a, b) => (way * b.x > way * a.x ? b : a));
      const away = { x: W + 20, y: stops.at(-1).y - 22 }, ends = [...drawn.slice(1).map((d, i) => [side(drawn[i].at, 1), side(d.at, -1)]), [side(drawn.at(-1).at, 1), away]];
      // from one constellation to the next, and on past the last one
      const links = ends.map(([a, b], i) => `<path d="M${n2(a.x + 8)} ${n2(a.y)}Q${n2((a.x + b.x) / 2)} ${n2((a.y + b.y) / 2 + (i % 2 ? 14 : -14))} ${n2(b.x - 8)} ${n2(b.y)}" pathLength="100" `);
      return { defs, draw: back + `<g fill="none" stroke-linecap="round">${links.map((d) => `${d}stroke="${line}" stroke-opacity=".4" stroke-width=".9" stroke-dasharray=".1 4.5"/>`).join('')}${links.map((d, i) => `${d}stroke="${dark ? T : vivid}" stroke-width="2.2" stroke-dasharray=".1 99.9" stroke-dashoffset="${-[60, 35, 10][i % 3]}"${play('flow', 12, { at: [.6, .35, .1][i % 3], a: -100 })}/>`).join('')}</g>` + drawn.map((d, i) => asterism(d.at, d.lines.flatMap((l) => l.slice(1).map((b, k) => [l[k], b])), i)).join('') };
    },
    stars: ({ groups, clear }) => {
      const { defs, back } = heavens(H, 0, clear);
      return { defs, draw: back + groups.map((points, i) => {
        // each star joins the nearest one that is already in, so the figure branches like a real one
        const pairs = [], far = (a, b) => Math.hypot(points[a].x - points[b].x, points[a].y - points[b].y);
        for (let inside = [0], rest = points.map((_, k) => k).slice(1); rest.length;) {
          const [a, b] = inside.flatMap((p) => rest.map((q) => [p, q])).reduce((x, y) => (far(...y) < far(...x) ? y : x));
          pairs.push([a, b]); inside = [...inside, b]; rest = rest.filter((k) => k !== b);
        }
        // and one more line closes a shape, if it does not cross another
        const turn = (a, b, d) => Math.sign((points[b].x - points[a].x) * (points[d].y - points[a].y) - (points[b].y - points[a].y) * (points[d].x - points[a].x));
        const crosses = ([a, b], [d, e]) => ![a, b].some((p) => p === d || p === e) && turn(a, b, d) !== turn(a, b, e) && turn(d, e, a) !== turn(d, e, b);
        const linked = (a, b) => pairs.some((p) => p.includes(a) && p.includes(b)), near = (a, b) => points.some((_, d) => linked(a, d) && linked(d, b));
        const more = points.flatMap((_, a) => points.map((_, b) => [a, b])).filter(([a, b]) => a < b && !linked(a, b) && !near(a, b) && !pairs.some((p) => crosses(p, [a, b])));
        if (more.length) pairs.push(more.reduce((x, y) => (far(...y) < far(...x) ? y : x)));
        return asterism(points, pairs, i);
      }).join('') };
    },
    worlds: (places) => {
      // several pictures share this file, so each one gets its own ids
      const parts = places.map((p, i) => { const { defs, draw } = scenes[WORLDS[i % WORLDS.length]](), own = (s) => s.replace(/(id="|url\(#)(s[a-z])(?=[")])/g, `$1$2${i}`); return [own(defs), `<g transform="translate(${n2(p.x)} ${n2(p.y)}) scale(${n2(p.size / 116)})">${own(draw)}</g>`]; });
      return { defs: parts.map((p) => p[0]).join(''), draw: parts.map((p) => p[1]).join('') };
    },
  };

  const { defs, draw } = own ? follow[own.name](own.at) : scenes[o.space](), k = scale(W, H);
  // a picture of the content spreads over the card, so its sky keeps to the edges, away from the text
  const sky = SKY.filter(([, y]) => !own || y < .06 || y > .94).map(([x, y, r], i) => `<circle cx="${n2(x * W)}" cy="${n2(y * H)}" r="${r}" fill="${A}" opacity=".75"${play('blink', 4 + i % 4, { ease: SINE, alternate: true })}/>`).join('');
  return {
    defs,
    back: `<g>${sky}${own ? `<g transform="translate(0 ${barH})">${draw}</g>` : FULL.includes(o.space) ? draw : `<g transform="translate(${n2(W - k * 62)} ${n2(H - k * 60)}) scale(${n2(k)})">${draw}</g>`}</g>`,
    css: moves ? [...used].map((name) => `@keyframes ${name}{${FRAMES[name]}}`).join('') + css : '',
  };
}
