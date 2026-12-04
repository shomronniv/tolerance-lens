/*
 * S5 — HEX HEAD BOLTS / SCREWS. ISO 4014 (metric) and ASME B18.2.1 (inch).
 *
 * PLAN_v0.7 §S5, the week-one target. McMaster prints width across flats, head height and body
 * diameter as BARE NOMINALS, exactly like the socket-head family — and on a hex head the width
 * across flats is the WRENCH SIZE, which is the single most consequential number in this project
 * so far: get it wrong and the buyer's spanner does not fit the part.
 *
 * ── ⭐ PROVENANCE — the best this project has had, because one source is the STANDARD ITSELF ────
 * METRIC, ISO 4014:2022, product grades A and B:
 *   1. ⭐ ISO 4014:2022(E) — the standard's own published preview, Tables 1–4, read with
 *      `tools/pdfLayout.mjs` (cdn.standards.iteh.ai sample 72579). Same publisher route that
 *      settled the ISO 8734 length dispute in MEMORY.md §0a-6.
 *   2. globalfastener.com/standards/detail_22864.html  (ISO 4014 - 2022)
 *   3. fullerfasteners.com/tech/iso-4014-specifications-hex-head-bolts-with-socket/
 * Every encoded cell was diffed across all three. ZERO disagreements.
 *
 * ⚠ SOURCES 2 AND 3 ARE NOT INDEPENDENT OF EACH OTHER — and noticing that is the point.
 * Their tables are byte-identical in LAYOUT: the same non-standard row labels (`L1`, `k_1`), the
 * same "max=nominal size" phrasing, and the same fullwidth `＜` character in "125＜L≤200". That is
 * common ancestry, i.e. one upstream wearing two coats. Two copies of one sheet is SINGLE
 * sourcing in disguise, and Guiding Principle 1 would have been satisfied only in appearance.
 * ⇒ The standard's own table is what makes this genuinely multi-sourced. 📌 The general lesson,
 * and it is new: check whether two agreeing sources are agreeing or merely IDENTICAL.
 *
 * INCH, ASME B18.2.1 — ⭐ TRIPLE-sourced, diffed cell by cell, ZERO disagreements:
 *   1. boltport.com/standards/asme-b18.2.1/hex-cap-screws/ and /hex-bolts/
 *   2. globalfastener.com/standards/detail_4539.html (T6 Hex Cap Screws, 2012)
 *      globalfastener.com/standards/detail_2840.html (T2 Hex Bolts, 2010)
 *   3. ⭐ ADDED 2026-08-05 — Brighton-Best International tech guides, PUBLISHED 2020, read with
 *      `tools/pdfLayout.mjs` first try (the §0a-11 S5 route again):
 *        fastenersetcinc.com/documents/BBI Tech Guides/Hex Head Cap Screws.pdf
 *        brightonbest.com/download/pds/Hex_Head_Bolts_2019.pdf
 *      Confirms E, F, G, H max/min AND `ltShort`/`ltLong` on BOTH tables, and independently shows
 *      the hex bolt sheet has NO 9/16 row. A major distributor, independent of 1 and 2.
 * Boltport is the same publisher that carried the ASME B18.3 inch table in `socketcap.ts`.
 * 📌 This third source arrived while sourcing the basic head heights (see `INCH_BOLT_H_BASIC`) —
 * it upgrades data that was ALREADY SHIPPING, which is the cheapest provenance win available.
 *
 * ⛔ **Deliberately NOT used:** several search hits (zzsteels, wanhong-fastener, scribd) serve what
 * are evidently COMPLETE COPIES of the paywalled ASME B18.2.1 standard. Same call as the pirated
 * ISO 2338 PDF (MEMORY.md §0a) and the finesz/camtech copies refused in `socketcap.ts`: reading
 * *values* off a vendor sheet is defensible, mining an unauthorised copy of the standard is not.
 * Vendor sheets were sufficient. Values only — no table layout is reproduced (MEMORY.md §8).
 *
 * ══════════════════════════════════════════════════════════════════════════════════════════════
 * ⚠⚠ THE TWO TRAPS IN THIS FAMILY. Both are "plausible, confident, wrong" — the dowel-bug shape.
 * ══════════════════════════════════════════════════════════════════════════════════════════════
 *
 * TRAP 1 — **A HEX BOLT IS NOT A HEX CAP SCREW.** ASME B18.2.1 tabulates them as two different
 * products, and they differ on the dimensions that matter most:
 *      1/2" head height H max:  hex bolt 0.364  vs  hex cap screw 0.323   (0.041" apart)
 *      1/4" body diameter E max: hex bolt 0.260  vs  hex cap screw 0.250
 *      1/2" width across flats F min: hex bolt 0.725 vs hex cap screw 0.736
 * The cap screw is the finished, closer-toleranced product; the bolt is the unfinished one and its
 * body may run OVERSIZE of nominal (0.260 on a 0.250 bolt), which is precisely the number a buyer
 * uses to size a clearance hole. ⇒ Two separate tables, never merged, and `INCH_TABLES` is keyed
 * by product so a caller cannot reach for "the inch table" and silently get the wrong one.
 * 📌 Hex bolts have **no 9/16 size**; hex cap screws do. A missing key is the honest answer there.
 *
 * TRAP 2 — **DIN 931/933 AND ISO 4014/4017 DISAGREE, at exactly four sizes.**
 *      M10: s 17 (DIN) vs 16 (ISO)   M12: 19 vs 18   M14: 22 vs 21   M22: 32 vs 34
 * Every other size is identical. Double-sourced (fasteners.eu's DIN-vs-ISO split table, plus
 * independent published statements that the two standards differ at exactly M10/M12/M14/M22).
 * ⚠ And the two designations are still used INTERCHANGEABLY in the trade, so a page that says
 * only "DIN 931" genuinely does not determine the wrench size at those four sizes.
 * ⇒ `DIN_ISO_DIVERGENT` marks them. A DIN-only page must WITHHOLD `s`/`e` there and name both
 * candidates, rather than pick one — the same call as the metric screw length gate in §0a-14,
 * where Guiding Principle 1 was applied to the CHOICE OF STANDARD and not merely to the digits.
 * "A wrong number is worse than no number", and here the wrong number is a spanner that won't fit.
 *
 * ⚠ GRADE A vs GRADE B is a real tolerance difference and is gated on SIZE **and LENGTH**:
 * ISO 4014 grade A applies to d ≤ M24 AND l ≤ 10d or 150 mm (whichever is shorter); grade B
 * otherwise. Grade B is looser everywhere (M20 s min 29.16 vs 29.67; k max 12.85 vs 12.715).
 * ⇒ `pickGrade()` needs the length, and returns null when the length is unknown rather than
 * assuming grade A — assuming the tighter grade would understate the permitted variation.
 */

