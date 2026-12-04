/*
 * Parallel-pin LENGTH tolerance.
 *
 * This module exists because pin length tolerance does NOT have one shape across the family —
 * see MEMORY.md §0a. It takes three different forms, and conflating them is how a wrong number
 * ships:
 *   - an ISO 286 class      — DIN 6325 = js14      (computed by src/engines/iso286.ts, not here)
 *   - a banded symmetric ±  — ISO 8734             (this module)
 *   - a flat constant       — ASME B18.8.2 ±0.010" (not sourced to shipping standard yet)
 *
 * ⭐ CORRECTION LANDED 2026-08-02 (session 6). Until now the panel applied **js14 to ISO 8734 as
 * well as DIN 6325**, on the assumption that the two standards are equivalent. They are not, on
 * length. Ganter's own DIN 6325 datasheet says so verbatim:
 *     "Die Abmessungen entsprechen nicht der ISO 8734, können diese jedoch teilweise ersetzen."
 * js14 is the **withdrawn** DIN 6325 length value. ISO 8734 replaced it with the band below —
 * "Man hat nämlich die Tolerierung der Länge komplett geändert" (cad.de 000793).
 * The old behaviour was ~40% TIGHTER than the standard (l=50: js14 ±0.31 vs ±0.5), which is a
 * wrong number, not a safe one — it would reject conforming stock.
 *
 * ⚠ DIN 6325 = js14 is still correct and is NOT changed by this. It is triple-sourced:
 * Intafast spec sheet, the Brighton-Best/xlnmachinery worked example (50 mm → 50.31/49.69, which
 * is exactly IT14/2 at 50 mm and is asserted in tests/engines.test.ts), and Ganter's datasheet
 * table header `d m6 | l1 js14 | l2 | l3 | r`.
 *
 * ── ISO 8734 length, sources (independent, agree exactly) ────────────────────────────────────
 *  1. fasteners.eu/standards/iso/8734/ — "Table according to ISO 8734". Matches the standard row
 *     for row, including the `c` chamfer row, which is how we know it transcribes that same table.
 *     ⚠ Their l=65 row prints max 66,75 — a site typo; the correct value is 65,75.
 *  2. cad.de thread 000793 "Stift ISO 8734 - Längentoleranz", post by Udo, quoting the current
 *     standard: "Toleranz bis Länge 10 +-0,25, bis Länge 50 +-0,5 und darüber +-0,75".
 * Additionally checked against the standard's own table (EN ISO 8734 : 1997, Seite 3,
 * "Tabelle 1: Maße"), which is what caught the js14 bug — but the two public sources above are
 * the load-bearing ones and the shipped band does not rest on that scan.
 * 📌 Citation reordered 2026-08-03 by the D5 provenance skim (COPYRIGHT_SKIM_D5.md F1, Niv's call).
 * The VALUES are unchanged; only which sources they rest on. MEMORY.md §0a-6 keeps the full trail.
 *
 * Values only — the standard's table LAYOUT is not reproduced (MEMORY.md §8).
 *
 * 📌 The tolerance depends ONLY on length, never on pin diameter. That is why this is a plain
 * range lookup and takes no diameter argument.
 */

export interface PinLengthTolerance {
  /** Nominal length as given, mm. */
  nominal: number;
  min: number;
  max: number;
  /** The symmetric half-width, mm — 0.25 / 0.5 / 0.75. */
  plusMinus: number;
  standard: string;
}

export const ISO8734_STANDARD = "ISO 8734 (length)";

/* Upper bound of each band (inclusive) -> symmetric tolerance, mm.
 * Boundaries are read off the tabulated rows, not interpolated: l=10 is ±0.25 (9,75/10,25) and
 * the next tabulated row l=12 is already ±0,5 (11,5/12,5); l=50 is ±0,5 (49,5/50,5) and l=55 is
 * ±0,75 (54,25/55,75). */
const ISO8734_BANDS: ReadonlyArray<readonly [number, number]> = [
  [10, 0.25],
  [50, 0.5],
  [100, 0.75],
];

/** Shortest and longest tabulated nominal length, mm. */
export const ISO8734_MIN_LENGTH = 3;
export const ISO8734_MAX_LENGTH = 100;

/*
 * ISO 8734 length tolerance for a nominal length in mm.
 *
 * Returns null OUTSIDE the tabulated 3–100 mm range rather than extrapolating. Above 100 mm the
 * standard stops tabulating and only says nominal lengths step in 20 mm increments
 * ("Nennlängen über 100 mm sind von 20 mm zu 20 mm zu stufen") — it does NOT say the ±0,75 band
 * continues, so assuming it would be inference of exactly the kind this module was written to
 * remove. Below 3 mm there is no row at all.
 */
export function iso8734Length(lengthMm: number): PinLengthTolerance | null {
  if (!isFinite(lengthMm) || lengthMm < ISO8734_MIN_LENGTH || lengthMm > ISO8734_MAX_LENGTH) {
    return null;
  }
  for (const [upper, tol] of ISO8734_BANDS) {
    if (lengthMm <= upper) {
      return {
        nominal: lengthMm,
        min: lengthMm - tol,
        max: lengthMm + tol,
        plusMinus: tol,
        standard: ISO8734_STANDARD,
      };
    }
  }
  return null;
}

/* ── ISO 2338 length (unhardened parallel dowel pins), added 2026-08-05 (session 11) ───────────
 *
 * Open and CONFLICTED since MEMORY.md §0a; withheld from users the whole time. Settled by going to
 * the standard itself — the route that also settled ISO 8734 (§0a-6) and sourced ISO 4014 (§0a-17).
 *
 * ── PROVENANCE — the standard's own Table 1, in TWO official language editions ────────────────
 *  1. ⭐ ISO 2338:1997(E) — ISO's official free preview (cdn.standards.iteh.ai), Table 1 complete.
 *  2. ⭐ ISO 2338:1997(F) — the French edition of the same preview, "Tableau 1 — Dimensions".
 *  3. IS 2393:2010 (Bureau of Indian Standards), stated to be "identical with ISO 2338:1997".
 *     ⚠ NOT an independent transcription — BIS reproduces ISO's typeset pages, and its extraction
 *     artifacts are byte-identical to the English edition's. It authenticates the file read; it
 *     does not add a source. Recorded honestly rather than counted twice (the §0a-17 check).
 * Corroborated by Intafast (right on values, wrong at the low end — it starts its first band at 3
 * where the standard tabulates l = 2) and a cad.de post giving Ø1.5×4 → 3,75/4,25, matching l = 4.
 *
 * ⭐ WHY THE READING IS TRUSTED, not just the values: `pdfLayout.mjs` misplaces a nominal onto the
 * following line in BOTH editions — but on DISJOINT sets of rows (the French edition slips on 4, 6,
 * 12, 16, 26…; the English on 4, 8, 55, 100). Two disjoint artifact sets producing identical values,
 * combined with all 37 rows being arithmetically symmetric (min = nom − t, max = nom + t), rules out
 * a column interleave — which is the exact failure §0a-12 lost a diagnosis to.
 *
 * 🐞 WHAT THE OLD CONFLICT ACTUALLY WAS, since §0a left it open: schrauben-lexikon.de publishes
 * rows labelled `Tol. m6` — an m6 is a DIAMETER class, not a length rule — carrying unilateral
 * +0,3 / +0,5 / −0 values, on a page that is explicitly a COMBINED ISO 2338 / DIN 7 datasheet.
 * Those are DIN 7's numbers. §0a's working hypothesis was right.
 * 📌 ISO 2338 measures length INCLUDING the crowns; DIN 7 excludes them. They must not share a band.
 *
 * ✅ ISO 2338 does NOT defer to ISO 4759-1 or anything else: clause 3 reads, in full, "See figure 1
 * and table 1", and a grep for "4759" returns ZERO hits in every edition checked.
 *
 * 🔴🔴 DELIBERATELY NOT REUSING `iso8734Length()`, THOUGH THE THREE BAND VALUES ARE IDENTICAL.
 * The DOMAINS differ and that is the whole point: ISO 8734 tabulates 3–100 mm, ISO 2338 tabulates
 * 2–200 mm. Calling the 8734 function here would silently withhold at l = 2 and across
 * l = 120–200, all of which ISO 2338 genuinely tabulates. §0a-6 is the record of what assuming two
 * pin standards share a length rule costs — a wrong number shipped. Separate table, separate
 * bounds, separate function, and a test pins the boundary difference.
 */
