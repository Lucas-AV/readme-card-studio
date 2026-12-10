// Turns public GitHub repositories into projects. The page only asks GitHub when the person clicks to search.
import { isLink } from './card.js';

/** A username, from "name", "@name" or a github.com address; empty when it cannot be one. */
export function userName(text) {
  const name = text.trim().replace(/^@/, '').replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').split(/[/?#]/)[0];
  return /^[a-z\d][a-z\d-]{0,38}$/i.test(name) ? name : '';
}

/** @returns {Promise<{user: object, repos: object[]}>} Errors have the message 'missing', 'limit' or 'network'. */
export async function findProfile(name, get = fetch) {
  const ask = async (path) => {
    let r;
    try { r = await get(`https://api.github.com/users/${name}${path}`, { referrerPolicy: 'no-referrer' }); } catch { throw new Error('network'); }
    if (!r.ok) throw new Error({ 404: 'missing', 403: 'limit', 429: 'limit' }[r.status] ?? 'network');
    return r.json();
  };
  // ponytail: the 100 most recently changed; page through the rest if someone misses an older one
  const [user, all] = await Promise.all([ask(''), ask('/repos?per_page=100&sort=pushed')]);
  const own = all.filter((r) => !r.fork && r.name.toLowerCase() !== name.toLowerCase()); // the one named after the user is the profile page
  return { user, repos: own.sort((a, b) => b.stargazers_count - a.stargazers_count || b.pushed_at.localeCompare(a.pushed_at)) };
}

// the card fonts have no emoji, and descriptions on GitHub often do
const plain = (s) => (s ?? '').replace(/:[a-z\d_+-]+:/g, '').replace(/\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F|[\u{1F3FB}-\u{1F3FF}\u200D\uFE0F]/gu, '').replace(/\s+/g, ' ').trim();

/** @param L (portuguese, english) => the one in use */
export function repoProject(r, L) {
  const name = r.name.replace(/[-_]+/g, ' ').trim(), stars = r.stargazers_count;
  return {
    title: name.charAt(0).toUpperCase() + name.slice(1),
    desc: plain(r.description),
    kicker: '',
    metric: stars >= 10 ? L(`${stars.toLocaleString('pt-BR')} estrelas no GitHub`, `${stars.toLocaleString('en')} stars on GitHub`) : '', // fewer than that is not a highlight
    stack: [r.language, ...(r.topics ?? []).filter((t) => t.toLowerCase() !== r.language?.toLowerCase()).slice(0, 3)].filter(Boolean).join(' · '),
    cta: L('Ver projeto ↗', 'View project ↗'),
    url: isLink(r.homepage ?? '') ? r.homepage.trim() : r.html_url,
  };
}

/** Name, line and links for the top of a README. */
export function profileTop(user) {
  const site = (user.blog ?? '').trim(), url = site && !/^https?:\/\//i.test(site) ? `https://${site}` : site;
  return {
    title: plain(user.name) || user.login,
    desc: plain(user.bio),
    links: [{ label: 'GitHub', url: user.html_url }, ...(isLink(url) ? [{ label: 'Site', url }] : [])],
  };
}