export type HexProduct = "hex-bolt" | "hex-cap-screw";
export type HexGrade = "A" | "B";

/* ── METRIC, ISO 4014 ──────────────────────────────────────────────────────────────────────── */

export interface HexMetricDims {
  size: string;
  pitch: number;
  grade: HexGrade;
  /** Reference thread length b, for l ≤ 125 mm. */
  bRef: number;
  /** Transition (under-head fillet) diameter, max. */
  daMax: number;
  /** Body / shank diameter ds. Max is the nominal size. */
  dsMax: number;
  dsMin: number;
  /** Bearing (washer face) diameter dw, min. */
  dwMin: number;
  /** Width across corners e, min. */
  eMin: number;
  /** Head height k. */
  kNominal: number;
  kMax: number;
  kMin: number;
  /** Wrenching height kw, min. */
  kwMin: number;
  /** Under-head fillet radius, min. */
  rMin: number;
  /** Width across flats s — THE WRENCH SIZE. Max is the nominal size. */
  sMax: number;
  sMin: number;
  /** True where DIN 931/933 tabulates a DIFFERENT s and e from ISO 4014/4017. */
  dinIsoDivergent: boolean;
}

/* Sizes where DIN 931/933 and ISO 4014/4017 genuinely disagree on width across flats. */
export const DIN_ISO_DIVERGENT = ["M10", "M12", "M14", "M22"] as const;

/* The width across flats DIN 931/933 tabulates at the four divergent sizes, for the panel to name
 * as the alternative candidate. Equal to `DIN_931_HEAD[size].s`. */
export const DIN_S_AT_DIVERGENT: Record<string, number> = {
  M10: 17, M12: 19, M14: 22, M22: 32,
};

/* ⭐ DIN 931-1:1987, Table pp. 3–4 — the wrench size at the four divergent sizes, SHIPPED session 34.
 * Read by eye off 200-dpi renders of `MyDocs- might help/DIN931-1.pdf` (rotated; the text layer was
 * not used). Only s and e: both are RE-DERIVED in `hexbolt.test.ts` from ISO 286 and the standard's
 * own ratio (s min = s − IT13 grade A / − IT15 grade B; e min = 1.13·s min), so a misread cell fails.
 * ⛔ dw is NOT here: DIN's dw follows no formula (M10 15.6 ≠ 0.95 × 16.73), so it has one source.
 * ⛔ Grade B is null at M10–M14 because DIN prints DASHES there — 1987 is harmonised with ISO
 * 4014:1988, which also starts grade B at M16. Null means "the standard gives none", not "missing".
 * k and ds are not repeated: at these sizes DIN 931's equal ISO 4014's, which the panel already serves. */
export interface Din931Head { s: number; sMinA: number; sMinB: number | null; eMinA: number; eMinB: number | null }
export const DIN_931_STANDARD = "DIN 931-1:1987";
export const DIN_931_HEAD: Record<string, Din931Head> = {
  M10: { s: 17, sMinA: 16.73, sMinB: null, eMinA: 18.9, eMinB: null },
  M12: { s: 19, sMinA: 18.67, sMinB: null, eMinA: 21.1, eMinB: null },
  M14: { s: 22, sMinA: 21.67, sMinB: null, eMinA: 24.49, eMinB: null },
  M22: { s: 32, sMinA: 31.61, sMinB: 31, eMinA: 35.72, eMinB: 35.03 },
};

/* Non-preferred sizes — the standard prints these in brackets. */
export const METRIC_NON_PREFERRED = ["M3.5", "M7", "M14", "M18", "M22"] as const;

/*
 * Column order:
 * [pitch, bRef, daMax, dsMax, dsMin, dwMin, eMin, kNominal, kMax, kMin, kwMin, rMin, sMax, sMin]
 */
type MRow = readonly [
  number, number, number, number, number, number, number,
  number, number, number, number, number, number, number,
];

