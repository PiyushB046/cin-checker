import test from 'node:test';
import assert from 'node:assert/strict';
import { isBulkChange, lineAt, typingProgress } from '../src/typing.js';
import { checkIdentifier } from '../src/check.js';
import { checkList, holdErrors, summarise } from '../src/list.js';

test('pastes are told apart from typing', () => {
  assert.equal(isBulkChange('insertFromPaste', 1), true);
  assert.equal(isBulkChange('insertText', 21), true); // some phone keyboards
  assert.equal(isBulkChange('insertText', 1), false);
  assert.equal(isBulkChange('deleteContentBackward', -1), false);
});

test('finds the line the cursor is on', () => {
  assert.equal(lineAt('', 0), 1);
  assert.equal(lineAt('AAA-1234\nL17', 12), 2);
  assert.equal(lineAt('AAA-1234\n', 9), 2);
  assert.equal(lineAt('AAA-1234\nL17', 3), 1);
});

test('only the unfinished line is held back, and only if it has an error', () => {
  const { entries } = checkList('L171\nAAA-123\nAAA-1234', 2026);
  const held = holdErrors(entries, 2);
  assert.deepEqual(held.map((e) => Boolean(e.typing)), [false, true, false]);
  assert.deepEqual(summarise(held), { all: 3, valid: 1, invalid: 1, repeated: 0 });
  assert.deepEqual(holdErrors(entries, 3).map((e) => Boolean(e.typing)), [false, false, false]);
  assert.equal(holdErrors(entries, null), entries);
});

// What the page shows for a half-typed line: its progress, from the tidied number.
const progress = (typed) => typingProgress(checkIdentifier(typed, 2026).id);

test('a CIN counts towards 21', () => {
  assert.equal(progress('L'), '1 of 21 characters');
  assert.equal(progress('U7'), '2 of 21 characters');
  assert.equal(progress('L17110MH1973PL'), '14 of 21 characters');
  assert.equal(progress('l17110 mh 1973 pl'), '14 of 21 characters');
  assert.equal(progress('L17110XX1973PLC019786'), '21 of 21 characters');
});

test('an LLPIN counts towards 7, without its hyphen', () => {
  assert.equal(progress('A'), '1 of 7 characters');
  assert.equal(progress('AAA'), '3 of 7 characters');
  assert.equal(progress('AAA-'), '3 of 7 characters');
  assert.equal(progress('AAA-12'), '5 of 7 characters');
  assert.equal(progress('aaa12'), '5 of 7 characters');
  assert.equal(progress('LAB-1'), '4 of 7 characters'); // starts with L, but not a CIN
});

test('too many characters, or an unclear start, stays neutral', () => {
  assert.equal(progress('L17110MH1973PLC0197866'), '22 characters (a CIN has 21)');
  assert.equal(progress('AAA-12345'), '8 characters (an LLPIN has 7)');
  assert.equal(progress('1'), '1 character so far');
  assert.equal(progress('17110MH'), '7 characters so far');
  assert.equal(progress('Reliance'), '8 characters so far');
});

test('typing a number one key at a time never shows an error', () => {
  for (const full of ['L17110XX1973PLC019786', 'U72900KA2010PTC086596', 'AAA-1234', 'AAA-12345']) {
    for (let n = 1; n <= full.length; n += 1) {
      const [entry] = holdErrors(checkList(full.slice(0, n), 2026).entries, 1);
      assert.ok(entry.valid || entry.typing, full.slice(0, n));
    }
    const [left] = holdErrors(checkList(full, 2026).entries, null);
    assert.equal(left.valid, checkIdentifier(full, 2026).valid);
    assert.equal(left.typing, undefined);
  }
});
