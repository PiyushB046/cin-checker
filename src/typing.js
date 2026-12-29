// Decides when a line is still being typed, and what to show meanwhile.

import { LINE_BREAK } from './list.js';

const BULK_CHANGES = new Set(['insertFromPaste', 'insertFromDrop', 'insertReplacementText', 'historyUndo', 'historyRedo']);
const BULK_LENGTH = 6;

/**
 * True for a paste, drop or undo. Some phone keyboards report a paste as
 * ordinary typing, so a jump of several characters at once counts too.
 */
export function isBulkChange(inputType, charactersAdded) {
  return BULK_CHANGES.has(inputType) || charactersAdded >= BULK_LENGTH;
}

/** The 1-based line the cursor is on. */
export function lineAt(text, cursor) {
  return text.slice(0, cursor).split(LINE_BREAK).length;
}

/**
 * How far along a half-typed number is, such as "14 of 21 characters".
 * Never an error, even when the count is over. Expects a tidied number, so an
 * LLPIN's hyphen is not counted.
 */
export function typingProgress(id) {
  const text = id.replaceAll('-', '');
  const typed = text.length;
  const target = expectedNumber(text);
  if (!target) return `${typed} character${typed === 1 ? '' : 's'} so far`;
  if (typed > target.length) return `${typed} characters (${target.name} has ${target.length})`;
  return `${typed} of ${target.length} characters`;
}

// L or U then a digit can only be a CIN. Up to three letters, or three letters
// then digits, is an LLPIN. Anything else is not clear enough to guess.
function expectedNumber(text) {
  if (/^[LU](\d|$)/.test(text)) return { name: 'a CIN', length: 21 };
  if (/^[A-Z]{1,3}$|^[A-Z]{3}\d/.test(text)) return { name: 'an LLPIN', length: 7 };
  return null;
}