/* ISO 4014:2022 Tables 1–3 — product grade A, M1.6 to M24. Triple-sourced. */
const METRIC_A: Record<string, MRow> = {
  "M1.6": [0.35, 9, 2.0, 1.6, 1.46, 2.54, 3.41, 1.1, 1.225, 0.975, 0.68, 0.1, 3.2, 3.02],
  "M2": [0.4, 10, 2.6, 2.0, 1.86, 3.34, 4.32, 1.4, 1.525, 1.275, 0.89, 0.1, 4.0, 3.82],
  "M2.5": [0.45, 11, 3.1, 2.5, 2.36, 4.34, 5.45, 1.7, 1.825, 1.575, 1.1, 0.1, 5.0, 4.82],
  "M3": [0.5, 12, 3.6, 3.0, 2.86, 4.84, 6.01, 2, 2.125, 1.875, 1.31, 0.1, 5.5, 5.32],
  "M3.5": [0.6, 13, 4.1, 3.5, 3.32, 5.34, 6.58, 2.4, 2.525, 2.275, 1.59, 0.1, 6.0, 5.82],
  "M4": [0.7, 14, 4.7, 4.0, 3.82, 6.2, 7.66, 2.8, 2.925, 2.675, 1.87, 0.2, 7.0, 6.78],
  "M5": [0.8, 16, 5.7, 5.0, 4.82, 7.2, 8.79, 3.5, 3.65, 3.35, 2.35, 0.2, 8.0, 7.78],
  "M6": [1, 18, 6.8, 6.0, 5.82, 8.88, 11.05, 4.0, 4.15, 3.85, 2.7, 0.25, 10.0, 9.78],
  "M7": [1, 20, 7.8, 7.0, 6.78, 9.63, 12.12, 4.8, 4.95, 4.65, 3.26, 0.25, 11.0, 10.73],
  "M8": [1.25, 22, 9.2, 8.0, 7.78, 11.63, 14.38, 5.3, 5.45, 5.15, 3.61, 0.4, 13.0, 12.73],
  "M10": [1.5, 26, 11.2, 10.0, 9.78, 14.63, 17.77, 6.4, 6.58, 6.22, 4.35, 0.4, 16.0, 15.73],
  "M12": [1.75, 30, 13.7, 12.0, 11.73, 16.63, 20.03, 7.5, 7.68, 7.32, 5.12, 0.6, 18.0, 17.73],
  "M14": [2, 34, 15.7, 14.0, 13.73, 19.64, 23.36, 8.8, 8.98, 8.62, 6.03, 0.6, 21.0, 20.67],
  "M16": [2, 38, 17.7, 16.0, 15.73, 22.49, 26.75, 10, 10.18, 9.82, 6.87, 0.6, 24.0, 23.67],
  "M18": [2.5, 42, 20.2, 18.0, 17.73, 25.34, 30.14, 11.5, 11.715, 11.285, 7.9, 0.6, 27.0, 26.67],
  "M20": [2.5, 46, 22.4, 20.0, 19.67, 28.19, 33.53, 12.5, 12.715, 12.285, 8.6, 0.8, 30.0, 29.67],
  "M22": [2.5, 50, 24.4, 22.0, 21.67, 31.71, 37.72, 14, 14.215, 13.785, 9.65, 0.8, 34.0, 33.38],
  "M24": [3, 54, 26.4, 24.0, 23.67, 33.61, 39.98, 15, 15.215, 14.785, 10.35, 0.8, 36.0, 35.38],
};

/* Product grade B. M16–M27: ISO 4014:2022 Table 4, triple-sourced. M1.6–M14 and M30–M64:
 * ISO 4014:1999 (see the two blocks below).
 * 🔄 M30–M64 were DELIBERATELY OMITTED until v0.9.41: they sat outside the 2022 preview, so their
 * only support was globalfastener + Fuller — one source, not two. ISO 4014:1999 Table 1 (continued)
 * prints them, and the derivation test re-derives every cell, so they now have two routes.
 * ⭐ THIRD SOURCE for every grade B head row M16–M64: ISO 4017:2022 Tables 3–4 (the fully threaded
 * sibling, 2022 edition) print the same s/k/e/dw/kw digit for digit — pinned in `hexbolt.test.ts`.
 * That is also the check that ISO 4017's head IS ISO 4014's head, which the code always assumed.
 * A missing key (M7, M33, M39 …, anything past M64) returns null, which is the honest answer. */
