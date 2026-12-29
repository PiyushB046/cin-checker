import test from 'node:test';
import assert from 'node:assert/strict';
import { checkIdentifier, currentYearInIndia } from '../src/check.js';
import { COMPANY_TYPES, STATES } from '../src/codes.js';

const check = (text) => checkIdentifier(text, 2026);
const facts = ({ entity, listing, state, year, type }) => [entity, listing, state, year, type];

test('decodes a listed public company', () => {
  const r = check('L17110MH1973PLC019786');
  assert.equal(r.valid, true);
  assert.deepEqual(facts(r), ['Company', 'Listed', 'Maharashtra', '1973', 'Public']);
});

test('accepts real CINs that stricter rules reject', () => {
  for (const cin of [
    'U72900KA2010PTC086596', // Ola
    'U01631ME2026PTC478180', // Nagpur office, opened in 2026
    'L52100MR1983PLC475431', // old company moved to a 2026 office
    'L33112MH1943FLC003972', // BASF India
    'U65990MH2020PLN343638', // Nidhi
    'U80102CT2017OPC008204', // Chhattisgarh is CT
    'U91110MH1981GAP024835',
    'U74999TS2010PTC206744',
    'L24200MH1988PTC048028', // Hikal: listed, but PTC
    'U00389BR1981PTC002639', // no industry recorded
  ]) assert.equal(check(cin).valid, true, cin);
});

test('listed with a private type is valid but noted', () => {
  assert.match(check('L24200MH1988PTC048028').caution, /Unusual/);
  assert.equal(check('U72900KA2010PTC086596').caution, null);
});

test('every state and company type code is accepted', () => {
  for (const s of Object.keys(STATES)) assert.equal(check(`U72900${s}2010PTC086596`).valid, true, s);
  for (const t of Object.keys(COMPANY_TYPES)) assert.equal(check(`U72900KA2015${t}086596`).valid, true, t);
});

test('9999 is rejected as a placeholder, not as a future year', () => {
  const r = check('U99999MH9999PLC000648'); // marked active, but with no name or date
  assert.equal(r.valid, false);
  assert.equal(r.suggestion, null);
  assert.deepEqual(r.problems, ['Year: 9999 (characters 9–12) isn’t a real year. Some older records seem to use it as a placeholder, so check the official record.']);
});

test('9076 and DH are still rejected with their own reasons', () => {
  assert.deepEqual(check('U99999MP9076PTC326481').problems, ['Year: 9076 (characters 9–12) is in the future.']);
  assert.deepEqual(check('U65191DH1888PLC000008').problems, ['State: we don’t recognise the code “DH” (characters 7–8).']);
});

test('any three letters are accepted in an LLPIN', () => {
  for (const id of ['AAA-1234', 'PAC-1234', 'ZZZ-9999']) assert.equal(check(id).valid, true, id);
});

test('NIL is accepted as “Not recorded”, with a caution', () => {
  const r = check('U45201GJ1994NIL023650'); // a real, active company
  assert.equal(r.valid, true);
  assert.deepEqual(r.problems, []);
  assert.deepEqual(facts(r), ['Company', 'Unlisted', 'Gujarat', '1994', 'Not recorded']);
  assert.match(r.caution, /Unusual.*NIL/);
  assert.equal(check('l45201gj1994nil023650').type, 'Not recorded');
});

test('NIL excuses nothing else, and other unknown types are still rejected', () => {
  assert.equal(check('U45201XX1994NIL023650').valid, false);
  assert.equal(check('U45201GJ2094NIL023650').valid, false);
  for (const type of ['XYZ', 'NUL', 'NLL', 'NIA', 'LTD', 'LLP', 'AAA']) {
    const r = check(`U45201GJ1994${type}023650`);
    assert.equal(r.valid, false, type);
    assert.match(r.problems[0], new RegExp(`don’t recognise the code “${type}”`));
  }
});

test('the industry reading depends on the year', () => {
  const industry = (cin) => check(cin).parts[1].meaning;
  assert.equal(industry('L17110MH1973PLC019786'), 'Likely textiles');
  assert.equal(industry('U17110MH2024PTC019786'), 'Likely paper products');
  assert.equal(industry('U99999MH1951PLC010002'), 'Not classified');
});

