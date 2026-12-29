// Connects the page to the checker. The text box is the only state that matters:
// every change re-reads it and redraws the results.

import { checkIdentifier } from './check.js';
import { checkList, holdErrors, LINE_BREAK, MAX_ENTRIES, summarise, toCsv } from './list.js';
import { isBulkChange, lineAt, PAUSE_MS } from './typing.js';
import { breakdown, el, row } from './view.js';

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
let pauseTimer;

const number = (n) => n.toLocaleString('en-IN');

function update() {
  clearTimeout(redrawTimer);
  const checked = checkList(list.value);
  entries = holdErrors(checked.entries, typingLine);
  lastLength = list.value.length;
  shown = PAGE_SIZE;

  const has = entries.length > 0;
  document.body.classList.toggle('has-results', has);
  $('results').hidden = !has;
  $('clear').hidden = !list.value;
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
  $('filters').replaceChildren(...FILTERS
    .filter(([key]) => key === 'all' || totals[key])
    .map(([key, label]) => el('button', {
      type: 'button', class: 'filter', 'aria-pressed': String(key === filter), 'data-key': key,
      onclick() {
        filter = key;
        shown = PAGE_SIZE;
        drawFilters(totals);
        drawRows();
        $('filters').querySelector(`[data-key="${key}"]`).focus();
      },
    }, label, el('span', { class: 'filter-count' }, number(totals[key])))));
}

const visible = () => entries.filter(FILTERS.find(([key]) => key === filter)[2]);

function drawRows() {
  const matching = visible();
  $('rows').replaceChildren(...matching.slice(0, shown).map((e) => row(e, { onFix })));
  drawMore(matching.length);
}

function drawMore(total) {
  const left = total - shown;
  $('more').hidden = left <= 0;
  $('more').textContent = `Show ${number(Math.min(left, PAGE_SIZE))} more of ${number(left)}`;
}

function showMore() {
  const matching = visible();
  const next = matching.slice(shown, shown + PAGE_SIZE).map((e) => row(e, { onFix }));
  shown += PAGE_SIZE;
  $('rows').append(...next);
  drawMore(matching.length);
  next[0]?.querySelector('button')?.focus({ preventScroll: true });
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
  finishTyping();
}

/** Stop holding errors back, and show results for everything. */
function finishTyping() {
  clearTimeout(pauseTimer);
  typingLine = null;
  update();
}

const cursorLine = () => lineAt(list.value, list.selectionStart);

list.addEventListener('input', (event) => {
  const line = cursorLine();
  const lineIsEmpty = !list.value.split(LINE_BREAK)[line - 1].trim();
  // A paste, or a new empty line after Enter: nothing is half-typed, so check now.
  if (lineIsEmpty || isBulkChange(event.inputType, list.value.length - lastLength)) return finishTyping();

  typingLine = line;
  lastLength = list.value.length;
  clearTimeout(redrawTimer);
  clearTimeout(pauseTimer);
  redrawTimer = setTimeout(update, REDRAW_MS);
  pauseTimer = setTimeout(() => {
    // Redraw only if something was held back: a redraw closes any open Details.
    if (entries.some((e) => e.typing)) finishTyping();
    else {
      typingLine = null;
      announce();
    }
  }, PAUSE_MS);
});

// Clicking or using the arrow keys to reach another line also ends the wait.
for (const name of ['keyup', 'pointerup']) {
  list.addEventListener(name, () => {
    if (typingLine && cursorLine() !== typingLine) finishTyping();
  });
}

$('example').addEventListener('click', () => setList(EXAMPLE));
$('clear').addEventListener('click', () => {
  setList('');
  list.focus();
});
$('more').addEventListener('click', showMore);
$('download').addEventListener('click', download);

$('guide-example').append(breakdown(checkIdentifier('L17110MH1973PLC019786')));
update(); // the browser may have restored text after a reload