const METRIC_B: Record<string, MRow> = {
  /* ── BELOW M16: ISO 4014:1999 (= EN ISO 4014:2000), Tables 1–2 — added v0.9.40, 2026-09-30. ──
   * Read BY EYE on 300-dpi renders of `MyDocs- might help/feismo.com-din-en-iso-4014-pr_….pdf`
   * (a scan; no text layer to trust). ⚠ ISO 4014:1988 and DIN 931-1:1987 print DASHES here — the
   * 1999 edition is where these rows first appear, which is why v0.9.39 briefly said "outside
   * ISO 4014". SECOND SOURCE: every ds/s/k/e/kw value is re-derived in `hexbolt.test.ts` from
   * ISO 286 IT grades (ds h14, s h14/h15, k js15) and the standard's own ratios (e = 1.13·s min,
   * kw = 0.7·k min) — a different route to the same digits, so a misread cell cannot survive.
   * pitch, bRef, daMax, rMin are identical to the grade-A row (same in both editions).
   * ⛔ dwMin is NaN for M1.6–M5 and M3.5: ISO 4014:2022 CHANGED grade A dw at exactly those sizes
   * (M4: 5.88 in 1999/2011 → 6.2 in 2022), so the older grade B dw may be superseded too. 2011 does
   * not help (it still has the old grade A values). The only 2022 grade B dw seen (globalfastener,
   * M4 6.06 vs 5.74) is single-sourced off a page that mixes grade A k/s into its "grade B" table —
   * a hint the withhold is right, not a number to ship. M6 and up: grade A dw agrees across editions.
   * ✅ M5 — from ISO 4014:2011 Table 1 (v0.9.42). 1999 MISPRINTS its grade B k ("3,26 / 2,35", a max
   * BELOW the 3.5 nominal). 2011 prints 3,74 / 3,26 — exactly the js15 band the derivation test
   * predicted — and every other M5 cell equals 1999 (ds 4,70 · dw 6,74 · e 8,63 · kw 2,28 · s 7,64).
   * Read from the 2011 PDF's text layer AND by eye on a 200-dpi render. Source copy:
   * `MyDocs- might help/ISO-4014-2011.pdf`.
   * ⛔ M7 OMITTED: not in ISO 4014:1999 at all (Table 2 lists M3.5, M14, M18, M22, M27). */
  "M1.6": [0.35, 9, 2.0, 1.6, 1.35, NaN, 3.28, 1.1, 1.3, 0.9, 0.63, 0.1, 3.2, 2.90],
  "M2": [0.4, 10, 2.6, 2.0, 1.75, NaN, 4.18, 1.4, 1.6, 1.2, 0.84, 0.1, 4.0, 3.70],
  "M2.5": [0.45, 11, 3.1, 2.5, 2.25, NaN, 5.31, 1.7, 1.9, 1.5, 1.05, 0.1, 5.0, 4.70],
  "M3": [0.5, 12, 3.6, 3.0, 2.75, NaN, 5.88, 2, 2.2, 1.8, 1.26, 0.1, 5.5, 5.20],
  "M3.5": [0.6, 13, 4.1, 3.5, 3.20, NaN, 6.44, 2.4, 2.6, 2.2, 1.54, 0.1, 6.0, 5.70],
  "M4": [0.7, 14, 4.7, 4.0, 3.70, NaN, 7.50, 2.8, 3.0, 2.6, 1.82, 0.2, 7.0, 6.64],
  "M5": [0.8, 16, 5.7, 5.0, 4.70, NaN, 8.63, 3.5, 3.74, 3.26, 2.28, 0.2, 8.0, 7.64],
  "M6": [1, 18, 6.8, 6.0, 5.70, 8.74, 10.89, 4.0, 4.24, 3.76, 2.63, 0.25, 10.0, 9.64],
  "M8": [1.25, 22, 9.2, 8.0, 7.64, 11.47, 14.20, 5.3, 5.54, 5.06, 3.54, 0.4, 13.0, 12.57],
  "M10": [1.5, 26, 11.2, 10.0, 9.64, 14.47, 17.59, 6.4, 6.69, 6.11, 4.28, 0.4, 16.0, 15.57],
  "M12": [1.75, 30, 13.7, 12.0, 11.57, 16.47, 19.85, 7.5, 7.79, 7.21, 5.05, 0.6, 18.0, 17.57],
  "M14": [2, 34, 15.7, 14.0, 13.57, 19.15, 22.78, 8.8, 9.09, 8.51, 5.96, 0.6, 21.0, 20.16],
  /* ── M16–M27: ISO 4014:2022 Table 4 (below). ── */
  "M16": [2, 44, 17.7, 16.0, 15.57, 22.0, 26.17, 10, 10.29, 9.71, 6.8, 0.6, 24.0, 23.16],
  "M18": [2.5, 48, 20.2, 18.0, 17.57, 24.85, 29.56, 11.5, 11.85, 11.15, 7.81, 0.6, 27.0, 26.16],
  "M20": [2.5, 52, 22.4, 20.0, 19.48, 27.7, 32.95, 12.5, 12.85, 12.15, 8.51, 0.8, 30.0, 29.16],
  "M22": [2.5, 56, 24.4, 22.0, 21.48, 31.35, 37.29, 14, 14.35, 13.65, 9.56, 0.8, 34.0, 33.0],
  "M24": [3, 60, 26.4, 24.0, 23.48, 33.25, 39.55, 15, 15.35, 14.65, 10.26, 0.8, 36.0, 35.0],
  "M27": [3, 66, 30.4, 27.0, 26.48, 38.0, 45.2, 17, 17.35, 16.65, 11.66, 1.0, 41.0, 40.0],
  /* ── ABOVE M27: ISO 4014:1999 Table 1 (continued), p. 8 — added v0.9.41, 2026-10-01. ──
   * Read by eye off `MyDocs- might help/ISO 4014-1999 Table 1 cont (p8).png`. Grade A is "—" here
   * (grade A stops at M24), so every toleranced cell is grade B.
   * ⭐ EDITION CHECK: the same page's grade B columns for M16, M20 and M24 match ISO 4014:2022
   * Table 4 digit for digit (ds, dw, e, k, kw, s), so 2022 did not revise grade B in this range —
   * the evidence that 1999 is still the standard for M30 up. M30–M64 themselves are outside the
   * 2022 preview, so that is inference from the neighbours, not a reading.
   * SECOND SOURCE: `hexbolt.test.ts` re-derives ds/s/k/e/kw from ISO 286, and dw = 0.95·s min
   * (which holds for every grade B row M16 up, 2022 rows included).
   * bRef = the "c" column (125 < l ≤ 200), the convention of the 2022 grade B rows above; M56/M64
   * print no "c", so their "d" (l > 200) is used. Not displayed by the panel.
   * ⛔ The non-preferred M33, M39, M45, M52, M60 are NOT in ISO 4014:1999 (Table 2 ends at M27). */
  "M30": [3.5, 72, 33.4, 30.0, 29.48, 42.75, 50.85, 18.7, 19.12, 18.28, 12.8, 1.0, 46.0, 45.0],
  "M36": [4, 84, 39.4, 36.0, 35.38, 51.11, 60.79, 22.5, 22.92, 22.08, 15.46, 1.0, 55.0, 53.8],
  "M42": [4.5, 96, 45.6, 42.0, 41.38, 59.95, 71.3, 26, 26.42, 25.58, 17.91, 1.2, 65.0, 63.1],
  "M48": [5, 108, 52.6, 48.0, 47.38, 69.45, 82.6, 30, 30.42, 29.58, 20.71, 1.6, 75.0, 73.1],
  "M56": [5.5, 137, 63, 56.0, 55.26, 78.66, 93.56, 35, 35.5, 34.5, 24.15, 2, 85.0, 82.8],
  "M64": [6, 153, 71, 64.0, 63.26, 88.16, 104.86, 40, 40.5, 39.5, 27.65, 2, 95.0, 92.8],
};

export const METRIC_STANDARD = "ISO 4014 / ISO 4017 (DIN 931 / DIN 933)";
export const METRIC_SOURCE =
  "ISO 4014:2022 (the standard's own table, confirmed by globalfastener + Fuller Fasteners)";
