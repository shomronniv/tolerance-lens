/* Shared renderer for toleranced dimensions.
 *
 * One dimension renders as the max/min pair the panel has always used — for a single number that
 * reads better than a table. Two or more render as a table with a callout column, because once
 * several diameters are on screen at once "which Ø is this?" becomes genuinely ambiguous; the
 * callout letter keys each row to the sketch (S2).
 *
 * Every row carries `data-dim-key` so the sketch can wire row <-> callout highlighting without
 * this module needing to know the sketch exists.
 */
import type { DimensionSpec } from "../types";

/**
 * ⭐⭐⭐ THE SCRIPT ELL — `l` is set as `ℓ` (U+2113), and this is the TENTH look-only defect.
 *
 * v0.9.22 italicised the symbol span to stop ISO 2338's length symbol reading as `I` or `1`.
 * Looking at the FIX (2026-08-15, same session) showed it **traded one ambiguity for a worse one**:
 * an italic `l` in Arial is a slanted vertical stroke that reads as **`/`** — and `/` is a
 * *meaningful character in this very panel*, because the Tol column prints `0.0000 / -0.0002`.
 * ⇒ "Length /" can read as a truncated tolerance expression. Strictly worse than "Length I".
 *
 * `ℓ` is the standard typographic answer to exactly this problem and is what engineering drawings
 * use. It is unambiguous in any face, at any weight, italic or not.
 *
 * ⛔ SUBSTITUTE AT THE RENDER LAYER ONLY. The engines' `symbol: "l"` is DATA — it is what the
 * standard names the dimension — and must not be rewritten to a display glyph. Same reasoning as
 * the standing rule about not stripping `(length)` from the engine constants.
 * ⚠ Only a lone `l` is substituted. A symbol like `dk` or `l1` is left alone; if a compound symbol
 * containing `l` ever needs this, handle it deliberately rather than by a global replace.
 */
export function symbolGlyph(symbol: string): string {
  return symbol === "l" ? "ℓ" : symbol;
}

/** Limit labels come from the standard's own symbol when there is one: "d₂ max" beats "Max Ø"
 *  on a spring pin, because d₂ is what the ISO 8752 table actually calls it. */
/* ⚠ These print the symbol as PLAIN TEXT — no `.mtol-sym` span, so no italic reaches them.
 * ⇒ They need `symbolGlyph()` even more than the table does: "l min" reads as "I min" or "1 min"
 * with nothing at all to disambiguate it. Found by looking at the fix, 2026-08-15. */
function maxLabel(d: DimensionSpec): string { return d.symbol ? symbolGlyph(d.symbol) + " max" : "Max \u00d8"; }
function minLabel(d: DimensionSpec): string { return d.symbol ? symbolGlyph(d.symbol) + " min" : "Min \u00d8"; }
function nominalLabel(d: DimensionSpec): string { return d.symbol ? symbolGlyph(d.symbol) + " nominal" : "Nominal"; }

/* ⭐ A dimension whose two limits are the same number is NOT a range, and rendering it as
 * "0.1560–0.1560" reads as a broken renderer even though the data is right. Judged on the live
 * inch socket head cap screw page (MEMORY §0a-10, presentation call #2): ASME B18.3 tabulates the
 * socket size `J` as a nominal key size with no limits at all.
 *
 * ⚠ Handled HERE, structurally, rather than at the one call site that motivated it — a guard
 * scoped to its motivating case proves only that case (MEMORY §0a-13, the lesson that recurred
 * five times in session 9). Every family that ever tabulates a bare nominal, hex bolts included,
 * now gets this for free instead of re-deriving it.
 *
 * Keyed on exact equality, which is the real "no band exists" condition. Two limits that merely
 * ROUND to the same string at this dp are a different thing — a display-precision fault, not a
 * bare nominal — so they must not be relabelled as one. `tests/dimensions.test.ts` guards that
 * case separately. */
function isNominalOnly(d: DimensionSpec): boolean { return !d.withheld && d.max === d.min; }

export function fmtUm(v: number): string { return (v > 0 ? "+" : "") + v; }

