// Checks one identifier and explains it. No page code here: text in, plain object out.

import { COMPANY_TYPES, STATES, STATE_MIX_UPS, TYPE_MIX_UPS } from './codes.js';
import { readIndustry } from './industry.js';

const CIN_LENGTH = 21;
const EARLIEST_YEAR = 1850; // India's first companies law
const PLACEHOLDER_YEAR = '9999'; // on a few nameless, undated records in MCA's data

const CIN_PARTS = [
  { key: 'listing', label: 'Listing', length: 1, kind: 'letter' },
  { key: 'industry', label: 'Industry', length: 5, kind: 'digit' },
  { key: 'state', label: 'State', length: 2, kind: 'letter' },
  { key: 'year', label: 'Year', length: 4, kind: 'digit' },
  { key: 'type', label: 'Company type', length: 3, kind: 'letter' },
  { key: 'registration', label: 'Registration number', length: 6, kind: 'digit' },
];

const LLPIN_PARTS = [
  { key: 'series', label: 'Series', length: 3, kind: 'letter' },
  { key: 'serial', label: 'Serial number', length: 4, kind: 'digit' },
];

const CIN_RUNS = /^([A-Z]*)(\d+)([A-Z]+)(\d+)([A-Z]+)(\d+)$/;
const LLPIN_RUNS = /^([A-Z]*)(\d*)$/;

// Characters that get mistyped or misread for each other.
const TO_DIGIT = { O: '0', Q: '0', I: '1', L: '1', Z: '2', S: '5', B: '8' };
const TO_LETTER = { 0: 'O', 1: 'I', 2: 'Z', 5: 'S', 8: 'B' };

const OTHER_IDS = [
  [/^F\d{5}$/, 'This looks like an FCRN, the number for a foreign company with an office in India.'],
  [/^[A-Z]{5}\d{4}[A-Z]$/, 'This looks like a PAN, a tax number.'],
  [/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/, 'This looks like a GSTIN, a GST registration number.'],
  [/^\d{8}$/, 'This looks like a DIN, a director’s number.'],
];

/** Year in India, so a check made on New Year's morning there is right everywhere. */
export function currentYearInIndia(now = Date.now()) {
  return new Date(now + 5.5 * 60 * 60 * 1000).getUTCFullYear();
}