export const ISO2338_STANDARD = "ISO 2338 (length)";

/* Upper bound of each band (inclusive) -> symmetric tolerance, mm. Read off Table 1's rows:
 * l=10 → 9,75/10,25 (±0,25) and the next tabulated row l=12 → 11,5/12,5 (±0,5);
 * l=50 → 49,5/50,5 (±0,5) and l=55 → 54,25/55,75 (±0,75). */
const ISO2338_BANDS: ReadonlyArray<readonly [number, number]> = [
  [10, 0.25],
  [50, 0.5],
  [200, 0.75],
];

/** Shortest and longest tabulated nominal length, mm. ⚠ NOT the same as ISO 8734's 3–100. */
export const ISO2338_MIN_LENGTH = 2;
export const ISO2338_MAX_LENGTH = 200;

/*
 * ISO 2338 length tolerance for a nominal length in mm.
 *
 * Returns null above 200 mm rather than extrapolating: the standard's footnote there gives only
 * "For nominal lengths above 200 mm, steps of 20 mm" and states NO tolerance — the same posture
 * iso8734Length() takes above 100 mm, and for the same reason.
 * ⚠ Above 100 the tabulated nominals are discrete (120, 140, 160, 180, 200 — no 110 or 130). An
 * untabulated length in between still returns ±0,75 because the band is UNIFORM across 55–200, so
 * this is reading inside a band rather than extending one. Same treatment as the 10 < l < 12 gap.
 */
export function iso2338Length(lengthMm: number): PinLengthTolerance | null {
  if (!isFinite(lengthMm) || lengthMm < ISO2338_MIN_LENGTH || lengthMm > ISO2338_MAX_LENGTH) {
    return null;
  }
  for (const [upper, tol] of ISO2338_BANDS) {
    if (lengthMm <= upper) {
      return {
        nominal: lengthMm, min: lengthMm - tol, max: lengthMm + tol,
        plusMinus: tol, standard: ISO2338_STANDARD,
      };
    }
  }
  return null;
}

/* ── ISO 8744 GROOVED-PIN length — SOURCED 2026-09-16 from the standard itself ─────────────────
 *
 * ⭐⭐⭐ THE 199-PRODUCT WITHHOLD, OPEN SINCE THE v0.9.30 SCREENSHOT AUDIT (§J), CLOSED. Niv put the
 * ISO 8744:1997 preview in `MyDocs- might help/` after five sessions of it being "not sourceable".
 * The panel had been saying *"a grooved pin's length tolerance isn't a table I hold"* — true when
 * written, and now not. Table 1 tabulates `l` as nom./min./max. exactly like ISO 8734's.
 *
 * ⚠⚠ READ OFF THE RENDER, AND THE RENDER IS WHY THIS IS RIGHT. The text layer alone would have
 * produced a WRONG table: the `l = 20` row is **mis-positioned in the PDF** — its cell in Table 1
 * renders empty and its glyphs (`20  19,5  20,5`) sit rotated 90° in the page FOOTER, at x≈507
 * where the table's l column is at x≈50. In reading order they land between `18` and `22` and look
 * perfect; had that orphan been any other row, reading order would have filed it under the wrong
 * length. Caught by comparing glyph COORDINATES against a 150-dpi render, not by reading text.
 * 📌 ISO 8735 has the identical defect at `l = 24`. Assume it in any iTeh preview.
 *
 * ⭐⭐ CORROBORATED BY McMASTER'S OWN PAGE, on three numbers we did not write (§0a-37). `5429N116`,
 * Ø2,5 × 20 mm, `Specifications Met: ISO 8744`:
 *   `Maximum Diameter 2.65 mm`          = Table 1's expanded diameter d2 at d1 = 2,5   ✓
 *   `Maximum Dia. Tolerance ±0.05 mm`   = that d2 column's own stated tolerance         ✓
 *   `Nominal Dia. Tolerance -0.025/0`   = h9 at Ø2,5, the class Table 1 gives d1 1,5–3  ✓
 *
 * ⛔ ISO 8744 ONLY — NOT "grooved pins" in general. McMaster's grooved leaves cite ISO 8739, 8740,
 * 8741, 8745, 8746 and 8747 as well, and this is the only one of them we hold. They are different
 * pin TYPES (full-length taper, half-length, parallel…), and §0a-6 is the record of what assuming
 * two pin standards share a length rule costs — a wrong number shipped. Every other grooved
 * standard keeps its withhold, named.
 * ⛔ And the inch ±0.010" of ASME B18.8.2 §8.5.2 is still NOT lent to this series, in either
 * direction. Same rule, still.
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */

export const ISO8744_STANDARD = "ISO 8744 (length)";

/* Upper bound of each band (inclusive) -> symmetric tolerance, mm. Read off Table 1:
 * l=10 → 9,75/10,25 (±0,25) and the next row l=12 → 11,5/12,5 (±0,5);
 * l=50 → 49,5/50,5 (±0,5) and l=55 → 54,25/55,75 (±0,75). */
const ISO8744_BANDS: ReadonlyArray<readonly [number, number]> = [
  [10, 0.25],
  [50, 0.5],
  [120, 0.75],
];

/** Shortest and longest tabulated nominal length, mm. ⚠ Its OWN domain: 8–120. Not 8734's 3–100,
 * not 2338's 2–200. The band VALUES coincide with both; the bounds do not, and the bounds are
 * exactly what §0a-6 says must not be borrowed. */
export const ISO8744_MIN_LENGTH = 8;
export const ISO8744_MAX_LENGTH = 120;

/*
 * ISO 8744 grooved-pin length tolerance for a nominal length in mm.
 *
 * Returns null outside 8–120 mm rather than extrapolating. Table 1's last row is l = 120 and the
 * standard states nothing beyond it — the same posture iso8734Length() takes above 100 and
 * iso2338Length() above 200.
 */
export function iso8744Length(lengthMm: number): PinLengthTolerance | null {
  if (!isFinite(lengthMm) || lengthMm < ISO8744_MIN_LENGTH || lengthMm > ISO8744_MAX_LENGTH) {
    return null;
  }
  for (const [upper, tol] of ISO8744_BANDS) {
    if (lengthMm <= upper) {
      return {
        nominal: lengthMm, min: lengthMm - tol, max: lengthMm + tol,
        plusMinus: tol, standard: ISO8744_STANDARD,
      };
    }
  }
  return null;
}

