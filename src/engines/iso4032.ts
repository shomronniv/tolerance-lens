/*
 * HEX NUTS — ISO 4032 (metric, style 1, coarse thread): width across flats s and nut height m.
 *
 * McMaster prints a nut's `Width` (= s max, the wrench size) and `Height` (= m max) as bare nominals —
 * `96621A110` (M6): 10 mm / 5.2 mm, = this table's maxima. The band is therefore max → min.
 * ISO 4032 differs from DIN 934 in the heights (taller from M5) and in the wrench size at M10 / M12 /
 * M14 / M22 (16 / 18 / 21 / 34 vs 17 / 19 / 22 / 32), so the two tables are never mixed.
 *
 * ── PROVENANCE (session 43, 2026-11-01) ──────────────────────────────────────────────────────
 * Three sources, s max/min and m max/min, M1.6 – M64, parsed from HTML and diffed by script:
 *   1. torqbolt.com/iso-4032-hexagon-nuts-dimensions-standards-specifications
 *   2. engineersedge.com — BS EN ISO 4032:2001 table
 *   3. amesweb.info/Fasteners/Nut/Metric-Hex-Nut-Sizes-Dimensions-Chart.aspx ("ISO 4032")
 * 113 cells agree. THREE cells disagree and are null here (withheld, never guessed):
 *   M5 m min   — torqbolt 4.5, Engineers Edge and AMES 4.4
 *   M52 s min  — torqbolt and AMES 78.1, Engineers Edge 78.14
 *   M60 s min  — torqbolt and AMES 87.8, Engineers Edge 87.7
 * (The majority value fits the standard's grade rule in each case; left withheld per the all-agree rule.)
 * Values only; no table layout is reproduced.
 */

export interface Iso4032Dims {
  size: string;
  sMax: number;
  sMin: number | null;
  mMax: number;
  mMin: number | null;
}

export const ISO_4032_STANDARD = "ISO 4032";
export const ISO_4032_SOURCE = "ISO 4032 — torqbolt, Engineers Edge and AMES, cell for cell";

/* size: [s max, s min, m max, m min] (mm); null = sources disagree */
const ROWS: Record<string, readonly [number, number | null, number, number | null]> = {
  "M1.6": [3.2, 3.02, 1.3, 1.05],
  "M2": [4, 3.82, 1.6, 1.35],
  "M2.5": [5, 4.82, 2, 1.75],
  "M3": [5.5, 5.32, 2.4, 2.15],
  "M3.5": [6, 5.82, 2.8, 2.55],
  "M4": [7, 6.78, 3.2, 2.9],
  "M5": [8, 7.78, 4.7, null],
  "M6": [10, 9.78, 5.2, 4.9],
  "M8": [13, 12.73, 6.8, 6.44],
  "M10": [16, 15.73, 8.4, 8.04],
  "M12": [18, 17.73, 10.8, 10.37],
  "M14": [21, 20.67, 12.8, 12.1],
  "M16": [24, 23.67, 14.8, 14.1],
  "M18": [27, 26.16, 15.8, 15.1],
  "M20": [30, 29.16, 18, 16.9],
  "M22": [34, 33, 19.4, 18.1],
  "M24": [36, 35, 21.5, 20.2],
  "M27": [41, 40, 23.8, 22.5],
  "M30": [46, 45, 25.6, 24.3],
  "M33": [50, 49, 28.7, 27.4],
  "M36": [55, 53.8, 31, 29.4],
  "M39": [60, 58.8, 33.4, 31.8],
  "M42": [65, 63.1, 34, 32.4],
  "M45": [70, 68.1, 36, 34.4],
  "M48": [75, 73.1, 38, 36.4],
  "M52": [80, null, 42, 40.4],
  "M56": [85, 82.8, 45, 43.4],
  "M60": [90, null, 48, 46.4],
  "M64": [95, 92.8, 51, 49.1],
};

export const ISO_4032_SIZES = Object.keys(ROWS);

export function lookupIso4032(threadSize: string): Iso4032Dims | null {
  const m = (threadSize || "").trim().match(/^M\s*(\d+(?:[.,]\d+)?)/i);
  const key = m ? "M" + String(parseFloat(m[1]!.replace(",", "."))) : null;
  const r = key ? ROWS[key] : undefined;
  return key && r ? { size: key, sMax: r[0], sMin: r[1], mMax: r[2], mMin: r[3] } : null;
}
