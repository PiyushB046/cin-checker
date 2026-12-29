// Connects the page to the checker. The text box is the only state that matters:
// every change re-reads it and redraws the results.

import { followPointer } from './backdrop.js';
import { checkIdentifier } from './check.js';
import { checkList, holdErrors, LINE_BREAK, MAX_ENTRIES, summarise, toCsv } from './list.js';
import { isBulkChange, lineAt } from './typing.js';
import { el, explainer, row } from './view.js';

const PAGE_SIZE = 100;
const REDRAW_MS = 150; // while typing, redraw at most this often
const EXAMPLE = [
  'L17110MH1973PLC019786',
  'U72900KA2010PTC086596',
  'AAA-1234',
  'U80102CG2017OPC008204',
  'L1711OMH1973PLC019786',
  'U65990MH2020PLN34363',
].join('\n');

const FILTERS = [
  ['all', 'All', () => true],
  ['valid', 'Valid', (e) => e.valid],
  ['invalid', 'Not valid', (e) => !e.valid],
  ['repeated', 'Repeated', (e) => e.repeatOf],
];

const $ = (id) => document.getElementById(id);
const list = $('list');

let entries = [];
let filter = 'all';
let shown = PAGE_SIZE;
let typingLine = null; // the line whose errors are being held back
let lastLength = 0;
let redrawTimer;
let pointerIsDown = false;
let drawn = new Map(); // row elements on the page, by what they show

const number = (n) => n.toLocaleString('en-IN');

function update() {
  clearTimeout(redrawTimer);
  const checked = checkList(list.value);
  entries = holdErrors(checked.entries, typingLine);
  lastLength = list.value.length;

  const has = entries.length > 0;
  document.body.classList.toggle('has-results', has);
  $('results').hidden = !has;
  $('clear').hidden = !list.value;
  $('try').hidden = Boolean(list.value); // it would replace what they typed
  $('limit').hidden = !checked.skipped;
  $('limit').textContent = `Only the first ${number(MAX_ENTRIES)} numbers are checked. About ${number(checked.skipped)} more were left out, so check those separately.`;

  const totals = summarise(entries);
  if (!totals[filter]) filter = 'all';
  if (!typingLine) announce();
  drawFilters(totals);
  drawRows();
}

/** Tells screen readers the totals, once typing has stopped. */
function announce() {
  const { all, valid, invalid } = summarise(entries);
  $('status').textContent = all ? `${number(all)} checked. ${number(valid)} valid, ${number(invalid)} not valid.` : '';
}