/* ── ISO 8735 length — REPLACES THE js15 SHIPPED IN v0.9.32. A CORRECTION, 2026-09-16 ───────────
 *
 * 🔴🔴 THIS IS §0a-6 HAPPENING A SECOND TIME, IN THE SAME FAMILY, AND IT WAS CAUGHT THE SAME WAY.
 * v0.9.32 shipped DIN 7979D / ISO 8735 length as the ISO 286 class **js15**, on three independent
 * vendor datasheets (intafast, Elesa+Ganter, Rubix). ISO 8735:1997's own Table 1 tabulates `l` as
 * nom./min./max. — **a band, not a class** — and the two agree at only 5 of the 27 tabulated
 * lengths. Measured against our own `iso286.compute(l, "js15")`:
 *
 *      l        ISO 8735      js15        difference
 *      16       ±0,50         ±0,35       js15 is 30 % TIGHTER
 *      20–30    ±0,50         ±0,42       tighter
 *      32–50    ±0,50         ±0,50       agree  ← the only window
 *      55–120   ±0,75         ±0,60–0,70  tighter
 *      140–200  ±0,75         ±0,80–0,93  LOOSER
 *
 * ⚠ TIGHTER IS NOT SAFER. §0a-6's verdict on the js14/ISO 8734 bug applies verbatim: a band ~40 %
 * tighter than the standard "is a wrong number, not a safe one — it would reject conforming stock."
 * Above 140 mm it runs the other way and would accept non-conforming stock.
 *
 * ⭐ WHY THE VENDOR SOURCES LOST. Rubix's datasheet names `ISO 8735 A` and `DIN 7979 D` on one part
 * and claims js15 for both. We can now read ISO 8735, and it is not js15 — so that source is
 * demonstrably wrong on the half we can check, which is the §0a-37 test applied in reverse. Three
 * datasheets agreeing is one error propagated three times, exactly as the js14 consensus was.
 * 📌 The parallel is close enough to be worth stating: §0a-6 was ISO 8734 (plain parallel pin),
 * this is ISO 8735 (the same pin with an internal thread), and the band the standard actually gives
 * is the SAME band ISO 8734 gives. The family is consistent; the vendors were not.
 *
 * ⚠⚠ NIV'S CALL, TAKEN KNOWINGLY, 2026-09-16. McMaster's pages cite **DIN 7979D**, not ISO 8735,
 * and DIN 7979 itself is NOT in hand — so strictly this substitutes the ISO rule for the DIN one.
 * The alternative readings were put to him (hold js15 and fix only the attribution; withhold again;
 * serve only the 32–50 window where both agree) and he chose to serve the primary standard's band.
 * ⇒ If DIN 7979 is ever obtained and specifies js15 after all, THIS IS THE DECISION TO REVISIT, and
 * the attribution below is what will make that findable.
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */

export const ISO8735_STANDARD = "ISO 8735 (length)";

/* Upper bound of each band (inclusive) -> symmetric tolerance, mm. Read off Table 1:
 * l=50 → 49,5/50,5 (±0,5) and l=55 → 54,25/55,75 (±0,75). There is no ±0,25 band — the table
 * STARTS at l=16, because a pin with an internal thread has no shorter tabulated length. */
const ISO8735_BANDS: ReadonlyArray<readonly [number, number]> = [
  [50, 0.5],
  [200, 0.75],
];

/** Shortest and longest tabulated nominal length, mm. ⚠ Its OWN domain again: 16–200. The 16 is
 * the part that matters — ISO 8734 and ISO 8744 both tabulate lengths far shorter, and neither
 * bound may be borrowed down to cover a 12 mm threaded pin that this standard does not tabulate. */
export const ISO8735_MIN_LENGTH = 16;
export const ISO8735_MAX_LENGTH = 200;

/*
 * ISO 8735 length tolerance for a nominal length in mm.
 *
 * Returns null outside 16–200 mm. Table 1's footnote 3 gives only "For nominal lengths above
 * 200 mm, steps of 20 mm" and states NO tolerance there — the same footnote, and the same posture,
 * as ISO 2338.
 */
export function iso8735Length(lengthMm: number): PinLengthTolerance | null {
  if (!isFinite(lengthMm) || lengthMm < ISO8735_MIN_LENGTH || lengthMm > ISO8735_MAX_LENGTH) {
    return null;
  }
  for (const [upper, tol] of ISO8735_BANDS) {
    if (lengthMm <= upper) {
      return {
        nominal: lengthMm, min: lengthMm - tol, max: lengthMm + tol,
        plusMinus: tol, standard: ISO8735_STANDARD,
      };
    }
  }
  return null;
}

/* ── ASME B18.8.2 INCH dowel-pin length, DOUBLE-SOURCED AT LAST 2026-08-09 (session 16) ────────
 *
 * Open and withheld since v0.6.3 — the last unsourced dimension in the McMaster dowel-pin leaf, and
 * the one that mattered most there: **McMaster prints NO length tolerance anywhere in that category**
 * (all 270 rows), and 116 of those rows cite ASME B18.8.2. Length is the whole value-add on the inch
 * half of the family, and it rendered a withheld row on every one of them.
 *
 * ⭐⭐⭐ VERIFIED AGAINST THE STANDARD ITSELF, 2026-08-09 — Niv supplied **ASME B18.8.2-2020** (the
 * real document, in `MyDocs- might help/`). The value below is not merely double-sourced any more;
 * it is the STANDARD'S OWN TEXT, and it resolved the scope caveat that the secondary sources left
 * open. All THREE dowel products state it, each in its own clause:
 *     §4.3.2 "The tolerance on the length of hardened ground machine dowel pins shall be ±0.01 in."
 *     §5.3.2 "The tolerance on the length of hardened ground production dowel pins shall be ±0.010 in."
 *     §6.3.2 "The tolerance on length of unhardened ground dowel pins shall be ±0.010 in."
 * ⇒ The "rests on three statements AGREEING" hedge below is RETIRED. Every dowel product B18.8.2
 * defines carries the same flat ±0.010 in, stated separately for each. Nothing is inferred.
 * 📌 Note §4.3.2 prints "±0.01" and the other two "±0.010" — the same number, typeset differently,
 * which is also why amesweb's transcription reads "±0.01 in." It was faithful.
 *
 * ── SOURCES (the secondary pair that unblocked this, kept for the trail) ──────────────────────
 *  1. `amesweb.info/fasteners/Pins/Dowel_Pins_Dimensions_Inch.aspx` — a PROSE CLAUSE, verbatim:
 *     "The tolerance on the length of hardened ground machine dowel pins shall be ±0.01 in."
 *     (This was the project's long-standing SINGLE source. It is not new; it is now corroborated.)
 *  2. ⭐ `purchasepartners.com/files/Fastener-Reference-Guide/Pins/Dowell.pdf` p.198,
 *     "DOWEL PINS, STANDARD SERIES — ANSI B18.8.2" — a printed reference guide's TABLE FOOTNOTE:
 *     "Tolerance on Length ± 0.010 in. (all sizes and lengths)"
 *     ⭐⭐ A footnote under a dimension table is a materially different shape of evidence from a
 *     prose clause — the same criterion that made fasteners.eu's row table count as independent of
 *     SPIROL's band statement for ISO 8750. And it is STRONGER than source 1: it states the scope
 *     ("all sizes and lengths") explicitly, which is exactly the question a flat constant raises.
 *  3. Corroborating, for the UNHARDENED variant: engineersedge's "Standard Unhardened Ground Dowel
 *     Pins per ANSI/ASME B18.8.2" gives the same ±0.010 in. ⚠ Counted as corroboration only — it
 *     was read through search-result text, not fetched, so it is not load-bearing.
 *
 * ⭐ WHY SOURCE 2 IS TRUSTED BEYOND THIS ONE NUMBER: the same page's diameter table reproduces the
 * band McMaster prints on EVERY inch row of the leaf. Basic 0.1250 -> pin diameter 0.1251/0.1253,
 * i.e. +0.0001/+0.0003 — and McMaster prints exactly "0.0001" to 0.0003"" on 133 of its 134 inch
 * rows. A source that agrees with the vendor on the dimension we did NOT ask it about is a credible
 * source for the one we did. (Its Rockwell C47-58 core hardness matches the leaf's rows too.)
 *
 * ✅ SCOPE — CHECKED, THEN SETTLED BY THE STANDARD. ASME B18.8.2 covers FIVE pin families and three
 * distinct DOWEL products (hardened ground machine, hardened ground production, unhardened ground).
 * The secondary sources covered only some of them, so the constant was applied on the strength of
 * their agreement. §4.3.2 / §5.3.2 / §6.3.2 now state it for each product individually.
 * 📌 McMaster's leaf contains both kinds (High-Strength Alloy Steel at Rockwell C47-C60, and
 * Machinable 1215 Carbon Steel), which is precisely why the scope had to be checked.
 * ⚠⚠ AND THE TRAP IS REAL, PROVEN BY THE SAME DOCUMENT: B18.8.2's SPRING pins do NOT share this
 * rule. Table 9.4.2-1 gives them a tolerance that varies with BOTH pin size and length, and differs
 * between slotted and coiled types (slotted 1/16-3/4: ±0.015 / ±0.020 / ±0.025 / ±0.030 / ±0.035).
 * ⇒ One document, one family flat and another banded. **Never generalise a rule across the pin
 * families of a single standard.**
 *
 * ⚠ INCH-NATIVE ON PURPOSE, with its own return type. The value is a flat constant in INCHES; going
 * through millimetres would round-trip a number that is exact as written (0.010") through a float,
 * and `detectLengthInch()` exists for exactly that reason. A separate type makes it impossible to
 * hand these figures to a millimetre renderer by accident.
 * 📌 Unlike every other rule in this module, it depends on NOTHING — not diameter, not length. That
 * is what "all sizes and lengths" means, and it is why there is no table here.
 */