/** Uppercase, with spaces, dashes and invisible characters removed. */
export function tidy(text) {
  return text.normalize('NFKC').toUpperCase().replace(/[\s\p{Pd}\p{Cf}\u2212'"`.]/gu, '');
}

export function checkIdentifier(text, currentYear = currentYearInIndia()) {
  const id = tidy(text);

  for (const [pattern, message] of OTHER_IDS) {
    if (pattern.test(id)) return notRecognised(id, `${message} It is not a CIN or LLPIN.`);
  }
  if (/^[A-Z]{3}\d{4}$/.test(id)) return validLlpin(id);
  if (looksLikeCin(id)) return checkCin(id, currentYear);
  if (looksLikeLlpin(id)) return brokenLlpin(id);
  if (!/\d/.test(id)) return notRecognised(id, 'This is text, not a CIN or LLPIN. Both contain digits.');
  return notRecognised(id, 'This is not a CIN or LLPIN. A CIN has 21 characters and an LLPIN has 7.');
}

// Loose on purpose: these only decide which kind of number someone meant to type.
function looksLikeCin(id) {
  if (!/\d/.test(id)) return false;
  return /^[LU]\d{4}/.test(id) || (id.length >= 16 && id.length <= 26 && !/[^A-Z\d]/.test(id) && /\d{4}/.test(id));
}

function looksLikeLlpin(id) {
  return id.length >= 5 && id.length <= 10 && /^[A-Z\d]+$/.test(id) && /^[A-Z]/.test(id) && /\d{2}/.test(id);
}

// ---------- CIN ----------

function checkCin(id, currentYear) {
  const mismatches = id.length === CIN_LENGTH ? wrongKindPositions(id, CIN_PARTS) : [];
  const suggestion = suggestCin(id, currentYear);

  // When a part has too many or too few characters, everything after it shifts.
  // Splitting where letters and digits change finds the part that is really wrong.
  // A lookalike slip (O for 0) would fool that, so a clean one-for-one fix wins.
  const useRuns = id.length !== CIN_LENGTH || (mismatches.length > 0 && !suggestion);
  const runs = useRuns ? id.match(CIN_RUNS)?.slice(1) : null;
  if (!runs && id.length !== CIN_LENGTH) return wrongLengthCin(id);

  const texts = runs ?? cut(id, CIN_PARTS);
  const parts = [];
  let start = 0;
  CIN_PARTS.forEach((spec, i) => {
    parts.push(readPart(spec, texts[i], start, currentYear));
    start += texts[i].length;
  });

  const value = Object.fromEntries(CIN_PARTS.map((spec, i) => [spec.key, texts[i]]));
  const industry = parts.find((p) => p.key === 'industry');
  if (!industry.problem) industry.meaning = readIndustry(value.industry, Number(value.year));

  const problems = parts.filter((p) => p.problem).map((p) => p.problem);
  if (problems.length) {
    if (id.length !== CIN_LENGTH) problems.unshift(lengthProblem(id));
    return { kind: 'cin', id, valid: false, entity: 'Company', parts, problems, suggestion };
  }

  const where = STATES[value.state];
  const type = COMPANY_TYPES[value.type];
  const caution = value.listing === 'L' && type.isPrivate
    ? `Unusual: it says listed, but ${value.type} is a private company type. A few real CINs are like this, so check the current record.`
    : type.caution;

  return {
    kind: 'cin',
    id,
    valid: true,
    entity: 'Company',
    listing: value.listing === 'L' ? 'Listed' : 'Unlisted',
    state: where.name,
    office: where.office,
    year: value.year,
    type: type.label,
    parts,
    problems: [],
    caution,
    note: type.note,
    suggestion: null,
  };
}

function readPart(spec, text, start, currentYear) {
  const part = { key: spec.key, label: spec.label, text, meaning: '', problem: null };
  const at = position(start, Math.max(text.length, 1));

  if (text.length !== spec.length) {
    part.problem = `${spec.label}: has ${count(text.length, spec.kind)}, needs ${spec.length}.`;
    return part;
  }
  const wrong = [...text].findIndex((c) => !isKind(c, spec.kind));
  if (wrong !== -1) {
    part.wrongAt = [...text].flatMap((c, i) => (isKind(c, spec.kind) ? [] : i));
    part.problem = `${spec.label}: character ${start + wrong + 1} is “${text[wrong]}”, but it should be a ${spec.kind}.`;
    return part;
  }

  const read = {
    listing() {
      if (text === 'L') part.meaning = 'Listed on a stock exchange';
      else if (text === 'U') part.meaning = 'Not listed on a stock exchange';
      else part.problem = `Listing: a CIN starts with L (listed) or U (unlisted), not “${text}”.`;
    },
    industry() {}, // needs the year too, so checkCin fills it in
    state() {
      const found = STATES[text];
      if (found) part.meaning = found.office ? `${found.name} (${found.office} office)` : found.name;
      else part.problem = `State: we don’t recognise the code “${text}” (${at}).${hint(STATE_MIX_UPS[text], (c) => STATES[c].name)}`;
    },
    year() {
      const year = Number(text);
      if (text === PLACEHOLDER_YEAR) part.problem = `Year: ${text} (${at}) isn’t a real year. Some older records seem to use it as a placeholder, so check the official record.`;
      else if (year > currentYear) part.problem = `Year: ${text} (${at}) is in the future.`;
      else if (year < EARLIEST_YEAR) part.problem = `Year: ${text} (${at}) is before ${EARLIEST_YEAR}, when India got its first companies law.`;
      else part.meaning = `Incorporated in ${text}`;
    },
    type() {
      const found = COMPANY_TYPES[text];
      if (found) part.meaning = found.detail;
      else part.problem = `Company type: we don’t recognise the code “${text}” (${at}).${hint(TYPE_MIX_UPS[text], (c) => COMPANY_TYPES[c].detail)}`;
    },
    registration() {
      part.meaning = 'Given by the Registrar of Companies';
    },
  };
  read[spec.key]();
  return part;
}

/** A corrected CIN, but only when the correction makes the whole number valid. */
function suggestCin(id, currentYear) {
  if (id.length !== CIN_LENGTH) return null;
  const texts = cut(repairLookalikes(id, CIN_PARTS), CIN_PARTS);
  const swap = (table, i) => {
    const options = table[texts[i]];
    // Uttarakhand has an older and a newer code. Real CINs switch at 2023.
    if (options) texts[i] = options.length > 1 && Number(texts[3]) >= 2023 ? options[1] : options[0];
  };
  swap(STATE_MIX_UPS, 2);
  swap(TYPE_MIX_UPS, 4);

  const fixed = texts.join('');
  const year = Number(texts[3]);
  const works = /^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/.test(fixed)
    && texts[2] in STATES && texts[4] in COMPANY_TYPES && year >= EARLIEST_YEAR && year <= currentYear;
  return works && fixed !== id ? fixed : null;
}

function wrongLengthCin(id) {
  const parts = [{ key: 'whole', label: 'Whole number', text: id, meaning: '', problem: lengthProblem(id) }];
  return { kind: 'cin', id, valid: false, entity: 'Company', parts, problems: [lengthProblem(id)], suggestion: null };
}

function lengthProblem(id) {
  const gap = id.length - CIN_LENGTH;
  return `A CIN has ${CIN_LENGTH} characters. This has ${id.length}, ${Math.abs(gap)} too ${gap > 0 ? 'many' : 'few'}.`;
}

// ---------- LLPIN ----------

function validLlpin(id) {
  const [series, serial] = cut(id, LLPIN_PARTS);
  return {
    kind: 'llpin',
    id: `${series}-${serial}`,
    valid: true,
    entity: 'LLP',
    listing: null,
    state: null,
    year: null,
    type: 'Limited liability partnership',
    parts: [
      { key: 'series', label: 'Series', text: series, meaning: 'Issued in order, with no meaning of its own', problem: null },
      { key: 'serial', label: 'Serial number', text: serial, meaning: 'Issued in order', problem: null },
    ],
    problems: [],
    caution: null,
    note: null,
    suggestion: null,
  };
}

function brokenLlpin(id) {
  const repaired = id.length === 7 ? repairLookalikes(id, LLPIN_PARTS) : id;
  const suggestion = /^[A-Z]{3}\d{4}$/.test(repaired) ? `${repaired.slice(0, 3)}-${repaired.slice(3)}` : null;
  const runs = suggestion ? null : id.match(LLPIN_RUNS)?.slice(1);
  const problems = [];

  if (suggestion) {
    const wrong = wrongKindPositions(id, LLPIN_PARTS)[0];
    problems.push(`Character ${wrong.index + 1} is “${id[wrong.index]}”, but it should be a ${wrong.kind}.`);
  } else if (runs) {
    if (runs[0].length !== 3) problems.push(`An LLPIN starts with 3 letters. This has ${runs[0].length}.`);
    if (runs[1].length !== 4) problems.push(`An LLPIN ends with 4 digits. This has ${runs[1].length}.`);
  } else {
    problems.push('An LLPIN is 3 letters then 4 digits, like AAA-1234.');
  }
  const parts = [{ key: 'whole', label: 'Whole number', text: id, meaning: '', problem: problems[0] }];
  return { kind: 'llpin', id, valid: false, entity: 'LLP', parts, problems, suggestion };
}

function notRecognised(id, message) {
  return { kind: 'unknown', id, valid: false, entity: null, parts: [], problems: [message], suggestion: null };
}

// ---------- helpers ----------

const isKind = (c, kind) => (kind === 'digit' ? /\d/ : /[A-Z]/).test(c);
const count = (n, kind) => (n === 0 ? `no ${kind}s` : `${n} ${kind}${n === 1 ? '' : 's'}`);
const position = (start, length) => (length === 1 ? `character ${start + 1}` : `characters ${start + 1}–${start + length}`);
const hint = (codes, name) => (codes ? ` ${name(codes[0])} is ${codes.join(' or ')}.` : '');

function cut(id, specs) {
  let start = 0;
  return specs.map(({ length }) => id.slice(start, (start += length)));
}

const kindsByPosition = (specs) => specs.flatMap(({ kind, length }) => Array(length).fill(kind));

function wrongKindPositions(id, specs) {
  return kindsByPosition(specs)
    .map((kind, index) => ({ kind, index }))
    .filter(({ kind, index }) => !isKind(id[index], kind));
}

function repairLookalikes(id, specs) {
  const chars = [...id];
  for (const { kind, index } of wrongKindPositions(id, specs)) {
    const swap = (kind === 'digit' ? TO_DIGIT : TO_LETTER)[chars[index]];
    chars[index] = swap ?? chars[index];
  }
  // A leading 1 is a misread L, not an I.
  if (specs === CIN_PARTS && id[0] === '1') chars[0] = 'L';
  return chars.join('');
}