export const METRIC_SIZES_A = Object.keys(METRIC_A);
export const METRIC_SIZES_B = Object.keys(METRIC_B);
/* Grade-B rows taken from ISO 4014:1999 rather than 2022 — the panel names the edition for these. */
export const METRIC_B_FROM_1999 = [
  "M1.6", "M2", "M2.5", "M3", "M3.5", "M4", "M6", "M8", "M10", "M12", "M14",
  "M30", "M36", "M42", "M48", "M56", "M64",
];
/* Taken from ISO 4014:2011 instead — the 1999 edition misprints this row. */
export const METRIC_B_FROM_2011 = ["M5"];
/* Why a grade-B size below M27 is NOT held — said in the panel instead of a generic sentence. */
export const METRIC_B_GAP_REASON: Record<string, string> = {
  M7: "M7 does not appear in ISO 4014's grade B tables (1999 edition)",
};

/** Normalise "m10", "M10x1.5", "M10 x 1,5", "M10-1.5" to the tabulated key "M10". */
export function normaliseMetricSize(raw: string): string | null {
  if (!raw) return null;
  const m = raw.trim().match(/^M\s*(\d+(?:[.,]\d+)?)/i);
  if (!m) return null;
  return "M" + String(parseFloat(m[1]!.replace(",", ".")));
}

/*
 * ISO 4014 product grade, which needs BOTH the diameter and the length:
 *   grade A  ⇔  d ≤ M24  AND  l ≤ min(10d, 150 mm)
 *   grade B  otherwise
 *
 * ⚠ Returns null when the length is unknown. Defaulting to grade A would silently show the
 * TIGHTER tolerances — understating how much the part may legally vary, which is the direction
 * that hurts a buyer machining to these numbers. Same instinct as the "assuming class m6" banner:
 * an assumption the user cannot see is the bug.
 */
export function pickGrade(sizeKey: string, lengthMm: number | null): HexGrade | null {
  const dia = parseFloat(sizeKey.replace(/^M/i, ""));
  if (!isFinite(dia)) return null;
  if (dia > 24) return "B";
  if (lengthMm == null || !isFinite(lengthMm)) return null;
  return lengthMm <= Math.min(10 * dia, 150) ? "A" : "B";
}

/*
 * Look up a metric hex bolt. No nearest-size fallback — the same rule as `socketcap.lookup()`:
 * these are the numbers a buyer sizes a wrench and a clearance hole to.
 */
export function lookupMetric(size: string, grade: HexGrade): HexMetricDims | null {
  const key = normaliseMetricSize(size);
  if (!key) return null;
  const r = (grade === "A" ? METRIC_A : METRIC_B)[key];
  if (!r) return null;
  return {
    size: key, pitch: r[0], grade, bRef: r[1], daMax: r[2],
    dsMax: r[3], dsMin: r[4], dwMin: r[5], eMin: r[6],
    kNominal: r[7], kMax: r[8], kMin: r[9], kwMin: r[10],
    rMin: r[11], sMax: r[12], sMin: r[13],
    dinIsoDivergent: (DIN_ISO_DIVERGENT as readonly string[]).includes(key),
  };
}

/* ── INCH, ASME B18.2.1 ────────────────────────────────────────────────────────────────────── */

export interface HexInchDims {
  size: string;
  product: HexProduct;
  /** Basic (nominal) diameter, inches. */
  nominal: number;
  /** Body diameter E. ⚠ On a HEX BOLT the max runs OVER nominal; on a cap screw it equals it. */
  eMax: number;
  eMin: number;
  /** Width across flats F — the wrench size. */
  fMax: number;
  fMin: number;
  /** Width across corners G. */
  gMax: number;
  gMin: number;
  /** Head height H. */
  hMax: number;
  hMin: number;
  /**
   * BASIC (nominal) head height H — the value McMaster PRINTS on the page, and the key that
   * resolves Trap 1. Both products carry it (bolts double-sourced, cap screws triple-sourced).
   * ⚠ Still nullable: a caller must treat null as "cannot decide", never as "no match".
   * Use `resolveInchProductByHeadHeight()` rather than comparing this by hand.
   */
  hBasic: number | null;
  /** Minimum wrenching height J. Cap screws only — ASME does not tabulate it for hex bolts. */
  jMin: number | null;
  /** Nominal thread length for bolts 6 in. and shorter / over 6 in. */
  ltShort: number;
  ltLong: number;
  /** False where only one source carries the row — the panel must withhold rather than show it. */
  doubleSourced: boolean;
}

/*
 * 🔶→✅ NARROWED 2026-08-05 (§0a-18). These three cap-screw rows used to be single-sourced
 * OUTRIGHT — globalfastener's sheet stops at 1 1/8, leaving only Boltport — so the panel
 * suppressed the whole head-dimension block for them.
 * The Brighton-Best/BBI 2020 tech guide (source 3, see header) covers 1/4 through 2 1/2 and
 * confirms E, F, G, H and LT on all three rows cell for cell. ⇒ Those four dimensions are now
 * DOUBLE-SOURCED and ship.
 * ⛔ **`jMin` is the exception and is why this constant still exists.** BBI publishes NO J column
 * at any size, so for these three rows the minimum wrenching height rests on Boltport alone.
 * It is withheld (null) rather than shown, and the panel drops the J sentence when it is null.
 * 📌 The general shape: when a new source arrives, re-ask WHICH CELLS it covers. Flipping the row
 * wholesale would have shipped an unverified J; suppressing the row wholesale withholds four
 * verified numbers. Neither is right — the withhold belongs at the cell, not the row.
 */
export const INCH_CAP_JMIN_SINGLE_SOURCED = ["1 1/4", "1 3/8", "1 1/2"] as const;

/* [eMax, eMin, fMax, fMin, gMax, gMin, hMax, hMin, jMin, ltShort, ltLong] — inches. */
type IRow = readonly [
  number, number, number, number, number, number, number, number, number, number, number,
];

