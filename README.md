# CIN and LLPIN checker

Paste a list of Indian company numbers (CINs) and LLP numbers (LLPINs), one per line. For each one, the page shows:

- whether it is valid, and if not, exactly which part is wrong
- company or LLP
- listed or unlisted
- state
- year of incorporation
- company type

It also suggests a fix when there is a clear one, marks repeats, and exports the results as a CSV.

A pasted list is checked at once. While someone is typing, errors on that line wait until they pause for a second or move to another line.

Everything runs in the browser. The list is never sent anywhere.

**"Valid" means correctly formed.** We know of no check digit in a CIN, so no format check can prove that a company exists or is still active. For that, each valid result links to its record on FileSure.

## Run it

There is nothing to install or build.

```sh
npm start     # needs Python; then open http://localhost:4180
npm test      # needs Node 20 or newer
```

## How it is built

Plain HTML, CSS and JavaScript modules, with no dependencies. The checking code knows nothing about the page, so it can be tested alone or reused, for example behind an API.

```
pasted text → list.js → check.js → app.js → view.js → page
              (split)   (explain)  (state)  (draw)
```

| File | Job |
|---|---|
| `src/codes.js` | State and company type codes |
| `src/industry.js` | Reads the industry code |
| `src/check.js` | Checks and explains one number |
| `src/list.js` | Splits pasted text, finds repeats, writes the CSV |
| `src/typing.js` | Tells typing from pasting, so errors can wait |
| `src/view.js` | Builds page elements |
| `src/app.js` | Connects the text box, filters and results |
| `scripts/check-register.js` | Runs the checker over a file of real CINs |

## Where the rules come from

We found no official public specification for the CIN, and online guides contradict each other. So the rules were tested against 120,000 real CINs from MCA company master data, published through data.gov.in.

**Result: 12 of the 120,000 were rejected.**

- Ten have an impossible year (`9999` or `9076`).
- One has the state code `DH` and is named "Xyz Company Pvt Ltd", so it looks like test data.
- One may be a genuine company: `U45201GJ1994NIL023650` is listed as active but has `NIL` where the company type should be.

We then compared the state codes with two outside sources: [a count of 17,622 companies registered in October 2026](https://dev.to/datadaemon/how-many-companies-were-registered-in-india-in-october-2026-17622-new-companies-by-state-type-2h9b) and [a code list updated in November 2026](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html). Neither uses a code that is missing here.

The records changed several decisions:

| Common belief | What real records show | What the checker does |
|---|---|---|
| Chhattisgarh is `CG` | Always `CT` | Rejects `CG` and suggests `CT` |
| A state has one code | Telangana, Odisha and Uttarakhand have two each | Accepts both |
| The code is always a state | `PN`, `TZ` and five 2026 codes name a registrar's office | Shows the state, and the office in Details |
| `FLC` is a "financial lease company" | Mostly Indian arms of foreign groups, such as BASF India | Reads it as foreign-owned, and says why |
| A listed company can't be `PTC` | A few real CINs are | Accepts it with a caution |
| One Person Companies start in 2013 | Some carry much earlier years | Doesn't check the year against the type |

The industry code is marked "likely", because MCA has used two versions of the industry list and the CIN doesn't say which.

## Limits

- The 120,000 CINs are a subset, so a rare code could be missing. `SK` (Sikkim) is accepted but wasn't in the sample.
- MCA publishes no list of codes, so a brand-new one is rejected until it is added to `src/codes.js`. The error names the exact code.
- It checks the first 10,000 numbers and says how many it left out.
- Foreign company numbers (FCRNs), PANs, GSTINs and DINs are recognised and named, but not checked.
- The fonts load from Google Fonts. Without them the page uses system fonts.

## AI use

Built with Claude Code. The full, unedited chats are in `ai-chats/`. During research we also read the public READMEs of other CIN checkers. No code was taken from them.
