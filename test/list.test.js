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

// Real names that start like a CIN: L or U, then a digit.
const TRICKY_NAMES = ['U4RAD TECHNOLOGIES LLP', 'U1ST HOSPITALITY LLP', 'U 7 HEALTH SERVICES LLP', 'U-1ST INVESTOR SERVICES LLP', 'L2 SEVENTY TECHNOLOGY LLP', '3C MANAGEMENT CONSULTANTS LLP', '365 SHOPPING MART LLP', 'WEB-360 SOLUTIONS LLP'];
const arrangements = (name, id) => [`${id}\t${name}`, `${name}\t${id}`, `${id}, ${name}`, `${id} ${name}`, `${name} ${id}`, `${name} (${id})`, `${name} - ${id}`];

test('a company name beside a correct number is not an error', () => {
  for (const name of TRICKY_NAMES) {
    for (const id of [RIL, 'AAR-6317']) {
      for (const line of arrangements(name, id)) {
        assert.deepEqual(run(line).map((e) => [e.id, e.valid]), [[id, true]], line);
      }
    }
  }
  assert.deepEqual(run('AAR6317 Some Name LLP').map((e) => e.id), ['AAR-6317']);
  assert.deepEqual(run('Reliance L17110 MH 1973 PLC 019786').map((e) => e.id), [RIL]);
});

test('a company name beside a wrong number shows only the real error', () => {
  const wrong = [
    ['L17110XX1973PLC019786', /State: .*“XX”/],
    ['U99999MH9999PLC000648', /9999.*isn’t a real year/],
    ['L1711OMH1973PLC019786', /character 6 is “O”/],
    ['L17110MH1973PLC01978', /This has 20, 1 too few/],
    ['17110MH1973PLC019786', /This has 20, 1 too few/],
    ['AAA-123', /ends with 4 digits. This has 3/],
    ['MR-4344', /starts with 3 letters. This has 2/],
    ['AAAC-1162', /starts with 3 letters. This has 4/],
    ['AAB-709I', /character 7 is “I”/i],
    ['AA0-1694', /character 3 is “0”/i],
  ];
  for (const name of ['Reliance Industries Ltd', ...TRICKY_NAMES.slice(0, 7)]) {
    for (const [id, reason] of wrong) {
      for (const line of arrangements(name, id)) {
        const list = run(line);
        assert.equal(list.length, 1, line);
        assert.equal(list[0].pasted, id, line);
        assert.equal(list[0].valid, false, line);
        assert.match(list[0].problems.join(' '), reason, line);
      }
    }
  }
});

test('a word in the name is never checked instead of the real number', () => {
  for (const [line, id] of [
    ['WIN1000 CONSULTING LLP AAF-618', 'AAF-618'],
    ['AAF-618 WIN1000 CONSULTING LLP', 'AAF-618'],
    ['MEDI365 LIMITED LIABILITY PARTNERSHIP AAK-173', 'AAK-173'],
    ['PLOT NO-256 & 257, SECTOR 10, KHARGHAR AAL-549', 'AAL-549'],
  ]) assert.deepEqual(run(line).map((e) => [e.pasted, e.valid]), [[id, false]], line);
});

test('an address beside a number is not an error', () => {
  for (const id of [RIL, 'AAR-6317']) {
    assert.deepEqual(run(`${id}\tSome Name LLP\tSCO-144, PL-1363, Sector-34A, 160022-India`).map((e) => e.valid), [true]);
  }
});

test('a wrong number beside a correct one is still reported', () => {
  assert.deepEqual(run(`${RIL}, L17110MH1973PLC01978`).map((e) => e.valid), [true, false]);
  assert.deepEqual(run(`L17110MH1973PLC01978 ${RIL}`).map((e) => e.valid), [false, true]);
  assert.deepEqual(run(`${RIL}, AAA-123`).map((e) => e.valid), [true, false]);
});

test('a name with no number is still an error', () => {
  for (const name of ['Reliance Industries Ltd', 'U4RAD TECHNOLOGIES LLP']) {
    assert.deepEqual(run(name).map((e) => e.valid), [false], name);
  }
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