export interface InchLengthTolerance {
  /** Nominal length as given, INCHES. */
  nominalIn: number;
  minIn: number;
  maxIn: number;
  /** The symmetric half-width, INCHES. */
  plusMinusIn: number;
  standard: string;
}

export const ASME_B1882_STANDARD = "ASME B18.8.2 (length)";
export const ASME_B1882_LENGTH_PM_IN = 0.01;

/*
 * ASME B18.8.2 length tolerance for a nominal length in INCHES.
 *
 * ⚠ NO RANGE CHECK, and that is a sourced decision rather than an oversight: source 2 states the
 * tolerance for "all sizes and lengths". Every other function in this module returns null outside a
 * tabulated range because its sources tabulate rows; this source states a scope instead. Adding a
 * bound here would invent a limit the standard does not have.
 * Rejects only what is not a length at all.
 */
export function asmeB1882Length(lengthIn: number): InchLengthTolerance | null {
  if (!isFinite(lengthIn) || lengthIn <= 0) return null;
  return {
    nominalIn: lengthIn,
    minIn: lengthIn - ASME_B1882_LENGTH_PM_IN,
    maxIn: lengthIn + ASME_B1882_LENGTH_PM_IN,
    plusMinusIn: ASME_B1882_LENGTH_PM_IN,
    standard: ASME_B1882_STANDARD,
  };
}

/* ── GROOVED length, ASME B18.8.2 §8.5.2 — SOURCED 2026-09-11 (session 28) ─────────────────────
 *
 * 🔴🔴 THIS CLAUSE EXISTS, AND THIS PROJECT SPENT TEN SESSIONS ASSERTING IT DOES NOT.
 * `groovedstud.ts`, `sketch.ts` and the panel all carried the sentence *"ASME B18.8.2 states no
 * length tolerance for grooved products — its ±0.010″ is the plain-dowel clause and doesn't travel
 * here"*, and the panel PRINTED it to the user on every round-head grooved drive stud page. It is
 * false. §8.5.2 of the standard reads, verbatim:
 *   *"The tolerance on length of grooved pins and grooved drive studs shall be ±0.01 in. The
 *    tolerance on length of grooved T-head cotter pins shall be ±0.031 in."*
 * ⚠ The claim was never checked against the document — `SOURCING_ASME_B18_8_2.md` reads §3, §4–6
 * and §9 and never opened §8. ⇒ **An affirmative "the standard says nothing" is a CLAIM ABOUT A
 * DOCUMENT and needs a citation exactly like a number does.** Withholding costs nothing to state
 * and is therefore never audited; that is precisely why it must be.
 *
 * ── Sources (independent, and they agree) ─────────────────────────────────────────────────────
 *  1. ⭐ PRIMARY — `ASME B18.8.2-2020` §8.5.2, the copy in `MyDocs- might help/`. Read with the new
 *     `tools/pdfType3Text.mjs` and then VERIFIED BY EYE on a 190-dpi render of the page (p.16), not
 *     trusted to the extractor — the same posture as the Table 8.2.1-2 head figures.
 *  2. **DRIV-LOK `DRI-020` grooved-pin spec sheet**, "STANDARD GROOVED PIN DIMENSIONS" tolerance
 *     block: *"On Overall Length L: ±.010 for all diameters"*. The manufacturer, not a reseller.
 *
 * ⭐⭐ AND SOURCE 2 WAS VALIDATED ON THE HALF WE CAN CHECK — the §0a-37 standard. The same block
 * gives the DIAMETER as `+.000/−.0015 up to 7/64″` and `+.000/−.002 7/64″ and over`. ASME's own
 * Table 8.2.1-1 tabulates A max/min as basic/−0.0015 for 1/32…3/32 and basic/−0.0020 from 7/64 up
 * — the same two bands AND the same non-obvious breakpoint, in a sheet that never cites the table.
 * ⇒ The half of Driv-Lok we can check against data it did not write is exactly right.
 * ⛔ NOT counted as a source: the same sheet's SHEAR-PROOF ±.010. That is Driv-Lok's proprietary
 * pin, and `SOURCING_ASME_B18_8_2.md` already warns that the ±.010 figures sitting near the word
 * "dowel" in grooved-pin catalogues belong to proprietary products, not to B18.8.2.
 *
 * ⚠⚠ SEPARATE CONSTANT ON PURPOSE, AND IT MUST STAY SEPARATE. `ASME_B1882_LENGTH_PM_IN` (§4–6,
 * dowels) is 0.01 and this is 0.01 — the SAME NUMBER, from a DIFFERENT CLAUSE about a DIFFERENT
 * product family. Collapsing them would re-commit the error this module already records twice
 * ("never carry a rule across the pin families of a single document" — B18.8.2's own spring pins
 * get a 2-D band table, not a flat constant). If ASME revises one clause the other must not move,
 * and the panel must CREDIT the clause that actually governs the part in front of the user. */
/** ⚠ The clause number is PART OF THE CREDIT, not decoration. §4–6 and §8.5.2 give the same digits
 *  for different products, so "ASME B18.8.2" alone cannot say which one a row was sourced from —
 *  and that ambiguity is what let the false "no grooved length tolerance" claim survive. */