/* ⭐⭐ THE ONE MARKER FOR "WE HAVE NOTHING HERE" — Niv, 2026-08-09:
 *   *"any page, any product, where there is no spec or relevant standard or we don't have the info
 *    to deliver, our message should be NO SPEC, or something nicer."*
 *
 * Every dead end in the panel now wears this badge: part not identified · no standard named · size
 * off the standard's table · single-sourced and withheld. One thing to learn, readable everywhere.
 * ⚠⚠ THE BADGE SAYS *WHAT*; THE SENTENCE BESIDE IT ALWAYS SAYS *WHY*. This project distinguishes
 * "no standard exists" from "the standard states none here" from "we hold one source and won't ship
 * it" — those distinctions are hard-won and they stay, in the reason text. The badge is a label for
 * the user, not a collapse of the reasoning. */
export const NO_SPEC = '<span class="mtol-nospec">no spec</span>';

/* The one line for a not-covered page that cites NO standard (session 43, Niv on 6658K131). Same
 * sentence as the no-standard dowel (`nothingToAddHeadline()`), and the same rule — 2026-08-11, "if
 * we don't have any added value to a page like this one we shouldn't show any data": never list the
 * page's own bands back to it, and never "nothing I can quote", which reads as a gap of ours. */
export function noStandardLine(noun: string): string {
  return "This page cites no governing standard — McMaster’s printed dimensions are the only spec for this " +
    noun + ".";
}

/* ⭐ Inch fastener sizes, as the fractions buyers and McMaster actually use. A 1/4"-20 screw is
 * called "1/4", not "0.2500" — and certainly not "0.2362", which is what the panel showed before
 * the prefill was fixed (see `panel.ts`). Exact halves/quarters/eighths/sixteenths plus the two
 * 32nds that are real screw sizes; anything else returns null and the decimal stands alone.
 * ⚠ Tolerance is 0.0005", tighter than the gap between any two adjacent entries (1/32 = 0.031),
 * so a value can never match two. */
const INCH_FRACTIONS: ReadonlyArray<readonly [number, string]> = [
  [1 / 16, "1/16"], [3 / 32, "3/32"], [1 / 8, "1/8"], [5 / 32, "5/32"], [3 / 16, "3/16"],
  [7 / 32, "7/32"], [1 / 4, "1/4"], [5 / 16, "5/16"], [3 / 8, "3/8"], [7 / 16, "7/16"],
  [1 / 2, "1/2"], [9 / 16, "9/16"], [5 / 8, "5/8"], [11 / 16, "11/16"], [3 / 4, "3/4"],
  [7 / 8, "7/8"], [1, "1"], [1.125, "1 1/8"], [1.25, "1 1/4"], [1.375, "1 3/8"],
  [1.5, "1 1/2"], [1.75, "1 3/4"], [2, "2"], [2.25, "2 1/4"], [2.5, "2 1/2"], [3, "3"],
];

/** The fraction name for an inch value, or null when it isn't a standard fastener fraction. */
export function inchFraction(v: number): string | null {
  for (const [n, s] of INCH_FRACTIONS) if (Math.abs(v - n) < 0.0005) return s;
  return null;
}

/* 🔴 FOUR DECIMALS IS NOT ALWAYS ENOUGH FOR AN INCH — found 2026-08-11 on the `Oversized Dowel Pins`
 * leaf, on the six 3/32" SKUs.
 *
 * `3/32" = 0.09375` — five decimals, exactly. With `dp: 4` the panel printed the nominal as
 * `0.0937` and the band `0.0946–0.0949`, where the truth is `0.09375` and `0.09465–0.09495`.
 * ⚠ **The error is 0.00005" at each end of a band only 0.0003" wide — about a sixth of the whole
 * tolerance**, and it moves the upper limit the wrong way. On a part whose entire purpose is an
 * interference fit, that is a wrong number, not a rounding preference.
 *
 * ⭐ Fixed by asking the VALUES how many decimals they need instead of assuming, and capped at 5:
 * every fastener fraction down to 1/64" (0.015625) is exact within 5 dp once a real deviation is
 * added, and no inch tolerance this project ships is finer than a tenth of a thou.
 * 📌 Applied at every inch call site at once, not just the one that surfaced it (§0a-13 — a guard
 * scoped to its motivating case proves only that case). Values that ARE exact at 4 dp keep 4, so
 * the closed leaves render exactly as they did. */
