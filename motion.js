// Optional movement for a card, in plain CSS: GitHub shows cards as <img>, where scripts and hover do not work.
// What is written in the attributes is always the finished card. The CSS only plays the way there, and only for
// readers who did not ask their system for less motion, so nothing depends on it.

export const TEXT_MOTIONS = ['none', 'fade', 'rise', 'slide', 'wipe', 'focus', 'letters', 'type', 'draw', 'flicker', 'wave'];
export const CARD_MOTIONS = ['none', 'trace', 'scan', 'breathe', 'ripple', 'spark', 'sheen', 'pop', 'line', 'load', 'twinkle', 'orbit', 'guides', 'sun', 'curtain', 'doodle', 'tide'];
/** These bring the card in, so repeating them would keep hiding it. */
export const PLAYS_ONCE = ['none', 'pop', 'curtain'];

const n2 = (n) => Math.round(n * 100) / 100;
const OUT = 'cubic-bezier(.2,.7,.2,1)';

// text ------------------------------------------------------------------------
// The title gets the effect; the rest only comes in softly, so one thing at a time asks for attention.
const REST = { rise: 'transform:translateY(8px)', slide: 'transform:translateX(-14px)' };
const TITLE = {
  wipe: { css: `.T{animation:T .9s ${OUT} both}@keyframes T{from{clip-path:inset(-30% 105% -30% -5%)}to{clip-path:inset(-30% -5% -30% -5%)}}` },
  focus: { css: `.T{animation:T .9s ${OUT} both}@keyframes T{from{opacity:0;filter:blur(8px)}to{opacity:1;filter:blur(0)}}` },
  // two short dips: far below the three flashes a second that can be harmful
  flicker: { css: '.T{animation:T 1.3s linear both}@keyframes T{0%{opacity:0}12%{opacity:.9}24%{opacity:.35}42%{opacity:1}62%{opacity:.6}80%,to{opacity:1}}' },
  letters: { split: true, css: `.T{transform-box:fill-box;transform-origin:50% 100%;animation:T .45s cubic-bezier(.2,1.4,.4,1) both}@keyframes T{from{opacity:0;transform:translateY(.4em) scale(.7)}to{opacity:1;transform:none}}` },
  type: { split: true, css: '.T{animation:T .01s linear both}@keyframes T{from{opacity:0}to{opacity:1}}' },
  draw: { split: true, stroke: true, css: '.T{stroke-dasharray:1;animation:T 1.2s ease-out both}@keyframes T{0%{stroke-opacity:1;stroke-dashoffset:1;fill-opacity:0}60%{stroke-opacity:1;stroke-dashoffset:0;fill-opacity:0}to{stroke-opacity:0;stroke-dashoffset:0;fill-opacity:1}}' },
  wave: { split: true, css: '.T{animation:T .9s ease-in-out both}@keyframes T{0%{opacity:0;transform:translateY(.3em)}40%{opacity:1;transform:translateY(-.18em)}70%{transform:translateY(.07em)}to{opacity:1;transform:none}}' },
};

/** How the text of one card comes in. Texts start from top to bottom, whatever the layout. */
export function textMotion(o) {
  const on = o.textMotion !== 'none', title = TITLE[o.textMotion], step = Math.min(.055, 1.3 / Math.max(1, [...o.title].length));
  const typed = [];
  let used = 0, lines = 0, cursor = '';
  const wait = (x, y) => n2(Math.min(1.4, .1 + y * .0018 + x * .0003));
  const at = (x, y) => (on ? ` class="t" style="animation-delay:${wait(x, y)}s"` : '');
  return {
    at,
    /** @param glyphs {d, x, w}[] of one line of the title */
    title(glyphs, { color, size, y, x }) {
      if (!title) return null;
      if (!title.split) return `<path class="T" style="animation-delay:${n2(.15 + lines++ * .3)}s" fill="${color}" d="${glyphs.map((g) => g.d).join('')}"/>`;
      const extra = title.stroke ? ` stroke="${color}" stroke-opacity="0" stroke-width="${n2(size * .03)}" pathLength="1"` : '';
      return `<g fill="${color}" font-size="${size}">${glyphs.map((g) => {
        const delay = n2(.2 + used++ * step);
        typed.push({ at: delay, x: g.x + g.w, y, size, from: x });
        return g.d ? `<path class="T" style="animation-delay:${delay}s" d="${g.d}"${extra}/>` : '';
      }).join('')}</g>`;
    },
    /** Goes above the text: the cursor of the typed title. */
    finish(color) {
      if (o.textMotion !== 'type' || !typed.length) return '';
      const { size, at: last } = typed.at(-1), total = n2(last + 2.4), first = typed[0];
      const stop = (t, x, y) => `${n2(t / total * 100)}%{transform:translate(${n2(x)}px,${n2(y)}px)}`;
      cursor = `.k{animation:k ${total}s step-end both,b ${total}s linear both}@keyframes k{${stop(0, first.from, first.y)}${typed.map((g) => stop(g.at, g.x, g.y)).join('')}to{transform:translate(${n2(typed.at(-1).x)}px,${n2(typed.at(-1).y)}px)}}`
        + `@keyframes b{${[[0, 1], [last + .5, 1], [last + .51, 0], [last + 1, 0], [last + 1.01, 1], [last + 1.5, 1], [last + 1.51, 0], [total, 0]].map(([t, v]) => `${n2(t / total * 100)}%{opacity:${v}}`).join('')}}`;
      return `<rect class="k" opacity="0" x="${n2(size * .08)}" y="${n2(size * -.78)}" width="${n2(size * .5)}" height="${n2(size * .95)}" fill="${color}"/>`;
    },
    get css() { return on ? `.t{animation:t .5s ${OUT} both}@keyframes t{from{opacity:0;${REST[o.textMotion] ?? ''}}to{opacity:1}}${title?.css ?? ''}${cursor}` : ''; },
  };
}

