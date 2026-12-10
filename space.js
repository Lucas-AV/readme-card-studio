// Something from space drawn in the corner of a card, under the text. It is a picture on its own; it moves only when
// the card has movement, and adds to whatever the card does, so "pop" can bring in a card whose planet keeps turning.
// Like in motion.js, the attributes hold the finished picture and every turn ends where it started.

export const SPACES = ['none', 'planet', 'rings', 'system', 'moon', 'eclipse', 'pulsar', 'supernova', 'binary', 'galaxy', 'constellation', 'comet', 'meteors', 'satellite'];

const n2 = (n) => Math.round(n * 100) / 100;
const ONCE = 4.6; // seconds of a card that does not repeat: under five, the limit for movement a reader cannot pause
const SINE = 'cubic-bezier(.37,0,.63,1)';
// between the lines of text, so a star never looks like a full stop
const SKY = [[.42, .04, 1], [.2, .965, .8], [.31, .05, .9], [.46, .95, .7], [.55, .16, .8], [.6, .7, 1], [.67, .3, .8], [.76, .93, 1], [.95, .27, .9], [.98, .6, .8], [.09, .035, .8]];

const FRAMES = {
  turn: 'to{transform:rotate(360deg)}',
  x: 'from{transform:translateX(calc(var(--a)*-1))}to{transform:translateX(var(--a))}',
  y: 'from{transform:translateY(calc(var(--a)*-1))}to{transform:translateY(var(--a))}',
  front: '0%,50%{opacity:1}50.01%,to{opacity:0}',
  blink: 'from{opacity:.75}to{opacity:.15}',
  glow: 'from{opacity:1}to{opacity:.72}',
  swell: 'from{transform:scale(1)}to{transform:scale(1.18)}',
  wave: '0%{opacity:0;transform:scale(.12)}20%{opacity:.7}to{opacity:0;transform:scale(1)}',
  flow: 'to{stroke-dashoffset:var(--a)}',
  trace: '0%{opacity:0;stroke-dashoffset:1}6%{opacity:1}40%,88%{opacity:1;stroke-dashoffset:0}to{opacity:0;stroke-dashoffset:0}',
  fly: '0%{opacity:0;transform:none}8%,44%{opacity:1}60%,to{opacity:0;transform:translateX(var(--a))}',
  // dim while it is behind the text on the left
  cross: '0%{opacity:0;transform:none}6%,38%{opacity:.25}52%,82%{opacity:1}92%,to{opacity:0;transform:translateX(var(--a))}',
  shade: '0%,8%{transform:translateX(-50px)}42%,58%{transform:none}92%,to{transform:translateX(50px)}',
  phase: '0%{transform:translateX(-50px)}to{transform:translateX(50px)}',
  flash: '0%,38%{opacity:0}43%{opacity:1}50%,to{opacity:0}',
};

const FULL = ['comet', 'meteors']; // these cross the whole card instead of staying in the corner
const scale = (W, H) => Math.min(W * .1 + 23, W * .17, H * .31, 100) / 50;

/** How much width a paragraph gives up so it does not run over the picture. A narrow card has none to spare: there the picture sits below. */
export function spaceRoom(o) {
  const room = scale(o.width, o.height) * 117 - o.pad + 6;
  return o.space === 'none' || FULL.includes(o.space) || o.align === 'center' || o.width - room < o.width * .66 ? 0 : room;
}

/**
 * @param box {W, H, theme, c: colors of the theme, inside: what is behind the picture}
 * @returns {{defs?: string, back?: string, css?: string}}
 */