export const ASME_B1882_GROOVED_STANDARD = "ASME B18.8.2 §8.5.2";
export const ASME_B1882_GROOVED_LENGTH_PM_IN = 0.01;
/** Grooved T-HEAD COTTER pins get their own, much looser figure in the same sentence. Carried so
 *  the clause is recorded in full; McMaster's grooved leaves have shown no T-head cotter pin yet,
 *  so nothing reads it — and it must never be substituted for the pin/stud value above. */
export const ASME_B1882_THEAD_COTTER_LENGTH_PM_IN = 0.031;

/*
 * ASME B18.8.2 §8.5.2 length tolerance for a GROOVED pin or GROOVED DRIVE STUD, nominal in INCHES.
 *
 * ⚠ No range check, for the same sourced reason as `asmeB1882Length()` above: §8.5.2 states one
 * figure for the product, not a table of rows, and source 2 says "for all diameters". A bound here
 * would invent a limit neither source has.
 * ⛔ Grooved T-head cotter pins are NOT this function — they are ±0.031 in., and a caller that
 * cannot tell the two apart must withhold rather than pick.
 */
export function asmeB1882GroovedLength(lengthIn: number): InchLengthTolerance | null {
  if (!isFinite(lengthIn) || lengthIn <= 0) return null;
  return {
    nominalIn: lengthIn,
    minIn: lengthIn - ASME_B1882_GROOVED_LENGTH_PM_IN,
    maxIn: lengthIn + ASME_B1882_GROOVED_LENGTH_PM_IN,
    plusMinusIn: ASME_B1882_GROOVED_LENGTH_PM_IN,
    standard: ASME_B1882_GROOVED_STANDARD,
  };
}

/* ── COILED spring-pin length (ISO 8750 / ISO 8748), added 2026-08-05 (session 9) ──────────────
 *
 * Prompted by Niv asking why 91612A221 showed a diameter tolerance and no length. It showed none
 * because the spring-pin path had never had a length dimension at all — see MEMORY.md §0a-12.
 *
 * ── Sources (independent, agree EXACTLY on all three values) ─────────────────────────────────
 *  1. ⭐ **SPIROL** (who invented the coiled spring pin), sheet hosted by Intafast,
 *     `intafast.com/wp-content/uploads/2019/09/Spirol-Pin-Specifications_ISO8748_8750.pdf`:
 *     "Length Tolerances | 1 – 10 mm long ± 0.25 | 12 – 50 mm long ± 0.50 | Over 50 mm long ± 0.75",
 *     printed directly beneath its "Lengths in mm (ISO 8750)" list. Manufacturer catalogue, not a
 *     standards reprint.
 *  2. amironic.co.il SEP coiled-pin catalogue (supplied by Niv, `MyDocs- might help/`), the same
 *     block on all four of its ISO 8750 pages: ±0.25 (5–10) · ±0.50 (12–50) · ±0.75 (55+).
 *  3. ⭐ `fasteners.eu/standards/ISO/8750/` — a per-ROW table (`l | nominal | min | max`) rather
 *     than a band statement, 35 rows from l=4 to l=200, every row consistent with the three bands.
 *     A row table is a materially different shape of evidence from a band statement: it cannot
 *     agree by accident, and it pins the boundaries individually (l=10 → 9.75/10.25 = ±0.25,
 *     l=12 → 11.5/12.5 = ±0.5, l=55 → 54.25/55.75 = ±0.75).
 *
 * ⚠ MAX LENGTH RAISED 180 -> 200 on the strength of source 3, which tabulates l=200 explicitly as
 * 199.25/200.75. SPIROL's stocked-length list stops at 180; that was a list of what SPIROL sells,
 * never a statement that the rule ends there. Still a hard stop, not an extrapolation.
 *
 * ── ⚠ SCOPE: ISO 8750 (standard) and ISO 8748 (heavy). NOT ISO 8751 (light). ─────────────────
 * ISO 8748 rests on a WEAKER pair than ISO 8750 and this is the module's weakest link — revisit it
 * if a better source appears:
 *   - `fasteners.eu/standards/ISO/8748/` prints the SAME 35-row table on its ISO 8748 page. This
 *     is explicit and direct, but it is ONE publisher.
 *   - The SPIROL sheet is titled "COILED SPRING PINS TO ISO 8748 AND 8750" and its STANDARDS block
 *     names 8748/8750/8751. Its single "Length Tolerances" row carries NO duty qualifier — the
 *     "(ISO 8750)" heading above it labels the stocked-LENGTH LIST, not the tolerance row. Read
 *     that way it covers 8748 too, but the scope is INFERRED rather than printed. Weaker.
 * ⚠ ISO 8751 (light) has NO length source at all: fasteners.eu has no 8751 page (404) and
 * globalfastener's 8751 pages carry diameter/shear only. It is withheld in the panel, deliberately.
 * ⚠⚠ AND NOTE WHY THIS CAUTION IS EARNED: §0a-6 is the record of assuming two pin standards share
 * a length rule (DIN 6325 ≡ ISO 8734) and shipping a wrong number for it. The difference here is
 * that ISO 8748 has an EXPLICIT PUBLISHED TABLE, not an equivalence argument — but the direction
 * of the risk is the same, so the scope is stated rather than quietly widened to "coiled pins".
 *
 * ⚠ The two differ on the LOW BOUNDARY ONLY — SPIROL says the ±0.25 band starts at 1 mm, amironic
 * at 5 mm, which is simply amironic's shortest stocked pin (its table starts at SEP1.5-5). The
 * VALUES are identical. SPIROL's wider range is used because it is the manufacturer's own.
 * ⚠ Likewise amironic's "55+" and SPIROL's "Over 50" are the same rule: 55 is the next stocked
 * length after 50, so neither source tabulates anything between.
 *
 * ⭐ WHY THE SPIROL SHEET IS TRUSTED HERE: the same page's diameter table reproduces our shipped
 * ISO 8750 values EXACTLY for all 14 sizes Ø0.8–Ø12 (max and min), including the Ø1.5 = 1.73/1.62
 * corrected the same day, and its ISO 8748 row matches our heavy table at all 8 shared sizes. A
 * source that agrees on 44 independently-checked cells is a credible source for the 3 on this one.
 *
 * ⚠ SCOPE — coiled pins ONLY. Do NOT apply this to slotted pins. Neither source states a length
 * tolerance for ISO 8752 / ISO 13337, and amironic's ISO 8752 pages carry no such block at all
 * (checked: the tolerance legend appears on pp. 1–4, the ISO 8750 pages, and nowhere else).
 * 📌 Like every other band here, it depends ONLY on length, never on pin diameter.
 */
