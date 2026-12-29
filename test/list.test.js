import test from 'node:test';
import assert from 'node:assert/strict';
import { checkList, MAX_ENTRIES, summarise, toCsv } from '../src/list.js';

const RIL = 'L17110MH1973PLC019786';
const OLA = 'U72900KA2010PTC086596';
const run = (text) => checkList(text, 2026).entries;

test('empty input gives nothing', () => {
  assert.deepEqual(run(''), []);
  assert.deepEqual(run(' \n\t\n\u200B'), []);
});

test('keeps the pasted line numbers and marks repeats', () => {
  const list = run(`${RIL}\r\n\r\nAAA-1234\r\n${RIL.toLowerCase()}`);
  assert.deepEqual(list.map((e) => [e.line, e.repeatOf]), [[1, null], [3, null], [4, 1]]);
  assert.deepEqual(summarise(list), { all: 3, valid: 3, invalid: 0, repeated: 1 });
});

test('reads numbers out of messy lines', () => {
  for (const line of [`CIN: ${RIL}`, `CIN ${RIL}`, `1. ${RIL}`, `Reliance Industries\t${RIL}\tMumbai`, `Reliance, ${RIL}`, `- ${RIL},`, `Reliance (${RIL})`]) {
    assert.deepEqual(run(line).map((e) => e.id), [RIL], line);
  }
  assert.deepEqual(run(`${RIL}, ${OLA}`).map((e) => e.id), [RIL, OLA]);
  assert.deepEqual(run(`${RIL} ${OLA}`).map((e) => e.id), [RIL, OLA]);
  assert.deepEqual(run('LLPIN: AAA-1234').map((e) => e.id), ['AAA-1234']);
});

test('a real LLPIN that spells CIN is not mistaken for a label', () => {
  assert.equal(run('CIN-1234')[0].id, 'CIN-1234');
});

test('a damaged CIN beside other columns is not dropped', () => {
  const [entry] = run('Reliance\tL17110MH1973PLC01978');
  assert.equal(entry.valid, false);
  assert.match(entry.problems[1], /Registration number/);
});

test('long lists are capped, and the rest are counted', () => {
  const { entries, skipped } = checkList(`${RIL}\n`.repeat(MAX_ENTRIES + 7), 2026);
  assert.equal(entries.length, MAX_ENTRIES);
  assert.equal(skipped, 7);
});

test('the CSV carries the NIL caution', () => {
  const csv = toCsv(run('U45201GJ1994NIL023650'));
  assert.match(csv, /,Yes,/);
  assert.match(csv, /Not recorded,.*Unusual/);
});

test('CSV is quoted and cannot run formulas', () => {
  const csv = toCsv(run('=HYPERLINK("http://x")\nReliance'));
  assert.match(csv, /"'=HYPERLINK\(""http:\/\/x""\)"/);
  assert.equal(csv.trim().split('\r\n').length, 3);
});

test('500 mixed lines come back in order with the right totals', () => {
  const lines = Array.from({ length: 500 }, (_, i) => {
    const serial = String(i + 1).padStart(6, '0');
    return i % 10 === 9 ? `U72900XX2010PTC${serial}` : `U72900KA2010PTC${serial}`;
  });
  const list = run(lines.join('\n'));
  assert.deepEqual(summarise(list), { all: 500, valid: 450, invalid: 50, repeated: 0 });
  assert.equal(list[499].line, 500);
  assert.match(list[499].problems[0], /“XX”/);
});