export function spaceScene(o, { W, H, theme, c, inside }) {
  if (o.space === 'none') return {};
  const moves = o.textMotion !== 'none' || o.cardMotion !== 'none', A = c.accent, K = c.kicker, T = c.title, dark = theme === 'dark', core = dark ? T : A, night = dark ? inside : T, shine = dark ? T : inside, used = new Set();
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
  const ball = (r, fill = 'url(#sb)') => `<circle r="${r}" fill="${inside}"/><circle r="${r}" fill="${fill}"/>`;
  const BODY = light('sb', A, [[0, .95], [.55, .6], [1, .22]], ' cx=".32" cy=".28" r=".85"');
  const GLOW = light('sg', A, [[0, .55], [.45, .16], [1, 0]]);
  const glow = (r) => `<circle r="${r}" fill="url(#sg)"/>`;
  const path = (a, b, strength = .35) => `<ellipse rx="${a}" ry="${b}" fill="none" stroke="${A}" stroke-opacity="${strength}" stroke-width=".8"/>`;
  /**
   * A body going around the middle: across and down are two swings a quarter of a turn apart, which makes an ellipse.
   * @returns {[string, string]} what goes behind the middle and what goes in front, since the body passes on both sides
   */
  const orbit = (a, b, seconds, at, shape) => {
    const x = n2(-a * Math.cos(at * 2 * Math.PI)), y = n2(b * Math.sin(at * 2 * Math.PI));
    const body = () => `<g transform="translate(${x} 0)"${play('x', seconds, { at, ease: SINE, alternate: true, a: `${a}px` })}><g transform="translate(0 ${y})"${play('y', seconds, { at: at + .25, ease: SINE, alternate: true, a: `${b}px` })}>${shape}</g></g>`;
    return [body(), `<g opacity="${at % 1 <= .5 ? 1 : 0}"${play('front', seconds, { at })}>${body()}</g>`];
  };

  /** Strong on the side of the light, gone on the other. */
  const fade = (id, r, a, color = A) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${-r}" y1="0" x2="${r}" y2="0"><stop offset=".08" stop-color="${color}" stop-opacity="0"/><stop offset=".5" stop-color="${color}" stop-opacity="${n2(a * .35)}"/><stop offset="1" stop-color="${color}" stop-opacity="${a}"/></linearGradient>`;
  const backlit = (r) => {
    const at = (id, x, y, size, stops) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n2(x * r)}" cy="${n2(y * r)}" r="${n2(size * r)}">${stops.map(([p, color, a]) => `<stop offset="${p}" stop-color="${color}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
    return at('sd', .82, -.57, 1.8, (dark ? [1, .9, .42, .13, .05, .04] : [.95, .88, .68, .46, .3, .22]).map((a, i) => [[0, .22, .45, .64, .85, 1][i], '#fff', a]))
      + at('se', .95, -.66, 1.5, [[0, '#fff', 1], [.5, '#fff', .55], [1, '#fff', 0]])
      + at('sh', .7, -.49, 1.75, [[0, .5], [.3, .3], [.6, .09], [.82, .02], [1, 0]].map(([p, a]) => [p, A, n2(a * (dark ? 1 : .45))])) + at('sf', .82, -.57, .75, [[0, shine, .75], [.25, A, dark ? .35 : .12], [1, A, 0]])
      + `<mask id="sn" maskUnits="userSpaceOnUse" x="-60" y="-60" width="120" height="120"><circle r="${r}" fill="url(#sd)"/></mask><mask id="sr" maskUnits="userSpaceOnUse" x="-60" y="-60" width="120" height="120"><circle r="60" fill="url(#se)"/></mask>`
      + `<clipPath id="sc"><circle r="${r}"/></clipPath><clipPath id="sx"><path clip-rule="evenodd" d="M-90 -90H90V90H-90zM${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z"/></clipPath><filter id="sz" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.5"/></filter>`;
  };
  /** A ball with a few wide bands [y, height, strength], then its edge of light. */
  const world = (r, bands, over = '') => `<circle cx="${n2(.7 * r)}" cy="${n2(-.49 * r)}" r="${n2(1.75 * r)}" fill="url(#sh)"${play('glow', 9, { ease: SINE, alternate: true })}/><circle r="${r}" fill="${dark ? c.bg2 : inside}" fill-opacity="${dark ? .8 : 1}"/><g mask="url(#sn)"><g clip-path="url(#sc)"><circle r="${r}" fill="${A}"/>`
    + bands.map(([y, h, a]) => `<path d="M${-r} ${y - 4}Q0 ${y + 5} ${r} ${y - 4}V${y + h - 4}Q0 ${y + h + 6} ${-r} ${y + h - 4}z" fill="${night}" fill-opacity="${a}"/>`).join('')
    + `${over}</g></g>`
    + `<g mask="url(#sr)" fill="none" stroke="${shine}"><circle r="${r - .2}" stroke="${A}" stroke-width="3" filter="url(#sz)"/><circle r="${r - .4}" stroke-width=".9"/></g><circle cx="${n2(.82 * r)}" cy="${n2(-.57 * r)}" r="${n2(.75 * r)}" fill="url(#sf)"${play('glow', 9, { ease: SINE, alternate: true })}/>`;

  const star = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${core}"/>`;
  // drawn around 0,0 inside a circle of about 50; comet and meteors use the whole card instead
  const scenes = {
    // both planets are lit from behind, up on the right: half of the ball melts into the card
    planet: () => {
      const r = 35, moon = orbit(54, 11.4, 22, .07, `<circle r="4.6" fill="${inside}"/><circle r="4.6" fill="url(#sm)"/>`);
      return { defs: backlit(r) + fade('so', 55, .7) + fade('sm', 5, 1, T), draw: `<g transform="rotate(-16)"><g clip-path="url(#sx)">${moon[0]}<path d="M-54 0A54 11.4 0 0 1 54 0" fill="none" stroke="url(#so)" stroke-width=".7"/></g>${world(r, [[-21, 7, .2], [-7, 4, .13], [4, 10, .26], [21, 5, .16]])}`
        + `<path d="M-54 0A54 11.4 0 0 0 54 0" fill="none" stroke="url(#so)" stroke-width=".9"/>${moon[1]}</g>` };
    },
    rings: () => {
      const r = 30, bands = [[40, 8.8, 1.6, .55], [46, 10.2, 5.6, .85], [53, 11.8, 1.2, .6]];
      const half = (front) => bands.map(([a, b, width, strength]) => `<path d="M${-a} 0A${a} ${b} 0 0 ${front ? 0 : 1} ${a} 0" fill="none" stroke="url(#so)" stroke-opacity="${front ? strength : n2(strength * .55)}" stroke-width="${width}"/>`).join('');
      // one glint of light runs along the widest ring
      const glint = (front, at) => `<path d="M${front ? -46 : 46} 0A46 10.2 0 0 0 ${front ? 46 : -46} 0" fill="none" stroke="url(#st)" stroke-opacity="${front ? 1 : .5}" stroke-width="1.6" stroke-linecap="round" pathLength="100" stroke-dasharray="9 191" stroke-dashoffset="${-at * 200}"${play('flow', 18, { at, a: -200 })}/>`;
      return { defs: backlit(r) + fade('so', 54, .95) + fade('st', 50, .95, shine), draw: `<g transform="rotate(-18)"><g clip-path="url(#sx)">${half(false)}${glint(false, .62)}</g>${world(r, [[-16, 5, .18], [-5, 3, .12], [12, 7, .22]], `<path d="M${-r} 3Q0 17 ${r} 3" fill="none" stroke="${inside}" stroke-opacity=".5" stroke-width="3.4"/>`)}${half(true)}${glint(true, .12)}</g>` };
    },
    system: () => {
      const bodies = [[19, 6, 5, .1, 2.2, K], [33, 10.5, 9, .42, 3.4, T], [50, 16, 15, .8, 4.4, A]].map(([a, b, s, at, r, color]) => orbit(a, b, s, at, ball(r, color)));
      return { defs: BODY + GLOW, draw: `<g transform="rotate(-14)">${path(19, 6)}${path(33, 10.5)}${path(50, 16)}${bodies.map((b) => b[0]).join('')}<g${play('swell', 4.5, { ease: SINE, alternate: true })}>${glow(30)}</g><circle r="8.5" fill="${A}"/>${bodies.map((b) => b[1]).join('')}</g>` };
    },
    moon: () => ({
      defs: light('sb', T, [[0, .95], [.7, .7], [1, .45]], ' cx=".4" cy=".35" r=".8"') + GLOW + `<clipPath id="sc"><circle r="25"/></clipPath>`,
      draw: `${glow(50)}${ball(25)}<g fill="${inside}" fill-opacity=".28"><circle cx="-8" cy="-9" r="5"/><circle cx="7" cy="3" r="7"/><circle cx="-10" cy="9" r="3.4"/><circle cx="9" cy="-13" r="2.6"/><circle cx="1" cy="17" r="2.8"/></g>`
        + `<g clip-path="url(#sc)"><circle r="25.5" fill="${inside}" fill-opacity=".88" transform="translate(-20 0)"${play('phase', 14, { at: .3 })}/></g><circle r="25" fill="none" stroke="${T}" stroke-opacity=".3" stroke-width=".7"/>`,
    }),
    eclipse: () => ({
      defs: light('sg', A, [[0, .9], [.4, .75], [.6, .25], [1, 0]]) + light('sf', shine, [[0, 1], [.2, .7], [1, 0]]) + `<clipPath id="sc"><circle r="23.2"/></clipPath>`,
      draw: `<g transform="translate(5 -2) scale(.86)"><g${play('swell', 5, { ease: SINE, alternate: true })}><circle r="52" fill="url(#sg)"/></g><g${play('turn', 60)}><path d="${Array.from({ length: 12 }, (_, i) => { const t = i * Math.PI / 6, far = i % 2 ? 37 : 46; return `M${n2(Math.cos(t) * 27)} ${n2(Math.sin(t) * 27)}L${n2(Math.cos(t) * far)} ${n2(Math.sin(t) * far)}`; }).join('')}" stroke="${A}" stroke-opacity=".5" stroke-width=".9" stroke-linecap="round"/></g>`
        + `<circle r="23" fill="${A}"/><g clip-path="url(#sc)"><circle r="22" fill="${night}"${play('shade', 12, { at: .5 })}/></g><g transform="translate(-16 -16)"><circle r="13" fill="url(#sf)" opacity="0"${play('flash', 12, { at: .5 })}/></g></g>`,
    }),
    pulsar: () => ({
      defs: GLOW + `<linearGradient id="sl" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="58" y2="0"><stop stop-color="${A}" stop-opacity=".8"/><stop offset="1" stop-color="${A}" stop-opacity="0"/></linearGradient>`,
      draw: `${[0, 1, 2].map((i) => `<circle r="52" fill="none" stroke="${K}" stroke-width="1.2" vector-effect="non-scaling-stroke" opacity="${[.6, .35, .1][i]}" transform="scale(${[.4, .65, .9][i]})"${play('wave', 6, { at: [.32, .61, .9][i] })}/>`).join('')}`
        + `<g transform="rotate(-28)"><g${play('turn', 7)}><path d="M0 -1.5L58 -10V10L0 1.5z" fill="url(#sl)"/><path d="M0 -1.5L58 -10V10L0 1.5z" fill="url(#sl)" transform="rotate(180)"/></g><path d="M0 0C-34 -34 34 -34 0 0C-34 34 34 34 0 0M0 0C-60 -52 60 -52 0 0C-60 52 60 52 0 0" fill="none" stroke="${A}" stroke-opacity=".3" stroke-width=".8"/></g>${glow(22)}<circle r="5.5" fill="${core}"/>`,
    }),
    supernova: () => {
      const dust = Array.from({ length: 18 }, (_, i) => { const t = i * 2.4, r = 30 + (i * 7) % 22; return star(n2(Math.cos(t) * r), n2(Math.sin(t) * r), n2(.8 + (i % 3) * .4)); }).join('');
      const cloud = (r, color, a) => {
        // an uneven shell: soft curves through the middle of each pair of points
        const at = (i) => { const t = (i % 14) * Math.PI / 7, far = r * (1 + (i % 2 ? .1 : -.07) + .05 * Math.sin((i % 14) * 2.1)); return [Math.cos(t) * far, Math.sin(t) * far]; };
        const mid = (i) => at(i).map((v, j) => n2((v + at(i + 1)[j]) / 2)).join(' ');
        return `<path d="M${mid(0)}${Array.from({ length: 14 }, (_, i) => `Q${at(i + 1).map(n2).join(' ')} ${mid(i + 1)}`).join('')}z" fill="${color}" fill-opacity="${a}" stroke="${color}" stroke-opacity=".7" stroke-width="1.1"/>`;
      };
      return { defs: GLOW, draw: `<g opacity=".55" transform="scale(.75)"${play('wave', 7, { at: .72, ease: 'ease-out' })}>${cloud(48, A, .1)}</g><g opacity=".6" transform="scale(.5)"${play('wave', 7, { at: .35, ease: 'ease-out' })}>${cloud(44, K, .12)}</g><g opacity=".6" transform="scale(.82)"${play('wave', 7, { at: .6, ease: 'ease-out' })}>${dust}</g>`
        + `${glow(34)}<g${play('swell', 2.4, { ease: SINE, alternate: true })}><path d="M0 -30Q1.6 -1.6 30 0Q1.6 1.6 0 30Q-1.6 1.6 -30 0Q-1.6 -1.6 0 -30z" fill="${A}"/><path d="M0 -15Q1.2 -1.2 15 0Q1.2 1.2 0 15Q-1.2 1.2 -15 0Q-1.2 -1.2 0 -15z" fill="${shine}" transform="rotate(45)"/><circle r="4.5" fill="${shine}"/></g>` };
    },
    binary: () => {
      const one = orbit(24, 10, 6, .14, glow(22) + ball(8.5)), two = orbit(24, 10, 6, .64, `<circle r="6" fill="${T}"/>`);
      return { defs: BODY + GLOW, draw: `<g transform="rotate(-16)">${[.2, .53, .86].map((at) => `<ellipse rx="54" ry="30" fill="none" stroke="${K}" stroke-width="1.2" vector-effect="non-scaling-stroke" opacity="${n2(.7 * (1 - at) + .06)}" transform="scale(${n2(.12 + .88 * at)})"${play('wave', 6, { at })}/>`).join('')}${path(24, 10, .3)}${one[0]}${two[0]}${one[1]}${two[1]}</g>` };
    },
    galaxy: () => {
      const dots = Array.from({ length: 120 }, (_, i) => { const t = (i % 60) / 60, turn = t * 5.2 + (i < 60 ? 0 : Math.PI), r = 7 + t * 45, off = ((i * 37) % 11 - 5) * .7; return [n2(Math.cos(turn) * r + off), n2(Math.sin(turn) * r - off), n2(2.3 - t * 1.2 + (i % 3) * .25), [A, T, A, K][i % 4], n2(.95 - t * .5)]; });
      return { defs: GLOW, draw: `<g transform="rotate(-24) scale(1 .58)"><circle r="54" fill="url(#sg)"/><g${play('turn', 26)}>${dots.map(([x, y, r, color, a]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${a}"/>`).join('')}</g></g>${glow(17)}<ellipse rx="7" ry="5" transform="rotate(-24)" fill="${core}"/>` };
    },
    constellation: () => {
      const at = [[-16, 44], [-16, 2], [-16, -42], [18, -22], [24, 42]];
      return { defs: GLOW, draw: `<path d="M-16 44V-42L18 -22L-16 2L24 42" fill="none" stroke="${A}" stroke-opacity=".75" stroke-width="1.3" stroke-linejoin="round" pathLength="1" stroke-dasharray="1"${play('trace', 9, { at: .6 })}/>`
        + at.map(([x, y], i) => `<g transform="translate(${x} ${y})">${glow(11)}<g${play('swell', 3 + i * .4, { ease: SINE, alternate: true })}><path d="M0 -6Q.7 -.7 6 0Q.7 .7 0 6Q-.7 .7 -6 0Q-.7 -.7 0 -6z" fill="${core}"/></g></g>`).join('') };
    },
    satellite: () => ({
      defs: BODY + GLOW,
      draw: `<g transform="translate(26 62)">${glow(74)}${ball(44)}</g><g transform="translate(-8 -14)"><g transform="rotate(38)">${[.25, .58, .91].map((p) => `<path d="M34 -20A40 40 0 0 1 34 20" fill="none" stroke="${K}" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linecap="round" opacity="${n2(.75 * (1 - p) + .05)}" transform="scale(${n2(.12 + .88 * p)})"${play('wave', 3.6, { at: p })}/>`).join('')}</g>`
        + `<g${play('y', 6, { at: .25, ease: SINE, alternate: true, a: '2.5px' })}><g transform="rotate(-32)"><path d="M-8 0H8" stroke="${T}" stroke-width="1.4"/><g fill="${A}" fill-opacity=".35" stroke="${A}" stroke-width="1"><path d="M-27 -6H-9V6H-27zM-21 -6V6M-15 -6V6M9 -6H27V6H9zM15 -6V6M21 -6V6"/></g><rect x="-5.5" y="-7" width="11" height="14" rx="2" fill="${T}"/><path d="M-5 10Q0 15 5 10zM0 7V11" fill="${T}" stroke="${T}"/></g></g></g>`,
    }),
    comet: () => {
      const far = W * 1.25;
      return { defs: tail('st', A, .75) + GLOW, draw: `<g transform="translate(${n2(W * -.06)} ${n2(H)}) rotate(${n2(-Math.atan2(H * .4, W) * 180 / Math.PI)})"><g transform="translate(${n2(far * .6 / .92)} 0)"${play('cross', 10, { at: .6, a: `${n2(far)}px` })}>`
        + `<path d="M${n2(-W * .42)} 0Q-40 -7 0 -5.5A5.5 5.5 0 0 1 0 5.5Q-40 5 ${n2(-W * .42)} 0z" fill="url(#st)"/><path d="M${n2(-W * .26)} 12Q-40 8 0 0Q-40 2 ${n2(-W * .26)} 12z" fill="url(#st)" opacity=".6"/>${glow(26)}<circle r="4.8" fill="${T}"/></g></g>` };
    },
    meteors: () => {
      const fall = [[.5, .05, 74, 5, .3], [.72, -.1, 96, 6.5, .22], [.62, .3, 58, 7.5, .38], [.86, .3, 66, 5.8, .12], [.6, .5, 50, 8.4, .33], [.66, -.15, 60, 5.4, .8], [.75, .2, 80, 7, .75], [.55, .25, 64, 6, .9]];
      return { defs: tail('st', A, .95), draw: fall.map(([x, y, length, seconds, at]) => `<g transform="translate(${n2(x * W)} ${n2(y * H)}) rotate(36)"><g opacity="${at < .6 ? 1 : 0}" transform="translate(${n2(at / .6 * H * .95)} 0)"${play('fly', seconds, { at, a: `${n2(H * .95)}px` })}><rect x="${-length}" y="-.9" width="${length}" height="1.8" rx=".9" fill="url(#st)"/><circle r="1.9" fill="${T}"/></g></g>`).join('') };
    },
  };

  const { defs, draw } = scenes[o.space](), k = scale(W, H);
  const sky = SKY.map(([x, y, r], i) => `<circle cx="${n2(x * W)}" cy="${n2(y * H)}" r="${r}" fill="${A}" opacity=".75"${play('blink', 4 + i % 4, { ease: SINE, alternate: true })}/>`).join('');
  return {
    defs,
    back: `<g>${sky}${FULL.includes(o.space) ? draw : `<g transform="translate(${n2(W - k * 62)} ${n2(H - k * 60)}) scale(${n2(k)})">${draw}</g>`}</g>`,
    css: moves ? [...used].map((name) => `@keyframes ${name}{${FRAMES[name]}}`).join('') + css : '',
  };
}