function drawFilters(totals) {
  const focused = $('filters').contains(document.activeElement) && document.activeElement.dataset.key;
  $('filters').replaceChildren(...FILTERS
    .filter(([key]) => key === 'all' || totals[key])
    .map(([key, label]) => el('button', {
      type: 'button', class: 'filter', 'aria-pressed': String(key === filter), 'data-key': key,
      onclick() {
        filter = key;
        shown = PAGE_SIZE;
        drawFilters(totals);
        drawRows();
      },
    }, label, el('span', { class: 'filter-count' }, number(totals[key])))));
  if (focused) $('filters').querySelector(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
}

const visible = () => entries.filter(FILTERS.find(([key]) => key === filter)[2]);

function drawRows() {
  const matching = visible();
  const next = matching.slice(0, shown).map(keepOrBuild);
  // Rows that still say the same thing stay in place, so an open Details, the
  // keyboard focus and a click in progress all survive a redraw.
  const keep = new Set(next);
  for (const old of [...$('rows').children]) if (!keep.has(old)) old.remove();
  next.forEach((node, i) => {
    if ($('rows').children[i] !== node) $('rows').insertBefore(node, $('rows').children[i] ?? null);
  });
  drawn = new Map(next.map((node, i) => [rowKey(matching[i], i), node]));
  drawMore(matching.length);
}

const rowKey = (e, i) => JSON.stringify([i, e.line, e.pasted, Boolean(e.typing), e.repeatOf]);
const keepOrBuild = (e, i) => drawn.get(rowKey(e, i)) ?? row(e, { onFix });

function drawMore(total) {
  const left = total - shown;
  $('more').hidden = left <= 0;
  $('more').textContent = `Show ${number(Math.min(left, PAGE_SIZE))} more of ${number(left)}`;
}

function showMore() {
  const firstNew = shown;
  shown += PAGE_SIZE;
  drawRows();
  $('rows').children[firstNew]?.querySelector('button')?.focus({ preventScroll: true });
}

function onFix(entry) {
  const lines = list.value.split(LINE_BREAK);
  const index = entry.line - 1;
  lines[index] = lines[index].replace(entry.pasted, () => entry.suggestion);
  list.value = lines.join('\n');
  finishTyping();
  $('status').textContent = `Line ${entry.line} changed to ${entry.suggestion}.`;
  $('filters').querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
}

function download() {
  if (typingLine) finishTyping();
  const url = URL.createObjectURL(new Blob([toCsv(visible())], { type: 'text/csv;charset=utf-8' }));
  el('a', { href: url, download: 'cin-check.csv' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setList(text) {
  list.value = text;
  filter = 'all';
  shown = PAGE_SIZE;
  finishTyping();
}

/** The line is finished: show its errors, if it has any. */
function finishTyping() {
  typingLine = null;
  update();
}

const cursorLine = () => lineAt(list.value, list.selectionStart);

list.addEventListener('input', (event) => {
  const line = cursorLine();
  const lineIsEmpty = !list.value.split(LINE_BREAK)[line - 1].trim();
  const isBulk = isBulkChange(event.inputType, list.value.length - lastLength);
  if (isBulk) shown = PAGE_SIZE;
  // A paste, or a new empty line after Enter: nothing is half-typed, so check now.
  if (lineIsEmpty || isBulk) return finishTyping();

  typingLine = line;
  lastLength = list.value.length;
  clearTimeout(redrawTimer);
  redrawTimer = setTimeout(update, REDRAW_MS);
});

// However long someone pauses, errors wait until they leave the line...
function finishIfLineLeft() {
  if (typingLine && cursorLine() !== typingLine) finishTyping();
}
list.addEventListener('keyup', finishIfLineLeft);
list.addEventListener('pointerup', finishIfLineLeft);
document.addEventListener('selectionchange', finishIfLineLeft);

// ...or leave the box. Switching to another window, perhaps to read the next
// number, keeps the box active, so that doesn't count.
list.addEventListener('blur', () => {
  if (!typingLine || document.activeElement === list) return;
  // Showing an error can move the page, so let a click land first.
  if (pointerIsDown) document.addEventListener('pointerup', finishAfterClick, { once: true });
  else finishAfterClick();
});
const finishAfterClick = () => setTimeout(() => {
  if (typingLine && document.activeElement !== list) finishTyping();
});
document.addEventListener('pointerdown', () => { pointerIsDown = true; }, true);
for (const name of ['pointerup', 'pointercancel']) {
  document.addEventListener(name, () => { pointerIsDown = false; }, true);
}
$('example').addEventListener('click', () => {
  setList(EXAMPLE);
  $('results-title').focus({ preventScroll: true }); // the button has just gone
});
$('clear').addEventListener('click', () => {
  setList('');
  list.focus();
});
$('more').addEventListener('click', showMore);
$('download').addEventListener('click', download);

$('guide-example').append(...explainer(checkIdentifier('L17110MH1973PLC019786')));
update(); // the browser may have restored text after a reload
if (location.hash === '#example') { // the introduction page's "See an example"
  history.replaceState(null, '', location.pathname); // so a reload doesn't bring it back
  if (!list.value) setList(EXAMPLE);
}
followPointer($('backdrop'));