/* ── ⭐ UPDATED 2026-08-05 (session 11): ISO 8751 (LIGHT) IS NOW SOURCED, and 8748 is upgraded ──
 *
 * The scope caveats above are superseded, and both by EXPLICIT duty-headed tables:
 *  4. ⭐ SPIROL "Coiled Spring Pins Design Guide" (US), the manufacturer who invented the pin —
 *     one page PER DUTY, each with its own duty-correct heading and size range:
 *       p.19 `STANDARD DUTY … ISO 8750`  (ø0.8-10 | ø12-20)   ← reproduces the shipped rule exactly
 *       p.20 `HEAVY DUTY … ISO 8748`     (ø1.5-10 | ø12-20)
 *       p.21 `LIGHT DUTY … ISO 8751`     (ø1.5-8, single column)
 *     ⭐ That the light page carries a DIFFERENT size range from the other two is what shows it was
 *     authored per duty rather than copy-pasted — the specificity a copy would have got wrong.
 *     ⇒ ISO 8748's scope is now PRINTED, not inferred. The 🔶 weakest-link caveat above is retired.
 *  5. Vogelsang's ISO 8751 page — an explicit `Length | Length tolerance` table, 35 enumerated
 *     lengths banded by row colour. Independent publisher; its own errors prove separate
 *     transcription (`+/- .05` for the middle band, `+/ - 0.75` with a stray space, and calling
 *     ISO 8751 "formerly DIN 7344" when DIN 7344 is actually ISO 8748's predecessor).
 *     ⚠ CITE VOGELSANG FOR THE BAND STRUCTURE, SPIROL FOR THAT MIDDLE DIGIT. `.05` is a typo.
 *     📌 Vogelsang's 8748/8750/8751 length blocks are byte-identical, typos included ⇒ ONE
 *     publisher reused on three pages, counted ONCE. Its 8751 page was evidently cloned from 8748.
 *
 * ⇒ All three duties now have the SAME three band values, but each is SOURCED SEPARATELY rather
 * than carried across. That distinction is the whole of §0a-6's lesson and §0a-12's N1 lesson.
 *
 * ⚠ A NEW DIAMETER-DEPENDENT WRINKLE, and the first in this module: for STANDARD and HEAVY duty at
 * ø12–20, SPIROL prints `N/A` in the `L ≤ 10` row — that combination is not tabulated at all. LIGHT
 * duty has no such split (it stops at ø8). `coiledLength()` therefore takes an optional diameter
 * and withholds for that one combination rather than reporting an untabulated ±0.25.
 */
export type CoiledDuty = "standard" | "heavy" | "light";

/* ⚠ ONE STANDARD PER PAGE — the N1 rule from §0a-12. The buyer reads the standard their page
 * cites, so the attribution must name THAT one, not a slash-list of all three. */
const COILED_STANDARDS: Record<CoiledDuty, string> = {
  standard: "ISO 8750 (coiled pin length)",
  heavy: "ISO 8748 (coiled pin length)",
  light: "ISO 8751 (coiled pin length)",
};

/** @deprecated Kept for callers that predate the per-duty labels. Prefer `r.standard`. */
export const ISO8750_STANDARD = "ISO 8750 / 8748 (coiled pin length)";

/* Upper bound of each band (inclusive) -> symmetric tolerance, mm. Same shape as ISO 8734.
 * ⚠ Neither source tabulates 10 < l < 12; a nominal 11 mm therefore takes ±0.50, matching how
 * ISO8734_BANDS resolves its identical gap. Consistent, and flagged so it is not mistaken for
 * a sourced boundary. */
const ISO8750_BANDS: ReadonlyArray<readonly [number, number]> = [
  [10, 0.25],
  [50, 0.5],
  [200, 0.75],
];

/** Shortest and longest length these sources cover, mm. */
export const ISO8750_MIN_LENGTH = 1;
export const ISO8750_MAX_LENGTH = 200;

/* ⚠ LIGHT duty has its own floor. SPIROL's light page states `L ≤ 10` with no lower bound printed,
 * and Vogelsang's light enumeration begins at L = 4. 4 is therefore the shortest light-duty length
 * either source actually tabulates, and it is used rather than borrowing standard duty's 1 mm —
 * borrowing a bound across duties is exactly what this session's sourcing existed to stop. */
export const ISO8751_MIN_LENGTH = 4;

/* Diameters at and above which STANDARD and HEAVY duty have no `L ≤ 10` row at all (SPIROL prints
 * `N/A`). Light duty stops at ø8 and never reaches this. */
const COILED_NO_SHORT_LENGTH_DIA = 12;
const COILED_SHORT_LENGTH_MAX = 10;

/*
 * Coiled spring-pin length tolerance for a nominal length in mm.
 *
 * Returns null outside 1–200 mm rather than extrapolating. SPIROL's rule reads "Over 50 mm long"
 * with no stated ceiling; fasteners.eu tabulates to exactly l=200 and stops. Beyond that there is
 * no tabulated length to attach the band to, and continuing it would be inference. Same posture as
 * iso8734Length(), for the same reason.
 */
export function iso8750Length(
  lengthMm: number, duty: CoiledDuty = "standard", nominalDiaMm?: number,
): PinLengthTolerance | null {
  const floor = duty === "light" ? ISO8751_MIN_LENGTH : ISO8750_MIN_LENGTH;
  if (!isFinite(lengthMm) || lengthMm < floor || lengthMm > ISO8750_MAX_LENGTH) return null;

  /* The ø12–20 `N/A` cell. Only standard and heavy have the size split, and only the L ≤ 10 row
   * is blank — so this withholds one specific untabulated combination, not a whole duty. */
  if (duty !== "light" && nominalDiaMm != null && isFinite(nominalDiaMm)
      && nominalDiaMm >= COILED_NO_SHORT_LENGTH_DIA && lengthMm <= COILED_SHORT_LENGTH_MAX) {
    return null;
  }

  for (const [upper, tol] of ISO8750_BANDS) {
    if (lengthMm <= upper) {
      return {
        nominal: lengthMm,
        min: lengthMm - tol,
        max: lengthMm + tol,
        plusMinus: tol,
        standard: COILED_STANDARDS[duty],
      };
    }
  }
  return null;
}

export const pinLength = {
  iso8734Length, ISO8734_BANDS, ISO8734_STANDARD,
  iso8750Length, ISO8750_BANDS, ISO8750_STANDARD, COILED_STANDARDS,
  iso2338Length, ISO2338_BANDS, ISO2338_STANDARD,
  asmeB1882Length, ASME_B1882_STANDARD, ASME_B1882_LENGTH_PM_IN,
};
export default pinLength;

