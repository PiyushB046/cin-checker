// Decides when a line is still being typed, so its errors can wait.

import { LINE_BREAK } from './list.js';

/** How long someone must stop typing before the line counts as finished. */
export const PAUSE_MS = 1000;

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
