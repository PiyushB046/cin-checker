import test from 'node:test';
import assert from 'node:assert/strict';
import { isBulkChange, lineAt } from '../src/typing.js';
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