export { ISO8734_BANDS, ISO8750_BANDS, ISO2338_BANDS, COILED_STANDARDS };

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * MIL-P-21143/2 — CRES 303 straight headless dowel pin, .0002" UNDERSIZE. Sourced 2026-08-11.
 *
 * Niv found this on `98105A055` after the `Undersized Dowel Pins` leaf had been signed closed: the
 * leaf's stainless rows carry `MIL-P-21143/2-xx` in a `Mil. Spec.` column nothing in the code read.
 *
 * ⭐⭐ WHAT MAKES THIS SAFE TO SHIP IS NOT THE SOURCE — IT IS THE DECODE, CHECKED AGAINST McMASTER.
 * The slash sheet identifies a pin by a DASH NUMBER, not by dimensions, and the catalogue below
 * resolves that dash number into (diameter, length). Every one of the five dash numbers McMaster
 * prints in our capture decodes to **exactly** the diameter and length McMaster prints beside it:
 *
 *   /2-26  → Ø1/16" × 1/4"    98105A050 ✓      /2-110 → Ø3/16" × 1/2"   98105A060 ✓
 *   /2-46  → Ø3/32" × 1/4"    98105A053 ✓      /2-150 → Ø1/4"  × 1/2"   98105A063 ✓
 *   /2-68  → Ø1/8"  × 3/8"    98105A056 ✓
 *
 * **5 of 5, against the vendor's own catalogue.** That is the §0a-37 standard — verified against
 * data we did not write — applied to the identification scheme rather than to a tolerance value.
 *
 * ⭐⭐⭐ UPGRADED 2026-08-30 TO 14 OF 14, AND THE FIVE ABOVE ARE WHY IT NEEDED UPGRADING. The leaf
 * carries FOURTEEN MIL rows, each printing its diameter and length beside its dash number, and the
 * original verification checked five of them. Checking five and stopping is the exact move this
 * project has paid for more than once — **a spot-check is not an inventory** — and the other nine
 * cost nothing but a loop. All fourteen decode to McMaster's own printed Ø and L, asserted in
 * `tests/undersizedCategory.dom.test.ts`.
 * ⚠ What that pins is the IDENTIFICATION scheme, not a tolerance: a wrong grid formula would resolve
 * a dash number to a plausible pin of the WRONG size — the failure mode that looks right.
 *
 * ⭐⭐ AND THE DIAMETER IS NOW A PINNED ORACLE (flagged session 22, written 2026-08-30). The slash
 * sheet specifies `+0 / −0.0002"`; McMaster independently prints `-0.0002" to 0"` on all 14 rows.
 * Two documents that do not cite each other, same number, same parts — the strongest evidence this
 * series has, and it was sitting in prose until now.
 *
 * ⚠⚠ THE LENGTH TOLERANCE IS SINGLE-SOURCED, AND SAY SO. `±0.010"` comes from one manufacturer's
 * published table (Dowels, Pins & Shafts, Inc.). ⭐ It is CORROBORATED, not confirmed: it is the
 * same ±0.010" that **ASME B18.8.2-2020 itself** gives for inch dowel length — a figure this project
 * verified against the primary standard in session 16 (`SOURCING_ASME_B18_8_2.md`) and already
 * ships. Two independent documents, same number, same class of part.
 * 📌 If that ever looks like too thin a basis, the cheap answer is to withhold the length row again
 * — the diameter and the decode stand on their own.
 *
 * ⛔ SCOPE: `/2` only, the UNDERSIZE series. `/1` is the +0.0002" press-fit series and is NOT
 * encoded — McMaster's undersized leaf does not stock it, and a series we have not seen on a page
 * is a table we have no business writing. ⚠ The spec is superseded by NASM21143; McMaster still
 * cites the MIL number, so that is what we match.
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */

export const MIL_P_21143_2_STANDARD = "MIL-P-21143/2 (length)";

/** The slash sheet's diameter columns, in dash-number order. Inches. */
const MIL21143_2_DIAMETERS: readonly number[] = [
  1 / 32, 1 / 16, 3 / 32, 1 / 8, 5 / 32, 3 / 16, 7 / 32, 1 / 4,
];

/** The slash sheet's length rows, in dash-number order. Inches. */
const MIL21143_2_LENGTHS: readonly number[] = [
  0.0937, 0.1250, 0.1562, 0.1875, 0.2187, 0.2500, 0.3125,
  0.3750, 0.4375, 0.5000, 0.6250, 0.7500, 0.8750, 1.000,
];

/** ±, in inches, for every pin in the series. Flat — it does not vary with length. */
export const MIL21143_2_LENGTH_TOL_IN = 0.010;

export interface MilPinIdentity { diameterIn: number; lengthIn: number; dash: number; }

/* Decode `MIL-P-21143/2-150` into the pin it names.
 *
 * The dash number is a position in the slash sheet's grid: **20 per diameter column, +1 per length
 * row**, so `dash = 20 × (diameterIndex) + lengthIndex + 1`. ⭐ Derived from the published grid and
 * then CHECKED, not assumed — see the five confirmations above. A decode that produced a plausible
 * pin for the wrong dash number would be the worst kind of wrong here, because it would look right. */
export function milP21143Identity(spec: string): MilPinIdentity | null {
  const m = spec.match(/MIL-P-21143\/2-(\d+)/i);
  if (!m) return null;
  const dash = parseInt(m[1]!, 10);
  const col = Math.floor((dash - 1) / 20);
  const row = (dash - 1) % 20;
  const diameterIn = MIL21143_2_DIAMETERS[col];
  const lengthIn = MIL21143_2_LENGTHS[row];
  if (diameterIn == null || lengthIn == null) return null;
  return { diameterIn, lengthIn, dash };
}

/** The length band for a MIL-P-21143/2 pin, in inches. Null when the spec is not this series. */
export function milP21143Length(spec: string, lengthIn: number):
  { min: number; max: number; standard: string } | null {
  if (!/MIL-P-21143\/2\b/i.test(spec)) return null;
  if (!Number.isFinite(lengthIn) || lengthIn <= 0) return null;
  return {
    min: lengthIn - MIL21143_2_LENGTH_TOL_IN,
    max: lengthIn + MIL21143_2_LENGTH_TOL_IN,
    standard: MIL_P_21143_2_STANDARD,
  };
}

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * MS16555 — straight headless dowel pin, .0002" OVER nominal (PRESS FIT). Sourced 2026-09-16.
 *
 * The sibling of MIL-P-21143/2 above, at the other end of the fit: `/2` is the UNDERSIZE series,
 * MS16555 is the interference one. Its own sheet names `MIL-P-21143` as its procurement spec, so
 * they are one family, and McMaster stocks 89 CRES rows of it on the big `dowel-pins-1~~` leaf.
 *
 * 🔴 WHY THIS IS A CORRECTION AND NOT JUST AN ADDITION. Until today the panel told the buyer of
 * `98380A470`, in its own words: *"a military specification this extension has not sourced… we
 * just don't hold its numbers yet"* — beneath a headline claiming *"every number this panel could
 * show is already on the page."* Both sentences are now false, and they contradicted each other
 * even before they were: the first says there is a gap, the second says there is none.
 * ⇒ `DECISIONS.md` §4e again — A WITHHOLD IS A CLAIM. This one had stood since 2026-09-05.
 *
 * ⭐⭐⭐ THE LENGTH TOLERANCE IS PRIMARY, AND IT IS NOT IN A CLAUSE — IT IS THE TABLE'S ROW HEADER.
 * MS16555C Revision C (19 AUG 1985), pages 2 and 3: the leftmost column of TABLE II, TABLE III and
 * TABLE IV alike is headed, on three lines,
 *        L
 *     LENGTH
 *      ±.010
 * so it governs every length in all three tables, flat — it does not vary with length or with
 * diameter, exactly like `MIL21143_2_LENGTH_TOL_IN`. ⚠ Read by LOOKING at a 150-dpi render, not
 * extracted: the sheet is a 1985 scan and `tools/pdfText.mjs` returns only ASSIST's own download
 * watermark. Same discipline as the ASME B18.8.2 §8.5.2 read of v0.9.33.
 * 📌 The document is in the repo — `MyDocs- might help/MS16555C (DLA ASSIST, Rev C 19-AUG-1985).pdf`
 * plus `MS16555C p1/p2/p3.png` — so this never has to be re-fetched to be re-checked.
 * 📌 WHERE IT CAME FROM, because the route was the hard part: everyspec has only the two NOTICES
 * (5 KB cancellation, 18.7 KB validation) and reads as a dead end. DLA ASSIST
 * (`quicksearch.dla.mil/qsDocDetails.aspx?ident_number=39078`) lists the full Revision History and
 * serves the body free. It is a JS postback app, so it must be driven in a browser, not fetched.
 *
 * ⭐⭐ WHAT LICENSES TRUSTING IT — five numbers on McMaster's own page, checked against the sheet,
 * none of which we wrote (§0a-37). From `98380A470`, Ø1/8" × 3/8", 416 stainless:
 *   Dia. Tolerance `0.0001" to 0.0003"`   = TABLE I ØD at .1250: max .1253 / min .1251   ✓
 *   Double Shear Breaking Strength `1,800 lbf` = TABLE I, .1250 row, **CRES** column: 1,800  ✓
 *   Min. Hardness `Rockwell C36`          = REQUIREMENT 2: type 416 pins are 36–42 HRC     ✓
 *   Material `416 Stainless Steel`        = REQUIREMENT 1: TYPE 416 (UNS S41600)           ✓
 *   `MS16555-625`                         = TABLE IV, Ø.125 × .375                         ✓
 * The one number McMaster does NOT print is the length tolerance. That is the whole feature.
 * ⚠ Note the title's "(.0002 OVER NOMINAL SIZE)" is the NOMINAL interference — the middle of the
 * band — not the limits. A widely-repeated vendor summary flattens it to "-0/+0.0002", which does
 * not match TABLE I and does not match what McMaster prints. Do not adopt it.
 *
 * ⛔ SCOPE: the length only. The DIAMETER is not served here and must not be — McMaster prints it
 * on every one of the 89 rows, so §1 defers to the page.
 * ⚠ The spec is CANCELLED (16 MAR 2000, superseded by NASM16555). McMaster still cites the MS
 * number, so that is what we match — the same posture as MIL-P-21143/NASM21143 above.
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */

