# Tolerance Lens

A Chrome extension that shows the tolerances McMaster-Carr product pages leave out. A product page
names the standard a part meets (ISO, ASME, DIN) but usually not the limits that standard gives;
Tolerance Lens looks them up for that exact part and shows them in a panel on the page, with the
standard each number comes from.

- Chrome Web Store: https://chromewebstore.google.com/detail/tolerance-lens/kfogdeeehmflcpehgjlihaphlmkhdbdh
- How to use it (30 s): https://www.youtube.com/watch?v=Rbpw4JMXJwU

Beta: verify critical tolerances against the standard before use.

## What it does with your browser

**It runs only on `mcmaster.com`, and it sends nothing anywhere unless you click "Report this page" and then "Send report".**

- **Permissions** ([`static/manifest.json`](static/manifest.json)): `*://*.mcmaster.com/*` to read the
  product's spec table and draw the panel, and `activeTab` to screenshot the tab for a report. Nothing else.
- **Network**: one call in the whole codebase, `fetch` in [`src/report.ts`](src/report.ts). It runs only
  when you send a report, and posts the screenshot, the page's HTML, its address and part number,
  the extension version, your note, and your email if you typed one, to the developer's Google Apps
  Script, which files it in a Google Sheet. That script is
  [`release/report-receiver.gs`](release/report-receiver.gs) (Sheet ID left out). No analytics, no
  tracking, no cookies.
- **Storage**: none about you or your browsing.

Check it yourself: `grep -rn "fetch(\|XMLHttpRequest\|sendBeacon" src`. The published build is not
minified (`minify: false` in [`build.mjs`](build.mjs)), so the code in the store package reads the same
as `src/`.

## How the numbers are derived

Each part family has an engine in [`src/engines/`](src/engines/) holding the standard's values, plus
a gate that serves them only when the page cites that standard **and** the size McMaster prints
matches the table row. When it can't be sure, the panel says "not covered" and why; it never guesses.
Fits (ISO 286) are computed from the standard's formulas. Dimension tables hold values only; no
standard's text or table layout is reproduced. Each table was cross-checked against at least two
independent public references, which the panel lists under **Sources**.

Source comments mention internal notes (`MEMORY.md`, `SOURCING_*.md`, `MyDocs…`) that live in the
private working repository and aren't part of this one.

## Build and test

Requires Node 20+.

```
npm install
npm run build          # → dist/, load it at chrome://extensions → Developer mode → Load unpacked
npx vitest run tests   # unit and DOM tests
npm run typecheck
```

The tests here are the ones that run on transcribed spec rows. Tests that replay saved McMaster
pages stay private, because those pages are McMaster-Carr's content.

## Reporting a problem

Use **Report this page** in the panel, or open an issue here with the part number.

## Not affiliated

Tolerance Lens is an independent tool. It is not made, authorised or endorsed by McMaster-Carr Supply
Company. "McMaster-Carr" is a trademark of its owner, used here only to say which website the
extension works with.

## Licence

MIT: use, change and share the code freely. See [`LICENSE`](LICENSE).

The name "Tolerance Lens" and its icon are not covered by the licence. If you publish a modified
version, please give it a different name, and say whether its tolerance tables were checked
against the standards. Issues and pull requests are welcome.