test('tidies case, spaces and dashes', () => {
  for (const text of ['  l17110mh1973plc019786 ', 'L17110 MH 1973 PLC 019786', 'L17110-MH-1973-PLC-019786', 'L17110MH1973PLC019786\u200B', '"L17110MH1973PLC019786"']) {
    assert.equal(check(text).id, 'L17110MH1973PLC019786');
    assert.equal(check(text).valid, true);
  }
});

test('names the part with a missing or extra character', () => {
  assert.deepEqual(check('L17110MH1973PLC01978').problems, [
    'A CIN has 21 characters. This has 20, 1 too few.',
    'Registration number: has 5 digits, needs 6.',
  ]);
  assert.match(check('L17110MH19733PLC019786').problems[1], /^Year: has 5 digits, needs 4/);
  assert.match(check('17110MH1973PLC019786').problems[1], /^Listing: has no letters, needs 1/);
});

test('21 characters with two parts the wrong length blames those parts', () => {
  const r = check('L17110MH197PLC0197866');
  assert.deepEqual(r.problems, ['Year: has 3 digits, needs 4.', 'Registration number: has 7 digits, needs 6.']);
});

test('finds lookalike characters and suggests a fix', () => {
  const r = check('L1711OMH1973PLC019786');
  assert.equal(r.valid, false);
  assert.deepEqual(r.problems, ['Industry: character 6 is “O”, but it should be a digit.']);
  assert.equal(r.suggestion, 'L17110MH1973PLC019786');
  assert.equal(check('117110MH1973PLC019786').suggestion, 'L17110MH1973PLC019786');
});

test('explains wrong codes, and only suggests fixes that work', () => {
  const cg = check('U80102CG2017OPC008204');
  assert.match(cg.problems[0], /don’t recognise the code “CG” \(characters 7–8\)\. Chhattisgarh is CT/);
  assert.equal(cg.suggestion, 'U80102CT2017OPC008204');
  assert.equal(check('U80102UK2024PTC008204').suggestion, 'U80102UT2024PTC008204');
  assert.equal(check('U80102UK2010PTC008204').suggestion, 'U80102UR2010PTC008204');
  assert.match(check('L17110XX1973PLC019786').problems[0], /“XX”/);
  assert.equal(check('L17110XX1973PLC019786').suggestion, null);
  assert.equal(check('U80102CG2017XYZ008204').suggestion, null);
  assert.equal(check('U80102MH2017PVT008204').suggestion, 'U80102MH2017PTC008204');
});

test('rejects impossible years and first letters', () => {
  assert.match(check('U72900KA2027PTC086596').problems[0], /future/);
  assert.equal(check('U72900KA2026PTC086596').valid, true);
  assert.match(check('U72900KA1849PTC086596').problems[0], /before 1850/);
  assert.match(check('X17110MH1973PLC019786').problems[0], /starts with L/);
});

test('reports every problem at once', () => {
  assert.equal(check('X17110XX2099ZZZ019786').problems.length, 4);
});

test('LLPINs decode without inventing a state or year', () => {
  for (const text of ['AAA-1234', 'aaa1234', 'AAA – 1234']) {
    const r = check(text);
    assert.equal(r.id, 'AAA-1234');
    assert.deepEqual(facts(r), ['LLP', null, null, null, 'Limited liability partnership']);
  }
});

test('explains broken LLPINs', () => {
  assert.deepEqual(check('AAA-123').problems, ['An LLPIN ends with 4 digits. This has 3.']);
  assert.deepEqual(check('AA-1234').problems, ['An LLPIN starts with 3 letters. This has 2.']);
  assert.equal(check('AAA-123O').suggestion, 'AAA-1230');
});

test('recognises other numbers and plain names', () => {
  assert.match(check('F07102').problems[0], /FCRN/);
  assert.match(check('AAAAA0000A').problems[0], /PAN/);
  assert.match(check('27AAAAA0000A1Z5').problems[0], /GSTIN/);
  assert.match(check('00001695').problems[0], /DIN/);
  for (const text of ['Reliance Industries Limited', '<b>hi</b>', '🙂', '12', 'constructor']) {
    assert.equal(check(text).kind, 'unknown', text);
    assert.equal(check(text).valid, false);
  }
});

test('the year follows India time', () => {
  assert.equal(currentYearInIndia(Date.UTC(2026, 11, 31, 18, 29)), 2026);
  assert.equal(currentYearInIndia(Date.UTC(2026, 11, 31, 18, 30)), 2027);
});