export function inchDp(...values: Array<number | null | undefined>): number {
  for (const v of values) {
    if (v == null || !Number.isFinite(v)) continue;
    // 5e-7 is half of the 6th decimal: below any real inch tolerance, above float noise.
    if (Math.abs(v - Number(v.toFixed(4))) > 5e-7) return 5;
  }
  return 4;
}

/** "0.531\"" / "3.15 mm" */
export function fmtVal(v: number, d: DimensionSpec): string {
  if (d.unit === "deg") return v.toFixed(d.dp) + "°";
  return d.unit === "in" ? v.toFixed(d.dp) + '"' : v.toFixed(d.dp) + " mm";
}

/** Bare number, for TABLE cells only — there the unit is already in the column header.
 *
 * 🐞 v0.9.9 — `limitsPair()` used to call this too, and that was simply wrong: **the pair has no
 * header to carry the unit**, so a lone dimension rendered as a naked number in every family.
 * Niv, 2026-08-09, on `98381A534`: *"the numbers are fine, but there is no place stating it's an
 * inch — for 92240A539 the headline of the table states the sizes in inches due to the " symbol,
 * we should add it to 98381A534 also."*
 * ⚠ Exactly right, and note WHY the two pages differed: `92240A539` has several dimensions, so it
 * renders as a TABLE and inherits the header's `"`. `98381A534` has one, so it took the pair path
 * and inherited nothing. **The unit was never dropped on purpose — it fell out of a helper reused
 * where its precondition did not hold.** §0a-13's shape once more: a contract honoured in the
 * branch that motivated it and nowhere else.
 * ⇒ The pair now uses `fmtVal`, which carries the unit on every value. This helper stays for the
 * table, where the header genuinely does the labelling. */
function fmtBare(v: number, d: DimensionSpec): string { return v.toFixed(d.dp); }

function limitsPair(d: DimensionSpec): string {
  /* 🐞🐞 A WITHHELD DIMENSION MUST NOT RENDER AS A max/min PAIR. Fixed 2026-08-08.
   *
   * `withheldLength()` builds its spec with `max === min === nominal`, because there is no band to
   * show. The TABLE path below understood that and em-dashes the limits (see its comment: printing
   * "+0 / +0" would assert a ZERO-WIDTH tolerance, the strongest possible claim, where the truth is
   * that we have no source). **This single-dimension path never got the same guard**, so a lone
   * withheld row rendered as `l max 300.00 / l min 300.00` — which reads as "this shaft is exactly
   * 300.00 mm", a hard claim we are explicitly refusing to make.
   * ⚠ Reachable through `lengthOnlySection()`: any part whose DIAMETER is deferred to McMaster but
   * whose length is withheld renders exactly one dimension. A linear shaft does this.
   * 📌 §0a-13 again, in the renderer rather than the engine: the withheld contract was honoured in
   * the branch that motivated it and nowhere else. */
  if (d.withheld) {
    return '<div class="mtol-limits mtol-dim-withheld" data-dim-key="' + d.key +
      '" title="' + escAttr(d.withheld) + '">' +
      '<div><span class="k">' + nominalLabel(d) + '</span><span class="v">' +
      fmtVal(d.nominal, d) + "</span></div>" +
      '<div><span class="k">tolerance</span><span class="v">' + NO_SPEC + "</span></div>" +
      "</div>";
  }
  // A bare nominal gets ONE block, not the same number printed twice under two different labels.
  if (isNominalOnly(d)) {
    return '<div class="mtol-limits" data-dim-key="' + d.key + '">' +
      '<div><span class="k">' + nominalLabel(d) + '</span><span class="v">' + fmtVal(d.nominal, d) +
      "</span></div></div>";
  }
  /* 🐞 ORDER FIXED 2026-08-09 (v0.9.7) — MIN FIRST, THEN MAX. Found by Niv looking at the panel on
   * `98381A534`, the first inch dowel page ever rendered with a length: *"under the diagram the
   * length is 0.2600 to 0.2400, while below its listed as ±0.010″"*.
   *
   * ⚠ THE NUMBERS WERE RIGHT — 1/4" ± 0.010" IS 0.2400 / 0.2600. The defect was that this pair
   * printed the HIGH limit above the LOW one, so a reader scanning top-to-bottom reads the range
   * backwards, and it contradicted the TABLE path four lines below, which has always printed
   * `min–max`. One panel, two orders. Limits are conventionally written low→high.
   * ⚠⚠ INVISIBLE TO THE WHOLE SUITE, and that is the lesson worth keeping: `dimensions.test.ts`
   * asserted `toContain("0.5310")` and `toContain("0.5230")` — both true in either order — and the
   * session-16 coverage sweep asserted the same way across all 270 SKUs. **270 green assertions
   * that could not see it.** A `toContain` pair cannot test ordering; only an eye or an index
   * comparison can. Now pinned by the latter. Fourth defect in a row found by LOOKING (§0a-24/25/26).
   * 📌 The pair has read max-first since v0.1, so this changes every family's single-dimension
   * block, not just the pin one — deliberately, because the inconsistency was the bug. */
  return '<div class="mtol-limits" data-dim-key="' + d.key + '">' +
    '<div><span class="k">' + minLabel(d) + '</span><span class="v">' + fmtVal(d.min, d) + "</span></div>" +
    '<div><span class="k">' + maxLabel(d) + '</span><span class="v">' + fmtVal(d.max, d) + "</span></div>" +
    "</div>";
}

