/*
 * HEX NUTS — DIN 934 (metric, style 1, coarse thread): nut height m and width across flats s.
 *
 * McMaster prints a nut's `Width` (= s max, the wrench size) and `Height` (= m max) as bare nominals;
 * both equal the table's MAX. The tolerance band is therefore max → min.
 *
 * ── PROVENANCE ───────────────────────────────────────────────────────────────────────────────
 *   m max, s max (and e min):  THREE sources, cell for cell, zero disagreements —
 *     1. globalfastener.com/standards/detail_264.html  (DIN 934-1987, M1–M36 read)
 *     2. torqbolt.com/din-934-hexagon-nuts-dimensions-standards-specifications  (table parsed from HTML)
 *     3. Bossard BN 629 and BN 117 datasheets (2020; e min, s, m max only), read with
 *        `tools/pdfLayout.mjs` — the independent distributor sheet.
 *   m min, s min:  TWO sources, cell for cell (1 and 2 above) — ⚠ NOT independent in the strong
 *     sense: both reproduce the DIN 934-1987 table, and they share the non-standard column header
 *     `m max=nominal size`. Bossard prints no minima. The guard against a shared misprint is
 *     `tests/din934.test.ts`, which re-derives every s min from the standard's own rule
 *     (s − IT13 up to M16, s − IT15 above — grades A / B).
 *
 * ── WHY M10 / M12 / M14 / M22 ARE SERVED ANYWAY ───────────────────────────────────────────────
 * ISO 4032 uses different wrench sizes at exactly these four sizes (16/18/21/34 mm) — see
 * `DIN_ISO_DIVERGENT` in hexbolt.ts. Bossard's BN 117 notes "wrench size according to ISO on
 * request" there. That is a stock note, not a change to DIN 934: this table is DIN's (s 17/19/22/32,
 * agreed by all three sources), and it is served ONLY when the page cites DIN 934. A page citing
 * ISO 4032 is not looked up here at all.
 *
 * ⛔ M1–M1.4, M1.7, M2.3 and M2.6 are NOT encoded: M2.3 / M2.6 appear in only one minima source;
 * M1–M1.4 and M1.7 have an s min (s − 0.10 / − 0.12) that does not follow the IT13 rule the
 * rest of the table obeys, and the rule is the only independent check on the minima. Withheld rather
 * than shipped on a pair of sources that may share one misprint.
 *
 * Values only; no table layout is reproduced.
 */

export interface Din934Dims {
  size: string;
  mMax: number;
  mMin: number;
  sMax: number;
  sMin: number;
}

export const DIN_934_STANDARD = "DIN 934";
export const DIN_934_SOURCE =
  "DIN 934-1987 (globalfastener + torqbolt agreeing cell for cell; maxima also Bossard)";

/* [mMax, mMin, sMax, sMin] */
const ROWS: Record<string, readonly [number, number, number, number]> = {
  "M1.6": [1.3, 1.05, 3.2, 3.02],
  M2: [1.6, 1.35, 4, 3.82],
  "M2.5": [2, 1.75, 5, 4.82],
  M3: [2.4, 2.15, 5.5, 5.32],
  "M3.5": [2.8, 2.55, 6, 5.82],
  M4: [3.2, 2.9, 7, 6.78],
  M5: [4, 3.7, 8, 7.78],
  M6: [5, 4.7, 10, 9.78],
  M7: [5.5, 5.2, 11, 10.73],
  M8: [6.5, 6.14, 13, 12.73],
  M10: [8, 7.64, 17, 16.73],
  M12: [10, 9.64, 19, 18.67],
  M14: [11, 10.3, 22, 21.67],
  M16: [13, 12.3, 24, 23.67],
  M18: [15, 14.3, 27, 26.16],
  M20: [16, 14.9, 30, 29.16],
  M22: [18, 16.9, 32, 31],
  M24: [19, 17.7, 36, 35],
  M27: [22, 20.7, 41, 40],
  M30: [24, 22.7, 46, 45],
  M33: [26, 24.7, 50, 49],
  M36: [29, 27.4, 55, 53.8],
};

export const DIN_934_SIZES = Object.keys(ROWS);

/** Normalise "M3.5 x 0.6 mm", "m10", "M10-1.5" to the tabulated key. Null if not a metric size. */
export function normaliseDin934Size(raw: string): string | null {
  const m = (raw || "").trim().match(/^M\s*(\d+(?:[.,]\d+)?)/i);
  return m ? "M" + String(parseFloat(m[1]!.replace(",", "."))) : null;
}

export function lookupDin934(size: string): Din934Dims | null {
  const key = normaliseDin934Size(size);
  const r = key ? ROWS[key] : undefined;
  return key && r ? { size: key, mMax: r[0], mMin: r[1], sMax: r[2], sMin: r[3] } : null;
}

export const din934 = { lookupDin934, normaliseDin934Size, DIN_934_SIZES, DIN_934_STANDARD, DIN_934_SOURCE };
export default din934;