/* ASME B18.2.1 Table 6 — HEX CAP SCREWS (the finished product). */
const INCH_CAP: Record<string, IRow> = {
  "1/4": [0.25, 0.245, 0.438, 0.428, 0.505, 0.488, 0.163, 0.15, 0.106, 0.75, 1.0],
  "5/16": [0.3125, 0.3065, 0.5, 0.489, 0.577, 0.557, 0.211, 0.195, 0.14, 0.875, 1.125],
  "3/8": [0.375, 0.369, 0.562, 0.551, 0.65, 0.628, 0.243, 0.226, 0.16, 1.0, 1.25],
  "7/16": [0.4375, 0.4305, 0.625, 0.612, 0.722, 0.698, 0.291, 0.272, 0.195, 1.125, 1.375],
  "1/2": [0.5, 0.493, 0.75, 0.736, 0.866, 0.84, 0.323, 0.302, 0.215, 1.25, 1.5],
  "9/16": [0.5625, 0.5545, 0.812, 0.798, 0.938, 0.91, 0.371, 0.348, 0.25, 1.375, 1.625],
  "5/8": [0.625, 0.617, 0.938, 0.922, 1.083, 1.051, 0.403, 0.378, 0.269, 1.5, 1.75],
  "3/4": [0.75, 0.741, 1.125, 1.1, 1.299, 1.254, 0.483, 0.455, 0.324, 1.75, 2.0],
  "7/8": [0.875, 0.866, 1.312, 1.285, 1.516, 1.465, 0.563, 0.531, 0.378, 2.0, 2.25],
  "1": [1.0, 0.99, 1.5, 1.469, 1.732, 1.675, 0.627, 0.591, 0.416, 2.25, 2.5],
  "1 1/8": [1.125, 1.114, 1.688, 1.631, 1.949, 1.859, 0.718, 0.658, 0.461, 2.5, 2.75],
  "1 1/4": [1.25, 1.239, 1.875, 1.812, 2.165, 2.066, 0.813, 0.749, 0.53, 2.75, 3.0],
  "1 3/8": [1.375, 1.363, 2.062, 1.994, 2.382, 2.273, 0.878, 0.81, 0.569, 3.0, 3.25],
  "1 1/2": [1.5, 1.488, 2.25, 2.175, 2.598, 2.48, 0.974, 0.902, 0.64, 3.25, 3.5],
};

/* ASME B18.2.1 Table 2 — HEX BOLTS (the unfinished product).
 * ⚠ NOTE THE MISSING 9/16: ASME tabulates no 9/16 hex bolt. It is absent, not forgotten — the
 * lookup returning null there is the correct answer, and a test pins it so nobody "fixes" it by
 * copying the cap-screw row in. `jMin` is null throughout for the same reason: ASME publishes no
 * wrenching height for hex bolts. */
const INCH_BOLT: Record<string, IRow> = {
  "1/4": [0.26, 0.237, 0.438, 0.425, 0.505, 0.484, 0.188, 0.15, 0, 0.75, 1.0],
  "5/16": [0.324, 0.298, 0.5, 0.484, 0.577, 0.552, 0.235, 0.195, 0, 0.875, 1.125],
  "3/8": [0.388, 0.36, 0.562, 0.544, 0.65, 0.62, 0.268, 0.226, 0, 1.0, 1.25],
  "7/16": [0.452, 0.421, 0.625, 0.603, 0.722, 0.687, 0.316, 0.272, 0, 1.125, 1.375],
  "1/2": [0.515, 0.482, 0.75, 0.725, 0.866, 0.826, 0.364, 0.302, 0, 1.25, 1.5],
  "5/8": [0.642, 0.605, 0.938, 0.906, 1.083, 1.033, 0.444, 0.378, 0, 1.5, 1.75],
  "3/4": [0.768, 0.729, 1.125, 1.088, 1.299, 1.24, 0.524, 0.455, 0, 1.75, 2.0],
  "7/8": [0.895, 0.852, 1.312, 1.269, 1.516, 1.447, 0.604, 0.531, 0, 2.0, 2.25],
  "1": [1.022, 0.976, 1.5, 1.45, 1.732, 1.653, 0.7, 0.591, 0, 2.25, 2.5],
  "1 1/8": [1.149, 1.098, 1.688, 1.631, 1.949, 1.859, 0.78, 0.658, 0, 2.5, 2.75],
  "1 1/4": [1.277, 1.223, 1.875, 1.812, 2.165, 2.066, 0.876, 0.749, 0, 2.75, 3.0],
  "1 3/8": [1.404, 1.345, 2.062, 1.994, 2.382, 2.273, 0.94, 0.81, 0, 3.0, 3.25],
  "1 1/2": [1.531, 1.47, 2.25, 2.175, 2.598, 2.48, 1.036, 0.902, 0, 3.25, 3.5],
};

/*
 * BASIC (nominal) head height H, inches — **HEX BOLTS ONLY.**
 *
 * WHY THIS TABLE EXISTS: it is the only thing on a McMaster hex page that can tell a hex BOLT from
 * a hex CAP SCREW. Live page `92240A539` (2026-08-05) is titled "Hex Head Screw" — neither ASME
 * product name — and carries no field naming the product, so the title rules in `detect.ts` both
 * miss. What the page DOES print is `Head > Height: 5/32"`, and the two products' basic head
 * heights differ at every tabulated size. ⇒ The printed nominal is the discriminator.
 * ⚠ Band membership is NOT: at 1/4" the printed 5/32 (0.15625) falls inside the cap screw's
 * 0.150–0.163 AND the bolt's 0.150–0.188. Only the BASIC value separates them.
 *
 * ── PROVENANCE — double-sourced, 13/13 agreement, and the two are genuinely independent ────────
 *   1. torqbolt.com/asme-b18-2-1-hex-bolts-dimensions-standards-specifications — Basic/Max/Min,
 *      published in MILLIMETRES (1/4" → 4.366 mm).
 *   2. a193gradeb7.com/hex-bolts-b18.2.1/ — published as INCH FRACTIONS (1/4" → 11/64).
 * Different units and different table structure, so this is not §0a-17's "two sources that agree
 * may not be two sources" trap — there is no shared layout fingerprint. Every size converts to
 * within 2e-5 in. Both independently show NO 9/16 row, matching `INCH_BOLT`'s deliberate omission.
 *
 * ⚠ atlrod.com's "hex head cap screw" chart was REJECTED: it pairs HEAVY-hex widths across flats
 * (0.875 at 1/2") with hex-BOLT head heights (0.364). Confident title, mixed table — the exact
 * shape this project withholds against.
 *
 * Written as exact fractions: every value is a binary-exact multiple of 1/64, so the expression
 * is both lossless and directly checkable against source 2's published fraction.
 */