/* 🐞 THE HEADER USED TO LIE, AND IT SHIPPED (2026-08-07, live `92865A172`).
 *
 * The column headers are labelled from the FIRST dimension's unit. The comment below
 * `renderDimensions` already said "families should not mix units in one group" — but nothing
 * enforced it, and the hex family mixed them: four inch head rows plus a length row built in mm.
 * A 7/16" screw rendered as `Length 11.11` under a header reading `Nominal"`.
 *
 * ⇒ The caller was fixed (that is the real fix), and the renderer no longer TRUSTS the caller.
 * When units differ it stops claiming one unit for the whole table and labels every value
 * individually — a table that is ugly but true, rather than tidy and wrong.
 * 📌 The general shape, and it is the §0a-13 scoped-guard trap wearing new clothes: a rule stated
 * only in a comment is not a rule. If a contract matters, something has to check it. */
function unitOf(d: DimensionSpec): string { return d.unit === "deg" ? "°" : d.unit === "in" ? '"' : " mm"; }

/* 🐞 `title` USED TO BE INTERPOLATED RAW, AND INCH TEXT BREAKS IT (2026-08-07).
 * A withheld reason mentioning `1/4"` closed the attribute early and the remainder of the sentence
 * was parsed as a run of junk attributes — `0.2127="" rather=""`. It renders as a tooltip that
 * stops mid-word, and it is silent: the panel still looks fine.
 * ⚠ This is a whole family of bug, not one string: EVERY inch dimension in this project is written
 * with a `"`, so any withheld reason that quotes one would have done it. Escaped at the sink. */