// card ------------------------------------------------------------------------
const STARS = [[.07, .16, 1.3], [.18, .74, .9], [.27, .3, 1], [.36, .88, 1.4], [.46, .12, .9], [.55, .62, 1.1], [.63, .26, 1.5], [.72, .8, 1], [.8, .42, 1.3], [.88, .14, 1], [.94, .66, 1.5], [.5, .4, .8]];

/**
 * The movement around the text.
 * @param box {W, H, c: colors of the theme, barH, title: area of the title or undefined}
 * @returns {{defs?: string, back?: string, edge?: string, front?: string, css?: string, whole?: string}}
 *   back goes under the text, edge over the border, front over everything; whole is the class that moves the card itself
 */
export function cardMotion(o, { W, H, c, barH, title }) {
  const loop = o.motionLoop && !PLAYS_ONCE.includes(o.cardMotion);
  // one run ends before five seconds, the limit for movement that a reader cannot pause
  const run = (name, seconds, { ease = 'ease-in-out', delay = 0, times = 1, alternate = false } = {}) => `animation:${name} ${seconds}s ${ease} ${delay}s ${loop ? 'infinite' : times}${alternate ? ' alternate' : ''} both`;
  const gradient = (id, color, stops, dir = '') => `<linearGradient id="${id}"${dir}>${stops.map(([at, a]) => `<stop offset="${at}" stop-color="${color}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
  const radial = (id, color, strength) => `<radialGradient id="${id}"><stop stop-color="${color}" stop-opacity="${strength}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
  const DOWN = ' x1="0" y1="0" x2="0" y2="1"';
  const thick = Math.max(2, o.borderWidth), ring = `x="${thick / 2}" y="${thick / 2}" width="${W - thick}" height="${H - thick}" rx="${n2(Math.max(0, Math.min(o.radius, W / 2, H / 2) - thick / 2))}" fill="none" stroke-width="${thick}" pathLength="1"`;

  const effects = {
    none: () => ({}),
    // the border is drawn once around
    trace: () => ({
      edge: `<rect class="m" opacity="0" ${ring} stroke="${c.accent}" stroke-dasharray="1"/>`,
      css: `.m{${run('m', 6)}}@keyframes m{0%{opacity:1;stroke-dashoffset:1}38%{opacity:1;stroke-dashoffset:0}60%,to{opacity:0;stroke-dashoffset:0}}`,
    }),
    // two lights chase each other along the border
    orbit: () => ({
      edge: [0, .5].map((from) => `<rect class="m" opacity="0" ${ring} stroke="${c.title}" stroke-linecap="round" stroke-dasharray=".14 .86" style="--f:${from}"/>`).join(''),
      css: `.m{${run('m', 4.5, { ease: 'linear' })}${loop ? ',n .6s both' : ',n 4.5s linear both'}}@keyframes m{from{stroke-dashoffset:var(--f)}to{stroke-dashoffset:calc(var(--f) - 1)}}@keyframes n{0%{opacity:0}${loop ? 'to{opacity:1}' : '12%,80%{opacity:1}to{opacity:0}'}}`,
    }),
    // a line of light reads the card from top to bottom
    scan: () => ({
      defs: gradient('m', c.accent, [[0, 0], [.94, .2], [.95, .7], [1, .7]], DOWN),
      back: `<rect class="m" y="-56" width="${W}" height="56" fill="url(#m)"/>`,
      css: `.m{${run('m', 6, { ease: 'linear' })}}@keyframes m{0%{transform:none}45%,to{transform:translateY(${H + 56}px)}}`,
    }),
    // the corner light swells and settles
    breathe: () => ({
      defs: radial('m', c.accent, .5),
      back: `<circle class="m" opacity="0" cx="${W}" cy="0" r="${n2(Math.min(W * .6, H * 1.3))}" fill="url(#m)"/>`,
      css: `.m{transform-origin:${W}px 0;${run('m', 4.6)}}@keyframes m{0%,to{opacity:0;transform:scale(.7)}50%{opacity:1;transform:scale(1.1)}}`,
    }),
    // rings open from the middle
    ripple: () => ({
      back: [0, .7, 1.4].map((delay) => `<circle class="m" opacity="0" style="animation-delay:${delay}s" cx="${W / 2}" cy="${H / 2}" r="${n2(Math.hypot(W, H) / 2)}" fill="none" stroke="${c.accent}" stroke-width="2" vector-effect="non-scaling-stroke"/>`).join(''),
      css: `.m{transform-origin:${W / 2}px ${H / 2}px;${run('m', loop ? 5 : 3.4, { ease: 'ease-out' })}}@keyframes m{0%{opacity:0;transform:scale(0)}15%{opacity:.22}${loop ? 70 : 100}%,to{opacity:0;transform:scale(1)}}`,
    }),
    // a spark climbs the left edge
    spark: () => ({
      defs: gradient('m', c.title, [[0, 0], [.3, .95], [1, 0]], DOWN),
      back: `<rect class="m" y="${H}" width="${Math.max(3, o.bar === 'left' ? o.barSize : 0)}" height="${n2(H * .5)}" fill="url(#m)"/>`,
      css: `.m{${run('m', 5)}}@keyframes m{0%,6%{transform:none}45%,to{transform:translateY(${n2(-H * 1.5)}px)}}`,
    }),
    // light slides over the surface
    sheen: () => ({
      defs: gradient('m', c.title, [[0, 0], [.5, .16], [1, 0]]),
      back: `<g transform="skewX(-18)"><rect class="m" x="${n2(-W * .4)}" width="${n2(W * .4)}" height="${H}" fill="url(#m)"/></g>`,
      css: `.m{${run('m', 6)}}@keyframes m{0%,5%{transform:none}40%,to{transform:translateX(${n2(W * 1.4 + H * .4)}px)}}`,
    }),
    pop: () => ({ whole: 'm', css: `.m{transform-origin:${W / 2}px ${H / 2}px;animation:m .6s cubic-bezier(.2,1.3,.4,1) both}@keyframes m{from{opacity:0;transform:scale(.92)}to{opacity:1;transform:none}}` }),
    // a line is drawn under everything and stays
    line: () => ({
      back: `<rect class="m" y="${H - 2}" width="${W}" height="2" fill="${c.accent}"/>`,
      css: `.m{transform-origin:0 0;${run('m', 3.6, { alternate: true, ease: OUT })}}@keyframes m{0%{transform:scaleX(0)}50%,to{transform:none}}`,
    }),
    // a page loading, with the pauses one has
    load: () => ({
      back: `<rect class="m" opacity="0" y="${barH}" width="${W}" height="3" fill="${c.accent}"/>`,
      css: `.m{transform-origin:0 0;${run('m', 6)}}@keyframes m{0%{opacity:1;transform:scaleX(0)}10%{transform:scaleX(.3)}18%{transform:scaleX(.36)}28%{transform:scaleX(.78)}34%{transform:scaleX(.82)}42%{opacity:1;transform:scaleX(1)}52%,to{opacity:0;transform:scaleX(1)}}`,
    }),
    // stars blink out of step, and one falls
    twinkle: () => ({
      defs: gradient('m', c.accent, [[0, 0], [1, .9]]),
      back: STARS.map(([x, y, r], i) => `<circle class="m" opacity=".6" style="animation-delay:${n2(i * .37 % 1.1)}s" cx="${n2(x * W)}" cy="${n2(y * H)}" r="${r}" fill="${c.accent}"/>`).join('')
        + `<g transform="translate(${n2(W * .55)} ${n2(H * -.08)}) rotate(24)"><rect class="n" opacity="0" width="70" height="1.6" rx=".8" fill="url(#m)"/></g>`,
      css: `.m{${run('m', 1.8, { times: 2, alternate: true })}}@keyframes m{from{opacity:.6}to{opacity:.12}}.n{${run('n', 7, { ease: 'ease-in', delay: .9 })}}@keyframes n{0%{opacity:0;transform:none}4%{opacity:1}16%,to{opacity:0;transform:translateX(${n2(W * .5)}px)}}`,
    }),
    // construction lines find the corner of the title
    guides: () => {
      const x = n2((title?.x ?? o.pad) - 5), y = n2(title ? title.y + title.h : H / 2);
      return {
        edge: `<g class="n" opacity="0" fill="none" stroke="${c.accent}"><path class="m" pathLength="1" stroke-dasharray="1" d="M0 ${y}H${W}"/><path class="m" pathLength="1" stroke-dasharray="1" d="M${x} 0V${H}"/><circle class="m" pathLength="1" stroke-dasharray="1" cx="${x}" cy="${y}" r="7"/></g>`,
        css: `.m{${run('m', 6)}}.n{${run('n', 6)}}@keyframes m{0%{stroke-dashoffset:1}30%,to{stroke-dashoffset:0}}@keyframes n{0%,42%{opacity:.6}58%,to{opacity:0}}`,
      };
    },
    // the sun comes up behind the corner and stays there
    sun: () => ({
      defs: `<radialGradient id="m"><stop stop-color="${c.accent}" stop-opacity=".34"/><stop offset=".55" stop-color="${c.metric}" stop-opacity=".2"/><stop offset="1" stop-color="${c.metric}" stop-opacity="0"/></radialGradient>`,
      back: `<circle class="m" cx="${n2(W * .84)}" cy="${H}" r="${n2(Math.min(W * .34, H * .8))}" fill="url(#m)"/>`,
      css: `.m{${run('m', 4.4, { alternate: true, ease: 'ease-out' })}}@keyframes m{from{opacity:0;transform:translateY(${n2(H * .6)}px)}70%,to{opacity:1;transform:none}}`,
    }),
    // a block of color uncovers the card
    curtain: () => ({
      front: `<rect class="m" opacity="0" width="${W}" height="${H}" fill="${c.accent}"/>`,
      css: `.m{animation:m .9s cubic-bezier(.7,0,.2,1) both}@keyframes m{0%{opacity:1;transform:none}99%{opacity:1;transform:translateX(${W}px)}to{opacity:0;transform:translateX(${W}px)}}`,
    }),
    // the title is underlined by hand, in place of the short line that timeline and stack cards have
    doodle: () => {
      const a = title ?? { x: o.pad, y: 0, w: W * .3, h: o.pad * .6 };
      const y = a.y + a.h + (o.type !== 'project' && o.underline ? 6 : 2), bit = a.w / 4;
      return {
        back: `<path class="m" pathLength="1" stroke-dasharray="1" fill="none" stroke="${c.metric}" stroke-width="2.5" stroke-linecap="round" d="M${n2(a.x)} ${n2(y + 1)}q${n2(bit / 2)} -4 ${n2(bit)} -1t${n2(bit)} 0t${n2(bit)} 0t${n2(bit)} -1"/>`,
        css: `.m{${run('m', 3.6, { alternate: true })}}@keyframes m{0%,18%{stroke-dashoffset:1}50%,to{stroke-dashoffset:0}}`,
      };
    },
    // two lines of waves pass each other at the bottom
    tide: () => {
      const wave = (y, color, a, name) => `<path class="${name}" fill="${color}" fill-opacity="${a}" d="M-96 ${n2(y)}${'q24 -9 48 0t48 0'.repeat(Math.ceil(W / 96) + 2)}V${H}H-96z"/>`;
      const floor = H - (o.bar === 'bottom' ? o.barSize : 0);
      return {
        back: wave(floor - 13, c.accent, .14, 'm') + wave(floor - 8, c.accent, .2, 'n'),
        css: `.m{${run('m', 4.8, { ease: loop ? 'linear' : 'ease-out' })}}.n{${run('m', 4.8, { ease: loop ? 'linear' : 'ease-out' })};animation-direction:reverse}@keyframes m{from{transform:none}to{transform:translateX(96px)}}`,
      };
    },
  };
  return effects[o.cardMotion]();
}