const INCH_BOLT_H_BASIC: Record<string, number> = {
  "1/4": 11 / 64,     // 4.366 mm
  "5/16": 7 / 32,     // 5.556 mm
  "3/8": 1 / 4,       // 6.350 mm
  "7/16": 19 / 64,    // 7.541 mm
  "1/2": 11 / 32,     // 8.731 mm
  "5/8": 27 / 64,     // 10.716 mm
  "3/4": 1 / 2,       // 12.700 mm
  "7/8": 37 / 64,     // 14.684 mm
  "1": 43 / 64,       // 17.066 mm
  "1 1/8": 3 / 4,     // 19.050 mm
  "1 1/4": 27 / 32,   // 21.431 mm
  "1 3/8": 29 / 32,   // 23.019 mm
  "1 1/2": 1,         // 25.400 mm
};

/*
 * BASIC (nominal) head height H, inches — **HEX CAP SCREWS.**
 *
 * ⭐ SOURCED 2026-08-05, and it is what makes Trap 1 RESOLVABLE from a McMaster page.
 * ── PROVENANCE — triple-sourced, 14/14, zero disagreements ─────────────────────────────────────
 *   1. torqbolt.com/asme-b18-2-1-hex-cap-screws-... (fractions AND a parallel mm table)
 *   2. asmc.net/hex-cap-screw-dimensions/ — column literally headed `Head Height Basic`
 *   3. nickel-systems.com .../Hex-Head-Cap-Screw-Dimensioning-Table-v2.pdf (cites B18.2.1-2012)
 * Independence of 1 vs 2 (the §0a-17 check): different COLUMN sets — torqbolt reproduces Table 6
 * in full including J, transition thread length Y and runout FIM, none of which ASMC carries;
 * different ROW sets, neither a subset of the other — torqbolt has 1 5/8 and 1 7/8, ASMC omits
 * both yet runs to 3; different header phrasing (the standard's own `Nominal Size or Basic Product
 * Diameter` vs ASMC's flat self-invented `Head Height Basic`); different fraction convention
 * (`1 1/8` vs `1-1/8`); torqbolt publishes mm, ASMC does not. No shared typo or boilerplate.
 *
 * 🚩 ONE DISSENTING FIGURE, and it is self-refuting rather than a conflict: AFT Fasteners gives
 * 1 1/2 → `1-5/16` (1.3125"), which sits 0.34" OUTSIDE AFT's OWN published max/min of .974/.902.
 * A `15/16` → `1-5/16` transcription slip, identical in AFT's PDF and HTML. Its sheet is sloppy
 * elsewhere too (width across corners max 2.162 for 1 1/4 where four sources read 2.165).
 * ⇒ Recorded, not treated as a live disagreement. **Do not "reconcile" it.**
 */
const INCH_CAP_H_BASIC: Record<string, number> = {
  "1/4": 5 / 32,      // 3.969 mm
  "5/16": 13 / 64,    // 5.159 mm
  "3/8": 15 / 64,     // 5.953 mm
  "7/16": 9 / 32,     // 7.144 mm
  "1/2": 5 / 16,      // 7.938 mm
  "9/16": 23 / 64,    // 9.128 mm
  "5/8": 25 / 64,     // 9.922 mm
  "3/4": 15 / 32,     // 11.906 mm
  "7/8": 35 / 64,     // 13.891 mm
  "1": 39 / 64,       // 15.478 mm
  "1 1/8": 11 / 16,   // 17.463 mm
  "1 1/4": 25 / 32,   // 19.844 mm
  "1 3/8": 27 / 32,   // 21.431 mm
  "1 1/2": 15 / 16,   // 23.813 mm
};

const INCH_H_BASIC: Record<HexProduct, Record<string, number>> = {
  "hex-bolt": INCH_BOLT_H_BASIC,
  "hex-cap-screw": INCH_CAP_H_BASIC,
};

export const INCH_BOLT_H_BASIC_SOURCE =
  "ASME B18.2.1 basic head height, hex bolts (torqbolt [mm] + a193gradeb7 [fractions], 13/13)";
export const INCH_CAP_H_BASIC_SOURCE =
  "ASME B18.2.1 basic head height, hex cap screws (torqbolt + asmc.net + Nickel Systems, 14/14)";

/*
 * ⭐⭐ TRAP 1, RESOLVED FROM THE PAGE — pick the product from the head height McMaster PRINTS.
 *
 * Live `92240A539` is titled "Hex Head Screw", names neither ASME product, and carries no field
 * saying which it is. But it prints `Head > Height: 5/32"`, and the two products' BASIC head
 * heights differ at **every one of the 14 tabulated sizes** (a test sweeps this). So the printed
 * nominal decides it.
 *
 * ⚠ WHY BAND MEMBERSHIP IS NOT ENOUGH, and why this needed a whole sourcing pass: at 1/4" the
 * printed 5/32 (0.15625) lies inside the cap screw's 0.150–0.163 AND the bolt's 0.150–0.188.
 * Only the BASIC values separate them.
 *
 * ⚠ Cross-SIZE collisions exist and are harmless because the size is known independently:
 * a 1 1/4 BOLT and a 1 3/8 CAP SCREW share a 27/32 basic. Never match on head height alone.
 *
 * Returns null unless EXACTLY ONE product matches — no nearest-fit, no default. A page whose
 * printed height matches neither table is UNDETERMINED, not "the other one".
 */
