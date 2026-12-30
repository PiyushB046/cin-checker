// Builds page elements from checked entries. Pasted text is only ever set as
// text, never as HTML.

import { typingProgress } from './typing.js';

const LOOKUP_URL = 'https://www.filesure.in/search?q=';
let nextId = 0;

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

/** The number split into its parts, each with its meaning or its problem. */
export function breakdown(entry) {
  return el('dl', { class: `breakdown breakdown-${entry.parts.length}` },
    entry.parts.map((part) => el('div', { class: part.problem ? 'part part-bad' : 'part' },
      el('dt', {}, el('span', { class: 'mono code' }, shorten(part.text) || '–'), el('span', { class: 'part-label' }, part.label)),
      el('dd', {}, part.problem ? partProblem(part) : part.meaning))));
}

/** A number in large type. Each part links to its line in the breakdown below. */
export function explainer(entry) {
  const list = breakdown(entry);
  const lines = [...list.children];
  const links = entry.parts.map((part, i) => {
    lines[i].id = `part-${part.key}`;
    const show = () => [links, lines].forEach((group) => group.forEach((node, j) => node.classList.toggle('is-shown', i === j)));
    return el('a', {
      href: `#part-${part.key}`,
      'aria-label': `${part.text}. ${part.label}: ${part.meaning}`,
      onfocus: show,
      onpointerenter: show,
      onclick(event) {
        event.preventDefault(); // the line is already in view, so don't jump the page
        show();
      },
    }, part.text);
  });
  return [el('div', { class: 'big-fit' }, el('p', { class: 'big-number mono' }, links)), list];
}

// The part's name is already beside it, so drop it from the start of the message.
function partProblem({ label, problem }) {
  const text = problem.startsWith(`${label}: `) ? problem.slice(label.length + 2) : problem;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function row(entry, { onFix }) {
  if (entry.typing) return typingRow(entry);
  const detailId = `detail-${(nextId += 1)}`;
  const hasDetail = entry.valid || entry.parts.length > 1;
  const detail = hasDetail && el('div', { class: 'detail', id: detailId, hidden: true });

  const toggle = hasDetail && el('button', {
    type: 'button', class: 'link toggle', 'aria-expanded': 'false', 'aria-controls': detailId,
    'aria-label': `Details for ${shorten(entry.id)}`,
    onclick() {
      if (!detail.childNodes.length) detail.append(...detailContent(entry));
      detail.hidden = !detail.hidden;
      toggle.setAttribute('aria-expanded', String(!detail.hidden));
      toggle.textContent = detail.hidden ? 'Details' : 'Close';
      toggle.setAttribute('aria-label', `${toggle.textContent}${detail.hidden ? '' : ' details'} for ${shorten(entry.id)}`);
    },
  }, 'Details');

  return el('li', { class: entry.valid ? 'row' : 'row row-bad' },
    lineNumber(entry),
    el('span', { class: 'number mono' }, number(entry)),
    el('span', { class: 'result' }, entry.valid ? pill('good', 'Valid') : pill('bad', 'Not valid')),
    entry.valid ? facts(entry) : problems(entry, onFix),
    toggle || el('span', { class: 'toggle' }),
    detail);
}

function typingRow(entry) {
  return el('li', { class: 'row' },
    lineNumber(entry),
    el('span', { class: 'number mono' }, shorten(entry.pasted)),
    el('span', { class: 'result' }, el('span', { class: 'pill pill-wait' }, 'Typing')),
    el('div', { class: 'problems' },
      el('p', {}, typingProgress(entry.id)),
      el('p', { class: 'none' }, 'Checked when you start a new line or leave the box.')));
}

const lineNumber = (entry) => el('span', { class: 'line' }, el('span', { class: 'line-word' }, 'Line '), String(entry.line));

/** Keeps a very long paste from filling the page. The CSV still has all of it. */
const shorten = (text) => (text.length > 60 ? `${text.slice(0, 60)}…` : text);

function number(entry) {
  if (entry.valid) return entry.id;
  if (entry.parts.length < 2) return shorten(entry.pasted);
  return entry.parts.flatMap(markWrong);
}

/** Highlights only the wrong characters when they are known, else the whole part. */
function markWrong({ text, problem, wrongAt }) {
  if (!problem) return text;
  if (!wrongAt) return el('mark', {}, shorten(text) || '_');
  return [...text].map((c, i) => (wrongAt.includes(i) ? el('mark', {}, c) : c));
}

function pill(tone, text) {
  return el('span', { class: `pill pill-${tone}` }, el('span', { 'aria-hidden': 'true' }, tone === 'good' ? '✓' : '✕'), text);
}

function facts(entry) {
  const list = [
    ['Entity', entry.entity],
    ['Listing', entry.listing ?? none('Doesn’t apply')],
    ['State', entry.state ?? none('Not in number')],
    ['Year', entry.year ?? none('Not in number')],
    ['Type', entry.type],
  ];
  return el('div', { class: 'facts' },
    el('dl', { class: 'fact-list' },
      list.map(([label, value]) => el('div', {}, el('dt', {}, label), el('dd', {}, value)))),
    entry.caution && el('p', { class: 'caution' }, entry.caution),
    repeated(entry));
}

const none = (text) => el('span', { class: 'none' }, text);

const repeated = (entry) => entry.repeatOf && el('p', { class: 'repeat' }, `Same as line ${entry.repeatOf}`);

function problems(entry, onFix) {
  return el('div', { class: 'problems' },
    entry.problems.map((text) => el('p', {}, text)),
    entry.suggestion && el('p', { class: 'fix' },
      'Did you mean ', el('span', { class: 'mono' }, entry.suggestion), '? ',
      el('button', { type: 'button', class: 'link', onclick: () => onFix(entry) }, 'Use this')),
    repeated(entry));
}

function detailContent(entry) {
  return [
    breakdown(entry),
    entry.note && el('p', { class: 'note' }, entry.note),
    entry.valid && el('a', { class: 'button', href: LOOKUP_URL + encodeURIComponent(entry.id), target: '_blank', rel: 'noopener' },
      'Look up on FileSure', el('span', { class: 'sr-only' }, ' (opens in a new tab)')),
  ].filter(Boolean);
}
