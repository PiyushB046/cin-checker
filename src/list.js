// Turns pasted text into a list of checked entries, and entries into a CSV.

import { checkIdentifier, currentYearInIndia, tidy } from './check.js';

export const MAX_ENTRIES = 10000;
export const LINE_BREAK = /\r\n|[\n\r\u2028\u2029]/;

const CIN_IN_TEXT = /(?<![A-Z\d])[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}(?![A-Z\d])/gi;
const LLPIN_IN_TEXT = /(?<![A-Z\d-])[A-Z]{3}-\d{4}(?![A-Z\d-])/gi;
const LABEL = /^(?:CIN|LLPIN)(?:\s*(?:NO|NUMBER))?\.?\s*[:#=]\s*|^(?:CIN|LLPIN)\s+(?=\S{7,})/i;
const BULLET = /^(?:\d{1,5}[.)]|[•*\-–])\s+/;

/**
 * One entry per identifier. A line copied from a spreadsheet may hold other
 * columns, or several numbers, so each line is searched before being checked whole.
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
  const found = cells.flatMap((cell) => {
    const exact = [...(cell.match(CIN_IN_TEXT) ?? []), ...(cell.match(LLPIN_IN_TEXT) ?? [])];
    if (exact.length) return exact;
    // Keep a damaged CIN in one column rather than dropping it silently.
    return /^[LU]\d[A-Z\d]{14,22}$/.test(tidy(cell)) ? [cell] : [];
  });
  if (found.length) return found;
  return [cells.length === 1 ? cells[0] : whole];
}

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