export function resolveInchProductByHeadHeight(
  nominalInch: number, printedHeadHeightInch: number,
): HexProduct | null {
  if (!isFinite(nominalInch) || !isFinite(printedHeadHeightInch)) return null;
  const hits: HexProduct[] = [];
  for (const product of ["hex-bolt", "hex-cap-screw"] as const) {
    const dims = lookupInchByNominal(nominalInch, product);
    if (!dims) continue;
    const key = normaliseInchSize(dims.size, product);
    const basic = key ? INCH_H_BASIC[product][key] : undefined;
    // Half a thou, matching `lookupInchByNominal`'s discipline. 1/64" is ~15.6 thou, so the
    // nearest pair of basics is never within reach of this tolerance.
    if (basic != null && Math.abs(basic - printedHeadHeightInch) < 0.0005) hits.push(product);
  }
  return hits.length === 1 ? hits[0]! : null;
}

/* ⭐ Keyed BY PRODUCT so a caller cannot reach for "the inch table" and get the wrong one — the
 * whole of Trap 1 in one data-structure decision. */
const INCH_TABLES: Record<HexProduct, Record<string, IRow>> = {
  "hex-cap-screw": INCH_CAP,
  "hex-bolt": INCH_BOLT,
};

export const INCH_STANDARD = "ASME B18.2.1";
export const INCH_SOURCE = "ASME B18.2.1 (Boltport + globalfastener, agreeing cell for cell)";
export const INCH_SIZES_CAP = Object.keys(INCH_CAP);
export const INCH_SIZES_BOLT = Object.keys(INCH_BOLT);

/** Basic diameter in inches for a tabulated key ("1/2", "1 1/8"). */
export function inchNominal(size: string): number | null {
  const f = size.trim().match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  if (f) return (f[1] ? parseInt(f[1], 10) : 0) + parseInt(f[2]!, 10) / parseInt(f[3]!, 10);
  if (/^\d+$/.test(size.trim())) return parseInt(size.trim(), 10);
  return null;
}

/** Normalise `1/2"-13`, `1/2-13`, `1-1/2"` to a tabulated key. */
export function normaliseInchSize(raw: string, product: HexProduct): string | null {
  if (!raw) return null;
  let s = raw.trim().replace(/["”]/g, "").replace(/\s*-\s*\d+\s*$/, ""); // drop a trailing TPI
  s = s.replace(/-/g, " ").replace(/\s+/g, " ").trim();
  return INCH_TABLES[product][s] ? s : null;
}

/*
 * Look a row up by NOMINAL DIAMETER rather than by size name.
 *
 * ⚠ Exists for the same live reason as `socketcap.lookupInchByNominal` (MEMORY §0a-8/§0a-10):
 * McMaster's size strings are ambiguous once the TPI is stripped, and its "Screw Size Decimal
 * Equivalent" field is not. Requires an EXACT match within half a thou; no nearest-size fallback.
 *
 * ⚠ The hex family cannot inherit the numbered-size collision the socket family has (there are no
 * #-sizes here — ASME B18.2.1 starts at 1/4"), but the decimal path is still preferred because a
 * fractional string can be written many ways and the decimal cannot.
 */
export function lookupInchByNominal(nominalInch: number, product: HexProduct): HexInchDims | null {
  if (!isFinite(nominalInch) || nominalInch <= 0) return null;
  for (const key of Object.keys(INCH_TABLES[product])) {
    const n = inchNominal(key);
    if (n != null && Math.abs(n - nominalInch) < 0.0005) return lookupInch(key, product);
  }
  return null;
}

/*
 * Look up an inch hex bolt or hex cap screw.
 * ⚠ `product` is REQUIRED and has no default. Defaulting it would quietly resolve Trap 1 in
 * whichever direction the default pointed, on a dimension the buyer takes a spanner to.
 */
export function lookupInch(size: string, product: HexProduct): HexInchDims | null {
  const key = normaliseInchSize(size, product);
  if (!key) return null;
  const r = INCH_TABLES[product][key]!;
  const nominal = inchNominal(key);
  if (nominal == null) return null;
  return {
    size: key, product, nominal,
    eMax: r[0], eMin: r[1], fMax: r[2], fMin: r[3], gMax: r[4], gMin: r[5],
    hMax: r[6], hMin: r[7],
    // Cap screws intentionally get null — the column is single-sourced and withheld, not missing
    // by oversight. See INCH_BOLT_H_BASIC.
    hBasic: INCH_H_BASIC[product][key] ?? null,
    // J: cap screws only, AND withheld on the three rows only Boltport carries it for (§0a-18).
    jMin: product === "hex-cap-screw"
      && !(INCH_CAP_JMIN_SINGLE_SOURCED as readonly string[]).includes(key) ? r[8] : null,
    ltShort: r[9], ltLong: r[10],
    /* Every row of both inch tables is now at least double-sourced for E/F/G/H/LT — Brighton-Best
     * closed the last three cap-screw rows (§0a-18). The field is kept rather than deleted: it is
     * the guard that stops a future single-sourced row from rendering, and re-adding one is
     * exactly the change that would otherwise ship unverified numbers silently. */
    doubleSourced: true,
  };
}

export const hexbolt = {
  lookupMetric, normaliseMetricSize, pickGrade, METRIC_SIZES_A, METRIC_SIZES_B,
  METRIC_STANDARD, METRIC_SOURCE, DIN_ISO_DIVERGENT, DIN_S_AT_DIVERGENT,
  lookupInch, lookupInchByNominal, normaliseInchSize, inchNominal,
  INCH_SIZES_CAP, INCH_SIZES_BOLT, INCH_STANDARD, INCH_SOURCE,
  INCH_BOLT_H_BASIC_SOURCE, INCH_CAP_H_BASIC_SOURCE, resolveInchProductByHeadHeight,
};
export default hexbolt;