function escAttr(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/* 🐞🐞 THE HEADER LIED A SECOND TIME, AND CSS DID IT (2026-08-07, live `91280A148`/`92240A539`).
 *
 * The markup says `Tol µm` and is correct. `content.css` sets `text-transform: uppercase` on
 * `th`, and CSS uppercases `µ` (U+00B5 MICRO SIGN) to `Μ` (U+039C GREEK CAPITAL MU) — a glyph
 * indistinguishable from `M`. So the column rendered **`TOL MM`**.
 * ⚠ On a metric page that put `NOMINAL MM | TOL MM | LIMITS MM` above tol values in MICROMETRES:
 * `-330` read as millimetres on a 24 mm dimension is a 1000× error. On an inch page it was worse —
 * `NOMINAL" | TOL MM | LIMITS"`, a stray metric unit in an inch table.
 *
 * ⇒ Units render in a span that opts OUT of the uppercasing, so `µm` stays `µm` and `mm` stays
 * `mm` — which also restores the visual contrast between them that ALL-CAPS had flattened.
 *
 * ⭐⭐ THE LESSON, and it is a new one: **NO TEST COULD SEE THIS.** Every assertion in this project
 * reads the HTML string, where `µm` was always correct — and jsdom does not apply `text-transform`.
 * The bug existed only in rendered glyphs, and only Niv looking at a screenshot found it.
 * 📌 §0a-9's "rendering finds what reasoning does not", fourth instance, and the sharpest: here the
 * source of truth and the test agreed with each other, and the SCREEN disagreed with both.
 * ⇒ A unit is not safe because the string is right. Presentation can corrupt a unit. */
function unitTh(u: string): string { return u ? '<span class="u">' + u + "</span>" : ""; }

/* ⭐⭐ THE TOL COLUMN FOLLOWS THE PRODUCT'S UNITS TOO — v0.9.8, Niv's rule (see `panel.ts`
 * `displayUnit()`): *"tolerance numbers according to the product units, when metric use mm, when
 * inch use inch."* This column was hardcoded to µm for EVERY family, so an inch table read
 * `Nominal" | Tol µm | Limits"` — a stray metric unit between two inch ones. Niv caught the same
 * class of thing on the dowel panel; this is the shared renderer's half of it.
 *
 * ⚠ `upperUm`/`lowerUm` remain µm in the DATA regardless — that is the DimensionSpec contract, and
 * changing it would ripple through every engine. Only the DISPLAY converts.
 * ⚠ 4 dp on the inch side, matching McMaster's own precision on these pages (`0.0001" to 0.0003"`),
 * so our column and theirs can be read against each other.
 * 📌 A MIXED table keeps µm: there is no single product unit to follow, and inventing one is how
 * the §0a-21 header came to lie in the first place. */
const UM_PER_IN = 25400;
function fmtTolCell(d: DimensionSpec, mixed: boolean): string {
  /* An angle's deviations are degrees, read straight off its limits — never µm (the µm fields stay 0). */
  if (d.unit === "deg") {
    const f = (v: number) => (v > 0 ? "+" : "") + (v === 0 ? "0" : v.toFixed(d.dp) + "°");
    return f(d.max - d.nominal) + " / " + f(d.min - d.nominal);
  }
  if (mixed || d.unit !== "in") return fmtUm(d.upperUm) + " / " + fmtUm(d.lowerUm);
  /* ⚠ `> 0`, matching `fmtUm` exactly: a ZERO deviation renders bare, never `+0.0000`. That is not
   * cosmetic — the inch screw length tolerance is unilateral NEGATIVE, and "the upper deviation is
   * zero" is the single most consequential property that module has. A `+` in front of it reads as
   * "may run long", which is the opposite of the truth. */
  /* Decimals follow the row's own `dp` (capped at 4), so the tol cell reads at the same precision
   * as the limits beside it — a spring pin's 3-place free Ø no longer shows `+0.0080 / +0.0050`
   * next to `0.083–0.086` (Niv, 2026-10-16). Every other inch row is dp 4 and is unchanged. */
  const places = Math.min(d.dp, 4);
  const f = (um: number) => (um > 0 ? "+" : "") + (um / UM_PER_IN).toFixed(places);
  return f(d.upperUm) + " / " + f(d.lowerUm);
}

function table(dims: DimensionSpec[]): string {
  /* ⚠ Angle rows (unit "deg") are left out of the unit decision: the header is the LENGTH unit, and
   * each angle cell labels itself "°". Letting a 90° row make an inch table "mixed" would strip the
   * inch header from every other row — the §0a-21 lie in reverse. */
  const linear = dims.filter((d) => d.unit !== "deg");
  const base = linear[0] ?? dims[0]!;
  const mixed = linear.some((d) => d.unit !== base.unit);
  const unit = mixed || base.unit === "deg" ? "" : unitOf(base);
  const tolUnit = !mixed && base.unit === "in" ? '"' : " µm";   // space inside, like " mm" — so inch reads Tol" not Tol "
  const suffix = (d: DimensionSpec) => (d.unit === "deg" ? "°" : mixed ? unitOf(d) : "");
  const rows = dims.map((d) => {
    /* ⚠ Only a WITHHELD row is greyed. A nominal-only row is fully sourced data and must not wear
     * the "we don't know this" styling — it gets the tooltip and the muted cells, nothing more. */
    const reason = d.withheld ?? d.nominalOnly;
    const head = '<tr data-dim-key="' + d.key + '" tabindex="0"' +
      (d.withheld ? ' class="mtol-dim-withheld"' : "") +
      (reason ? ' title="' + escAttr(reason) + '"' : "") + ">" +
      '<td class="mtol-callout">' + d.callout + "</td>" +
      /* ⭐ The standard's own symbol gets its OWN class, not the shared `.sub` used for prose notes.
       * ⚠ It must be ITALIC. Found by looking, 2026-08-15 (gate C5 on `98105A055`): set upright in a
       * sans-serif face, ISO 2338's length symbol `l` is the same glyph as `I` and `1`, so
       * "Length l" reads as a typo or a row index — on a panel whose whole job is engineering
       * numbers. Italic is also what ISO 80000-2 requires for a quantity symbol, so the fix is the
       * correct typography rather than a workaround. ⛔ Do not italicise `.sub`: it wraps whole
       * sentences elsewhere in the panel. */
      "<td>" + d.label +
      (d.symbol ? ' <span class="mtol-sym">' + symbolGlyph(d.symbol) + "</span>" : "") + "</td>" +
      "<td>" + fmtBare(d.nominal, d) + suffix(d) + "</td>";
    /* A withheld dimension still shows its NOMINAL — that much is on the page and is not in
     * doubt. Only the limits are em-dashed, which is the honest distinction: we know how long the
     * screw is, we just won't state how far it may vary. */
    if (d.withheld) return head + '<td class="mtol-none">—</td><td>' + NO_SPEC + "</td></tr>";
    /* ⚠ The tol cell must NOT print "+0 / +0" here. Both deviations are genuinely zero, but on
     * screen that asserts a zero-width tolerance — the strongest possible claim — where the truth
     * is that the standard states no tolerance at all. Em-dash, same as withheld, and the WORDING
     * is what separates the two: "nominal only" (sourced, no band) vs `no spec` (nothing we can
     * stand behind). ⚠ Do NOT give a nominal-only row the `no spec` badge — that row IS sourced. */
    if (isNominalOnly(d)) {
      return head + '<td class="mtol-none">—</td><td class="mtol-none">' + (d.singleLabel ?? "nominal only") + "</td></tr>";
    }
    return head +
      "<td>" + fmtTolCell(d, mixed) + "</td>" +
      "<td>" + fmtBare(d.min, d) + "–" + fmtBare(d.max, d) + suffix(d) + "</td></tr>";
  }).join("");
  return '<table class="mtol-tbl mtol-dims">' +
    "<thead><tr><th></th><th>Dimension</th>" +
    "<th>Nominal" + unitTh(unit) + "</th>" +
    "<th>Tol" + unitTh(tolUnit) + "</th>" +
    "<th>Limits" + unitTh(unit) + "</th></tr></thead>" +
    "<tbody>" + rows + "</tbody></table>";
}

/** Render one or more dimensions. Families should not mix units in one group — and since one did
 *  and shipped (see `table`), a mixed group is now labelled per value rather than trusted. */
/* ⭐⭐⭐ THE RULE NIV SET ON 2026-08-11, AND IT IS A PRODUCT DECISION, NOT A RENDERING ONE:
 *   *"if we don't have any added value to a page like this one we shouldn't show any data."*
 *
 * Said of `98385A120`, an oversized dowel pin. That page cites no standard, so every row the panel
 * could draw is either **McMaster's own printed number read back to them** or a **withheld** one.
 * The panel was showing a drawing, a two-row table and a source line to tell the reader exactly
 * what the spec table three inches to the left already said.
 *
 * ⇒ **A panel that only echoes the page is worse than no panel.** It costs a click, it implies we
 * checked something, and it dilutes the cases where we do have a number the page lacks. This is the
 * `IN SCOPE only if the page cites a standard AND omits the number` rule from `MEMORY.md` §1,
 * enforced at the point of display instead of assumed upstream.
 *
 * ⚠ THIS IS NOT SILENCE, and the N2 rule still holds: the panel opens and says, in one line, that
 * there is nothing to add and why. What disappears is the DATA — the numbers, the table, the
 * drawing — never the explanation. **The badge says WHAT, the sentence says WHY**, unchanged.
 * ⚠⚠ It reaches beyond the leaf that prompted it, deliberately (§0a-13): the 35 no-standard rows of
 * the closed `Undersized Dowel Pins` leaf meet this test too, and they always did. */
export function addsNothingBeyondThePage(dims: DimensionSpec[]): boolean {
  if (!dims.length) return false;
  return dims.every((d) => d.withheld != null || d.source === "McMaster");
}

/* The replacement for a panel that would only repeat the page.
 *
 * ⚠⚠ IT CARRIES THE SPECIFIC REASON, NOT JUST THE GENERIC ONE. Dropping the data must not drop the
 * project's distinctions: "this page names no standard" · "the metric pin standards don't apply to
 * an inch pin" · "we hold one source and won't ship it" are different kinds of nothing, and that
 * difference is hard-won (§0a-9, the `no spec` badge decision of 2026-08-09 — **the badge says
 * WHAT, the sentence says WHY**). The withheld rows already carry their sourced reason; when the
 * table goes away, the reason moves up into this block rather than dying with it.
 *
 * ⭐ THE HEADLINE IS NOW THREE SENTENCES, NOT ONE (Niv, 2026-09-05). The old single sentence —
 * "McMaster prints the tolerance it has, and cites no standard for the rest" — implied *we looked
 * and came up empty* on every kind of nothing. That is the truth for an echo page; it is FALSE in
 * spirit for a plastic or wooden pin, where no fit standard governs the dimension at all, and
 * imprecise for a page that simply cites nothing. The caller, which can see the page, passes the
 * sentence that is actually true (`nothingToAddHeadline()` in panel.ts); the old sentence stays as
 * the default so every other family keeps its exact wording. */
export function nothingToAddBlock(dims: DimensionSpec[] = [], headline?: string): string {
  return '<div class="mtol-nothing">' + NO_SPEC +
    "<p>" + (headline ??
      ("Nothing to add on this page. McMaster prints the tolerance it has, and cites no standard " +
       "for the rest — so every number this panel could show is already on the page.")) + "</p>" +
    withheldReasons(dims) + whyBlock(...fullReasons(dims)) +
    "</div>";
}

/* 🔴🔴 A `no spec` WITH NO VISIBLE WHY — Niv, 2026-09-05, on `97355A571` and `98432A286`:
 * *"missing length tolerance."* (`SCREENSHOT_AUDIT_v0.9.30.md` §F.)
 *
 * Those panels render a two-row table whose length row reads `40.00 · — · no spec`, and then
 * nothing. The reason exists and is good — *"This pin's length tolerance follows DIN 7979D, and I
 * have that table from only one source…"* — but the v0.9.16 trim moved it into the row's `title`,
 * so it is reachable ONLY BY HOVER. On screen there is a badge and no sentence.
 * ⇒ That breaks the oldest presentation rule this panel has (see `NO_SPEC` above): **the badge says
 * WHAT, the sentence says WHY.** `nothingToAddBlock()` has always honoured it; `table()` and
 * `limitsPair()` never did — the §0a-13 scoped-guard trap once more, a contract kept in the branch
 * that motivated it and nowhere else.
 *
 * ⚠⚠ THIS PARTLY REVERSES THE v0.9.16 TRIM, DELIBERATELY, AND THE DISTINCTION IS THE POINT. What
 * Niv deleted then was *"too much information"* — a paragraph of prose floating under the table,
 * plus a headline, a size line and a deviation line. What comes back is ONE sentence, only for a
 * WITHHELD row, only when there is a badge on screen that would otherwise stand unexplained. The
 * sourced rows are untouched, so a panel that serves numbers gains nothing new.
 * ⛔ The `title` stays too: it is attached to the row it explains, which is still where it belongs
 * when several rows are withheld for different reasons. */
/* ⭐⭐ SESSION 39 — ONE SHORT LINE, THE REST BEHIND "Why?" (Niv: "too much information and explanation
 * below the table, we need to reduce it dramatically — not for a single type, for all"; he picked
 * "one short line + toggle" over "everything in a toggle" and "cut the text").
 * The badge-says-WHAT / sentence-says-WHY rule above still holds — a NO SPEC row keeps a visible
 * reason — but the visible reason is now ONE short line per withheld row, and every longer
 * explanation (the full withheld reasons and each section's notes) sits in ONE collapsed toggle.
 * Nothing is deleted: the toggle, the row tooltip and the Sources footer still carry it all. */
function firstSentence(s: string): string {
  const m = /^[\s\S]*?[.!?](?=\s|$)/.exec(s.trim());
  return (m ? m[0] : s).trim();
}
function shortReason(d: DimensionSpec): string { return d.withheldShort ?? firstSentence(d.withheld ?? ""); }

function withheldReasons(dims: DimensionSpec[]): string {
  const shorts = [...new Set(dims.filter((d) => d.withheld).map(shortReason))];
  return shorts.map((r) => '<p class="mtol-why">' + escAttr(r) + "</p>").join("");
}

/** Every full withheld reason that says more than its short line — for the "Why?" toggle. */
function fullReasons(dims: DimensionSpec[]): string[] {
  return [...new Set(dims.filter((d) => d.withheld && d.withheld.trim() !== shortReason(d)).map((d) => escAttr(d.withheld!)))];
}

/** The one collapsed toggle a section's explanation lives in. Empty parts ⇒ no toggle at all. */
export function whyBlock(...parts: string[]): string {
  const body = parts.map((p) => p.trim()).filter(Boolean);
  if (!body.length) return "";
  return '<details class="mtol-why-more"><summary>Why?</summary>' +
    body.map((p) => '<div class="sub">' + p + "</div>").join("") + "</details>";
}

export function renderDimensions(dims: DimensionSpec[], nothingHeadline?: string, why = ""): string {
  if (!dims.length) return "";
  // ⭐ Checked HERE, at the one choke point every family's numeric block passes through — not at
  // the call site that prompted it. See `addsNothingBeyondThePage`.
  if (addsNothingBeyondThePage(dims)) return nothingToAddBlock(dims, nothingHeadline);
  // ⭐ Appended at the same choke point, for the same reason: the single-dimension path hides a
  // withheld reason exactly as the table does, and fixing only the table would repeat the trap the
  // comment above describes.
  if (dims.length === 1) return limitsPair(dims[0]!) + withheldReasons(dims) + whyBlock(...fullReasons(dims), why);
  return table(dims) + withheldReasons(dims) + whyBlock(...fullReasons(dims), why);
}

/* ⭐ THE GAP TABLE — renders rows even when EVERY row is withheld (Niv, 2026-10-16, option A on hex
 * nuts). `renderDimensions()` turns an all-withheld set into the "nothing to add" block, which is
 * right when the rows are the panel's whole answer. On a hex nut they are not: the panel still
 * serves the computed pitch Ø (collapsed below), so there IS something to add, and the nut's own
 * dimensions should read as visible, named gaps — the same shape a bolt's withheld row has —
 * rather than vanish into a block that says the page is already complete.
 * ⛔ Use only where something sourced is rendered alongside. On its own, prefer renderDimensions. */
export function renderGapRows(dims: DimensionSpec[], why = ""): string {
  if (!dims.length) return "";
  return table(dims) + withheldReasons(dims) + whyBlock(...fullReasons(dims), why);
}

/** Convenience for the single-dimension families: build a spec from mm values. */
export function mmSpec(
  key: string, label: string, nominalMm: number, minMm: number, maxMm: number,
  opts: { symbol?: string; dp?: number; source: string; callout?: string; note?: string },
): DimensionSpec {
  return {
    key,
    callout: opts.callout ?? "",
    label,
    ...(opts.symbol ? { symbol: opts.symbol } : {}),
    unit: "mm",
    dp: opts.dp ?? 2,
    nominal: nominalMm,
    max: maxMm,
    min: minMm,
    upperUm: Math.round((maxMm - nominalMm) * 1000),
    lowerUm: Math.round((minMm - nominalMm) * 1000),
    source: opts.source,
    ...(opts.note ? { note: opts.note } : {}),
  };
}
