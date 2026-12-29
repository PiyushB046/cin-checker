// Code tables for characters 7-8 (state) and 13-15 (company type) of a CIN.
// MCA publishes no list we could find, so every code here except SK was
// confirmed on real company records, then compared with two outside sources.
// See "Where the rules come from" in README.md.

const state = (name, office) => ({ name, office });

export const STATES = {
  AN: state('Andaman & Nicobar Islands'),
  AP: state('Andhra Pradesh'),
  AR: state('Arunachal Pradesh'),
  AS: state('Assam'),
  BR: state('Bihar'),
  CH: state('Chandigarh'),
  CT: state('Chhattisgarh'),
  DD: state('Daman & Diu'),
  DL: state('Delhi'),
  DN: state('Dadra & Nagar Haveli'),
  GA: state('Goa'),
  GJ: state('Gujarat'),
  HP: state('Himachal Pradesh'),
  HR: state('Haryana'),
  JH: state('Jharkhand'),
  JK: state('Jammu & Kashmir'),
  KA: state('Karnataka'),
  KL: state('Kerala'),
  LD: state('Lakshadweep'),
  LH: state('Ladakh'),
  MH: state('Maharashtra'),
  ML: state('Meghalaya'),
  MN: state('Manipur'),
  MP: state('Madhya Pradesh'),
  MZ: state('Mizoram'),
  NL: state('Nagaland'),
  PB: state('Punjab'),
  PY: state('Puducherry'),
  RJ: state('Rajasthan'),
  SK: state('Sikkim'),
  TN: state('Tamil Nadu'),
  TR: state('Tripura'),
  UP: state('Uttar Pradesh'),
  WB: state('West Bengal'),

  // Three states have an older and a newer code. Both are in use.
  OR: state('Odisha'),
  OD: state('Odisha'),
  TG: state('Telangana'),
  TS: state('Telangana'),
  UR: state('Uttarakhand'),
  UT: state('Uttarakhand'),

  // Some codes name a registrar's office rather than the state.
  PN: state('Maharashtra', 'Pune'),
  TZ: state('Tamil Nadu', 'Coimbatore'),

  // Offices opened on 16 February 2026. Older companies moved to them carry
  // these codes too, so an early year with one of these is not a mistake.
  DC: state('Delhi', 'Delhi II'),
  ME: state('Maharashtra', 'Nagpur'),
  MR: state('Maharashtra', 'Mumbai II'),
  UW: state('Uttar Pradesh', 'Uttar Pradesh II, Noida'),
  WR: state('West Bengal', 'Kolkata II'),
};

// Codes people expect (often from number plates) that CINs do not use.
export const STATE_MIX_UPS = {
  CG: ['CT'],
  LA: ['LH'],
  UK: ['UR', 'UT'],
  UA: ['UR', 'UT'],
};

// note: extra background, shown in Details. caution: shown on the result itself.
const type = (label, detail, { isPrivate = false, note = null, caution = null } = {}) => ({ label, detail, isPrivate, note, caution });

export const COMPANY_TYPES = {
  PTC: type('Private', 'Private limited company', { isPrivate: true }),
  PLC: type('Public', 'Public limited company'),
  OPC: type('One Person Company', 'Private company with a single member', { isPrivate: true }),
  NPL: type('Not-for-profit', 'Section 8 company (formerly Section 25)'),
  GOI: type('Government (central)', 'Owned by the Government of India'),
  SGC: type('Government (state)', 'Owned by a state government'),
  FTC: type('Private, foreign-owned', 'Private subsidiary of a foreign company', { isPrivate: true }),
  FLC: type('Public, foreign-owned', 'Public subsidiary of a foreign company', {
    note: 'Many guides call FLC a “financial lease company”. The real FLC companies we checked are mostly Indian arms of foreign groups, such as BASF India, so we read it that way.',
  }),
  GAP: type('Public, by guarantee', 'Public company limited by guarantee, often an association'),
  GAT: type('Private, by guarantee', 'Private company limited by guarantee, often an association', { isPrivate: true }),
  ULL: type('Public, unlimited', 'Public company with unlimited liability'),
  ULT: type('Private, unlimited', 'Private company with unlimited liability', { isPrivate: true }),
  PLN: type('Nidhi', 'Public company that saves and lends among its own members'),

  // Not a real type, but MCA's data has it on at least one active company
  // (U45201GJ1994NIL023650). Calling that CIN invalid would mislead people.
  NIL: type('Not recorded', 'No company type in this CIN', {
    caution: 'Unusual: this CIN has NIL where the company type should be. It can still belong to a real company, so check the current record.',
  }),
};

export const TYPE_MIX_UPS = {
  PVT: ['PTC'],
  PTD: ['PTC'],
  PUB: ['PLC'],
};
