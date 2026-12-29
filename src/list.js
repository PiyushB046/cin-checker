// Turns pasted text into a list of checked entries, and entries into a CSV.

import { checkIdentifier, currentYearInIndia, tidy } from './check.js';

export const MAX_ENTRIES = 10000;
export const LINE_BREAK = /\r\n|[\n\r\u2028\u2029]/;

// Numbers with the right shape, wherever they sit in a line. A CIN may be spaced out.
const CIN_IN_TEXT = /(?<![A-Z\d])[LU][ -]?\d{5}[ -]?[A-Z]{2}[ -]?\d{4}[ -]?[A-Z]{3}[ -]?\d{6}(?![A-Z\d])/gi;
const LLPIN_IN_TEXT = /(?<![A-Z\d\p{Pd}])[A-Z]{3}\p{Pd}\d{4}(?![A-Z\d\p{Pd}])/giu;
// Damaged numbers. Company names can hold digits too ("U4RAD Technologies LLP"),
// so a damaged CIN must be one long word with plenty of digits.
const LONG_WORD = /(?<![A-Z\d])[A-Z\d]{16,26}(?![A-Z\d])/gi;
// Every LLPIN seen so far starts with A. That is only used here, to tell a damaged
// one from an address such as "SCO-144". The rule itself accepts any letters.
const LLPIN_CELL = /^(?:A[A-Z]{1,3}\p{Pd}\d{4}|A[A-Z]{2}\p{Pd}\d{3,5}|A[A-Z\d]{2}\p{Pd}[A-Z\d]{4})$/iu;
const LLPIN_LIKE = /(?<![A-Z\d\p{Pd}])(?:[A-Z][A-Z\d]{1,3}\p{Pd}[A-Z\d]{2,6}|[A-Z]{2,4}\d{3,5})(?![A-Z\d\p{Pd}])/giu;
const LABEL = /^(?:CIN|LLPIN)(?:\s*(?:NO|NUMBER))?\.?\s*[:#=]\s*|^(?:CIN|LLPIN)\s+(?=\S{7,})/i;
const BULLET = /^(?:\d{1,5}[.)]|[•*\-–])\s+/;

/**
 * One entry per identifier. A line copied from a spreadsheet may hold other
 * columns, a company name or several numbers, so each line is searched before being
 * checked whole. A name beside a number is ignored. A mistake in the number is not.
 */
export function checkList(text, currentYear = currentYearInIndia()) {
  const entries = [];
  const firstSeen = new Map();
  let skipped = 0;

  text.split(LINE_BREAK).forEach((line, index) => {
    if (entries.length >= MAX_ENTRIES) {
      if (line.trim()) skipped += 1; // count only: reading every extra line is slow
      return;
    }
    if (!tidy(line)) return;
    for (const pasted of findIdentifiers(line)) {
      if (entries.length >= MAX_ENTRIES) {
        skipped += 1;
        continue;
      }
      const result = checkIdentifier(pasted, currentYear);
      const lineNumber = index + 1;
      const repeatOf = firstSeen.get(result.id) ?? null;
      if (!repeatOf && result.id) firstSeen.set(result.id, lineNumber);
      entries.push({ ...result, line: lineNumber, pasted, repeatOf });
    }
  });
  return { entries, skipped };
}

function findIdentifiers(line) {
  const whole = line.trim().replace(BULLET, '').replace(LABEL, '').trim();
  const cells = whole.split(/[,;|\t]/).map((c) => c.trim()).filter(Boolean);
  const found = cells.flatMap(clearNumbers);
  if (found.length) return found;
  const likely = likelyLlpins(whole, cells);
  if (likely.length) return likely;
  return [cells.length === 1 ? cells[0] : whole];
}

/** Numbers that can't be mistaken for part of a name, even if they are damaged. */
function clearNumbers(cell) {
  const exact = [...cell.matchAll(CIN_IN_TEXT), ...cell.matchAll(LLPIN_IN_TEXT)];
  const damaged = [...cell.matchAll(LONG_WORD)].filter(([word]) => digits(word) >= 8 && digits(word) <= word.length - 2);
  const clear = [...exact, ...damaged.filter((d) => !exact.some((e) => overlaps(d, e)))];
  if (clear.length) return clear.sort((a, b) => a.index - b.index).map(([text]) => text);

  const id = tidy(cell);
  const isSpacedOutCin = /^[LU]\d[A-Z\d]{14,22}$/.test(id) && digits(id) >= 8;
  const isLlpin = LLPIN_CELL.test(cell) && digits(cell) >= 3;
  return isSpacedOutCin || isLlpin ? [cell] : [];
}

/** With nothing certain in the line, the word or words most like an LLPIN. */
function likelyLlpins(line, cells) {
  const candidates = [...line.matchAll(LLPIN_LIKE)].filter(([word]) => digits(word) >= 2);
  const alone = candidates.filter(([word]) => cells.includes(word));
  if (alone.length) return alone.map(([word]) => word);

  // A name can hold a word like "WIN1000", so prefer a hyphen, then an A at the
  // start, then a place at either end of the line.
  const score = ({ 0: word, index }) => (/\p{Pd}/u.test(word) ? 4 : 0) + (/^A/i.test(word) ? 2 : 0)
    + (index === 0 || index + word.length === line.length ? 1 : 0);
  const [best] = candidates.sort((a, b) => score(b) - score(a));
  return best ? [best[0]] : [];
}

const digits = (text) => text.replace(/\D/g, '').length;
const overlaps = (a, b) => a.index < b.index + b[0].length && b.index < a.index + a[0].length;

/** Marks errors on the line being typed, so the page shows progress instead. */
export function holdErrors(entries, typingLine) {
  if (!typingLine) return entries;
  return entries.map((e) => (e.line === typingLine && !e.valid ? { ...e, typing: true, repeatOf: null } : e));
}

export function summarise(entries) {
  return {
    all: entries.length,
    valid: entries.filter((e) => e.valid).length,
    invalid: entries.filter((e) => !e.valid && !e.typing).length,
    repeated: entries.filter((e) => e.repeatOf).length,
  };
}

const CSV_COLUMNS = [
  ['Line', (e) => e.line],
  ['Pasted', (e) => e.pasted],
  ['Number', (e) => e.id],
  ['Valid format', (e) => (e.valid ? 'Yes' : 'No')],
  ['What is wrong', (e) => e.problems.join(' ')],
  ['Suggested fix', (e) => e.suggestion],
  ['Company or LLP', (e) => e.entity],
  ['Listed or unlisted', (e) => e.listing],
  ['State', (e) => e.state],
  ['Year of incorporation', (e) => e.year],
  ['Company type', (e) => e.type],
  ['Notes', (e) => [e.caution, e.repeatOf && `Repeat of line ${e.repeatOf}`].filter(Boolean).join(' ')],
];

export function toCsv(entries) {
  const rows = [CSV_COLUMNS.map(([name]) => name), ...entries.map((e) => CSV_COLUMNS.map(([, read]) => read(e)))];
  // The byte-order mark makes Excel read the file as UTF-8.
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

function csvCell(value) {
  let text = String(value ?? '');
  // Stop a spreadsheet running pasted text as a formula.
  if (/^[=+\-@\t]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
