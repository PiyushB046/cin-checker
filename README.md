# CIN and LLPIN checker

Paste a list of Indian company numbers (CINs) and LLP numbers (LLPINs), one per line. For each one, the page shows:

- whether it is valid, and if not, exactly which part is wrong
- company or LLP
- listed or unlisted
- state
- year of incorporation
- company type

It also suggests a fix when there is a clear one, marks repeats, and exports the results as a CSV.

A pasted list is checked at once. While someone is typing, however slowly, the line shows only a neutral count, such as "14 of 21 characters" for a CIN or "5 of 7 characters" for an LLPIN. Errors appear once they move to another line or leave the box. A number that is already valid shows as valid straight away.

A company name or address beside a number is ignored, but a mistake in the number itself is still shown. In rare cases, a word like `AA-24` in a name is checked instead of a badly damaged LLPIN.

Everything runs in the browser. The list is never sent anywhere.

**"Valid" means correctly formed.** We know of no check digit in a CIN, so no format check can prove that a company exists or is still active. For that, each valid result links to its record on FileSure.

## Run it

There is nothing to install or build.

```sh
npm start     # needs Python; then open http://localhost:4180
npm test      # needs Node 20 or newer
```

If your computer calls Python `python3`, as most Macs do, run `python3 -m http.server 4180` instead of `npm start`.

GitHub runs the tests on every push (`.github/workflows/test.yml`).

## How it is built

Plain HTML, CSS and JavaScript modules, with no dependencies. The checking code knows nothing about the page, so it can be tested alone or reused, for example behind an API.

```
pasted text → list.js → check.js → app.js → view.js → page
              (split)   (explain)  (state)  (draw)
```

| File | Job |
|---|---|
| `index.html` | Introduction page, shown first |
| `check.html` | The checker |
| `src/codes.js` | State and company type codes |
| `src/industry.js` | Reads the industry code |
| `src/check.js` | Checks and explains one number |
| `src/list.js` | Splits pasted text, finds repeats, writes the CSV |
| `src/typing.js` | Tells typing from pasting, and counts progress on a half-typed number |
| `src/view.js` | Builds page elements |
| `src/backdrop.js` | Moves the light in the background with the mouse |
| `src/intro.js` | Starts the background on the introduction page |
| `src/app.js` | Connects the text box, filters and results |
| `scripts/check-register.js` | Runs the checker over a file of real CINs |

## Where the rules come from

We found no official public specification for the CIN, and online guides contradict each other. So the rules were tested against 120,000 real CINs from MCA company master data, published through data.gov.in.

**Result: 11 of the 120,000 are rejected.** Three of them are marked active, so a rejected number could still belong to a real company.

- Nine have the year `9999`, with no company name or date. Two are marked active. We can't verify them, so the error says `9999` isn't a real year and to check the official record.
- One has the year `9076`, probably a typing mistake in the register.
- One has the state code `DH`. It is marked active but named "Xyz Company Pvt Ltd", so it looks like test data.

One more, `U45201GJ1994NIL023650`, is listed as active but has `NIL` where the company type should be. Calling it invalid would mislead people, so `NIL` is accepted, shown as "Not recorded", and marked as unusual.

We then compared the state codes with two outside sources: [a count of 17,622 companies registered in October 2026](https://dev.to/datadaemon/how-many-companies-were-registered-in-india-in-october-2026-17622-new-companies-by-state-type-2h9b) and [a code list updated in November 2026](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html). Neither uses a code that is missing here.

The LLPIN rule (three letters, then four digits) was tested on 454,289 different real LLPINs. None that was printed correctly failed.

| Source | LLPINs |
|---|---|
| [India Data Portal](https://ckandev.indiadataportal.com/dataset/company-registrations), from MCA monthly reports, 2016 to February 2026 | 452,622 |
| Registrar strike-off notices republished by TaxGuru, not in the files above | 1,667 |

Some misprinted or badly scanned numbers in the notices did fail, such as `AAB-709I` and `MR-4344`.

The CIN records changed several decisions:

| Common belief | What real records show | What the checker does |
|---|---|---|
| Chhattisgarh is `CG` | Always `CT` | Rejects `CG` and suggests `CT` |
| A state has one code | Telangana, Odisha and Uttarakhand have two each | Accepts both |
| The code is always a state | `PN`, `TZ` and five 2026 codes name a registrar's office | Shows the state, and the office in Details |
| `FLC` is a "financial lease company" | Mostly Indian arms of foreign groups, such as BASF India | Reads it as foreign-owned, and says why |
| A listed company can't be `PTC` | A few real CINs are | Accepts it with a caution |
| One Person Companies start in 2013 | Some carry much earlier years | Doesn't check the year against the type |

The industry code is marked "likely", because MCA has used two versions of the industry list and the CIN doesn't say which.

## Validation limits

**What "Valid" can't tell you**

- It means the number is correctly formed. It doesn't prove that the company exists, is active, or is the one you meant.
- A wrong digit often still makes a well-formed number, and nothing in a CIN or LLPIN reveals that.
- The details come from the number itself. A CIN may not reflect a later change, so check the current record.
- An LLPIN holds no state, year or listing status, so the page says so instead of guessing.

**Where the rules could be wrong**

- MCA publishes no list of codes that we could find. A brand-new state or company type code is rejected until it is added to `src/codes.js`. The error names the exact code.
- The 120,000 CINs are a subset, so a rare code could be missing. `SK` (Sikkim) is accepted because guides list it, but we found no real CIN that uses it.
- `NIL` is accepted on the strength of one real record. Every other unknown company type is rejected.
- An LLPIN is accepted with **any three letters**. Every one in the India Data Portal files starts with `A`, but a later series might not. So a misread number such as `PAC-1234`, or an address such as `CTS-1805`, passes as an LLPIN.
- Only about 1,600 of the LLPINs tested are from before 2016, and none is from after February 2026.

**Known wrong results**

These are rare, and all involve a name or address on the same line as the number:

- A word like `AA-24` in a company name can be checked instead of a damaged LLPIN that comes after it.
- An address such as `CTS-1805` can show as an extra valid LLPIN. This happened on 17 of 120,000 CIN lines and 56 of 270,816 LLPIN lines that included addresses.
- If an LLPIN has lost a letter and has an address beside it, part of the address can get its own row. This happened on about 0.5% of such lines.
- An LLPIN typed with a space beside a name, such as `AAA 1234 Some Name`, is not recognised.

**What it doesn't check**

- Foreign company numbers (FCRNs), PANs, GSTINs and DINs are recognised and named, but not checked.
- Only the first 10,000 numbers are checked. The page says how many it left out.

**Browsers and devices tested**

- By hand: Safari on a phone and on a Mac, Firefox, and Android phones.
- Phone, tablet and laptop layouts, from 320 to 1366 pixels wide, were also checked at those sizes in a desktop browser.

The fonts load from Google Fonts. Without them the page uses system fonts.

## AI use

Built with Claude Code. The full, unedited chat is in [`ai-chats/claude-code-chat.md`](ai-chats/claude-code-chat.md). For easier reading, [`ai-chats/conversation-only.md`](ai-chats/conversation-only.md) has just the prompts and replies from it, word for word, without the tool calls and results. During research we also read the public READMEs of other CIN checkers. No code was taken from them.