export const MS16555_STANDARD = "MS16555 (length)";

/** ±, in inches, for every pin in every table of the sheet. Flat — it does not vary. */
export const MS16555_LENGTH_TOL_IN = 0.010;

/* TABLE IV — DASH NUMBERS AND DIMENSIONS, CORROSION RESISTANT STEEL. MS16555C p.3, keyed by the
 * sheet's own nominal-size column heading; each entry is [length, dash] as the cell sits.
 *
 * ⛔ TABLE IV ONLY — the CRES table, dash 601–744. TABLE II (carbon/alloy plain, 1–144) and
 * TABLE III (phosphate coated, 301–444) are NOT encoded, for the same reason `/1` was left out
 * above: no McMaster page has shown one, and a series we have not seen on a page is a table we
 * have no business writing. All three share this same ±.010 length tolerance, so nothing is lost.
 *
 * ⚠ THE SHEET'S ROUNDING IS ITS OWN. It prints 3/16" as `.188` and 5/16" as `.312`, while McMaster
 * prints the fraction. `ms16555Identity()` therefore matches on tolerance, not equality. */
const MS16555_TABLE_IV: ReadonlyArray<readonly [number, ReadonlyArray<readonly [number, number]>]> = [
  [0.0625, [[.188, 601], [.250, 602], [.312, 603], [.375, 604], [.438, 605], [.500, 606], [.625, 607], [.750, 608]]],
  [0.0781, [[.250, 609], [.312, 610], [.375, 611], [.438, 612], [.500, 613], [.625, 614], [.750, 615], [.875, 616]]],
  [0.0938, [[.312, 617], [.375, 618], [.438, 619], [.500, 620], [.625, 621], [.750, 622], [.875, 623], [1.000, 624]]],
  [0.125,  [[.375, 625], [.438, 626], [.500, 627], [.625, 628], [.750, 629], [.875, 630], [1.000, 631], [1.250, 632], [1.500, 633]]],
  [0.1562, [[.500, 634], [.625, 635], [.750, 636], [.875, 637], [1.000, 638], [1.250, 639]]],
  [0.1875, [[.625, 640], [.750, 641], [.875, 642], [1.000, 643], [1.250, 644], [1.500, 645]]],
  [0.250,  [[.750, 646], [.875, 647], [1.000, 648], [1.250, 649], [1.500, 650], [1.750, 651], [2.000, 652]]],
  [0.3125, [[1.000, 653], [1.250, 654], [1.500, 655], [1.750, 656], [2.000, 657], [2.250, 658], [2.500, 659]]],
  [0.375,  [[1.250, 660], [1.500, 661], [1.750, 662], [2.000, 663], [2.250, 664], [2.500, 665], [2.750, 666], [3.000, 667]]],
  [0.4375, [[1.500, 668], [1.750, 669], [2.000, 670], [2.250, 671], [2.500, 672], [2.750, 673], [3.000, 674]]],
  [0.500,  [[1.500, 677], [1.750, 678], [2.000, 679], [2.250, 680], [2.500, 681], [2.750, 682], [3.000, 683], [3.250, 684], [3.500, 685], [3.750, 686], [4.000, 687]]],
  [0.625,  [[2.000, 688], [2.250, 689], [2.500, 690], [2.750, 691], [3.000, 692], [3.250, 693], [3.500, 694], [3.750, 695], [4.000, 696], [4.500, 698], [5.000, 700]]],
  [0.750,  [[2.250, 701], [2.500, 702], [2.750, 703], [3.000, 704], [3.250, 705], [3.500, 706], [3.750, 707], [4.000, 708], [4.500, 710], [5.000, 712], [6.000, 716]]],
  [0.875,  [[2.750, 717], [3.000, 718], [3.250, 719], [3.500, 720], [3.750, 721], [4.000, 722], [4.500, 724], [5.000, 726], [6.000, 730]]],
  [1.000,  [[3.000, 732], [3.250, 733], [3.500, 734], [3.750, 735], [4.000, 736], [4.500, 738], [5.000, 740], [6.000, 744]]],
];

/* Decode `MS16555-625` into the pin TABLE IV says it is.
 *
 * ⭐⭐ THIS IS EVIDENCE, NOT MACHINERY — `ms16555Length()` never calls it, exactly as
 * `milP21143Length()` never calls `milP21143Identity()`. The length band comes from McMaster's own
 * printed length; the decode exists so the claim "this page's pin is in TABLE IV" can be TESTED.
 * ⭐⭐⭐ And it is: all 89 rows McMaster stocks decode to the diameter and length McMaster prints
 * beside them — **89 of 89**, against `tests/fixtures/categories/ms16555-dowel-pins.json`, a
 * catalogue we did not write. The `/2` series shipped on 14 of 14; this is the same check, six
 * times over. ⚠ A grid formula that resolved a dash number to a plausible pin of the WRONG size is
 * the failure mode that looks right, which is why this is a transcribed table and not a formula.
 * 📌 It is also why the gaps are left as gaps: dash 609–616 are the Ø.0781" column, a size the
 * sheet marks "INACTIVE FOR NEW DESIGN AFTER 8 APR 1975" and McMaster stocks none of. An
 * interpolating decode would have filled them with longer Ø1/16" pins, plausibly and wrongly. */
export function ms16555Identity(spec: string): MilPinIdentity | null {
  const m = spec.match(/\bMS\s?16555-(\d+)/i);
  if (!m) return null;
  const dash = parseInt(m[1]!, 10);
  for (const [diameterIn, cells] of MS16555_TABLE_IV) {
    for (const [lengthIn, d] of cells) {
      if (d === dash) return { diameterIn, lengthIn, dash };
    }
  }
  return null;
}

/** The length band for an MS16555 pin, in inches. Null when the spec is not this series. */
export function ms16555Length(spec: string, lengthIn: number):
  { min: number; max: number; standard: string } | null {
  if (!/\bMS\s?16555\b/i.test(spec)) return null;
  if (!Number.isFinite(lengthIn) || lengthIn <= 0) return null;
  return {
    min: lengthIn - MS16555_LENGTH_TOL_IN,
    max: lengthIn + MS16555_LENGTH_TOL_IN,
    standard: MS16555_STANDARD,
  };
}
