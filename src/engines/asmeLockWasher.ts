/*
 * SPLIT LOCK WASHERS, INCH — ASME B18.21.1 Table 1, REGULAR helical spring-lock washers (not
 * high-collar, not extra-duty): inside Ø A max/min, outside Ø B max, mean section thickness
 * T = (tᵢ + tₒ)/2 min, section width W min.
 *
 * McMaster prints `ID`, `OD` and `Thickness` as bare numbers, and they are not nominals: on `92146A007`
 * (No. 6) 0.148 / 0.250 / 0.031 are Table 1's A MAX, B MAX and T MIN. The table adds A min and W min,
 * and says which side of a limit the other two are.
 *
 * ── PROVENANCE (SOURCING_WASHERS.md) ─────────────────────────────────────────────────────────
 * Three sources, 129 cells compared, ZERO disagreements:
 *   1. amesweb.info/Fasteners/Washers/Spring-Washer-Dimensions-Chart.aspx  (B18.21.1-2009, 37 sizes)
 *   2. AFT Fasteners "Split Lock Washers Dimensions & Specs" PDF            (B18.21.1-1999, 24 sizes)
 *   3. Conquest/BBI "Regular Helical Spring Lock Washers – Inch Series" PDF  (25 sizes)
 * Only sizes at least two of them list are encoded. Left out: the 11 sizes AMES alone lists (11/16,
 * 13/16, 15/16, 1-1/16, 1-3/16, 1-5/16, 1-7/16, 1-5/8, 1-7/8, 2-1/4, 2-3/4), T max (Conquest only),
 * bearing width (AMES only). B has no minimum in any source.
 */

export interface LockWasherDims {
  size: string;
  aMin: number;
  aMax: number;
  bMax: number;
  tMin: number;
  wMin: number;
}

export const ASME_B18_21_1_STANDARD = "ASME B18.21.1";
export const ASME_B18_21_1_SOURCE =
  "ASME B18.21.1 Table 1 (regular) — AMES, AFT Fasteners and Conquest, cell for cell";

/* size: [A max, A min, B max, T min, W min] (in) */
const ROWS: Record<string, [number, number, number, number, number]> = {
  "No. 2": [0.094, 0.088, 0.172, 0.020, 0.035],
  "No. 3": [0.107, 0.101, 0.195, 0.025, 0.040],
  "No. 4": [0.120, 0.114, 0.209, 0.025, 0.040],
  "No. 5": [0.133, 0.127, 0.236, 0.031, 0.047],
  "No. 6": [0.148, 0.141, 0.250, 0.031, 0.047],
  "No. 8": [0.174, 0.167, 0.293, 0.040, 0.055],
  "No. 10": [0.200, 0.193, 0.334, 0.047, 0.062],
  "No. 12": [0.227, 0.220, 0.377, 0.056, 0.070],
  "1/4": [0.260, 0.252, 0.487, 0.062, 0.109],
  "5/16": [0.322, 0.314, 0.583, 0.078, 0.125],
  "3/8": [0.385, 0.377, 0.680, 0.094, 0.141],
  "7/16": [0.450, 0.440, 0.776, 0.109, 0.156],
  "1/2": [0.512, 0.502, 0.869, 0.125, 0.171],
  "9/16": [0.574, 0.564, 0.965, 0.141, 0.188],
  "5/8": [0.641, 0.628, 1.073, 0.156, 0.203],
  "3/4": [0.766, 0.753, 1.265, 0.188, 0.234],
  "7/8": [0.894, 0.878, 1.459, 0.219, 0.266],
  "1": [1.024, 1.003, 1.656, 0.250, 0.297],
  "1-1/8": [1.153, 1.129, 1.847, 0.281, 0.328],
  "1-1/4": [1.280, 1.254, 2.036, 0.312, 0.359],
  "1-3/8": [1.408, 1.379, 2.219, 0.344, 0.391],
  "1-1/2": [1.534, 1.504, 2.419, 0.375, 0.422],
  "1-3/4": [1.789, 1.758, 2.679, 0.389, 0.424],
  "2": [2.039, 2.008, 2.936, 0.422, 0.427],
  "2-1/2": [2.543, 2.512, 3.471, 0.440, 0.442],
  "3": [3.043, 3.012, 4.074, 0.458, 0.491],
};

export const LOCK_WASHER_SIZES = Object.keys(ROWS);

/** "No. 6", "#6", "No.6" → "No. 6"; `1/4"`, `1 1/8"`, `1-1/8"` → "1/4", "1-1/8". null if unreadable. */
export function lockWasherSizeKey(raw: string): string | null {
  const t = (raw || "").replace(/["″]/g, "").trim();
  let m = /^(?:No\.?|#)\s*(\d+)$/i.exec(t);
  if (m) return "No. " + m[1];
  m = /^(\d+)[\s-]+(\d+\/\d+)$/.exec(t);
  if (m) return m[1] + "-" + m[2];
  m = /^(\d+\/\d+|\d+)$/.exec(t);
  return m ? m[1]! : null;
}

export function lookupLockWasher(sizeKey: string): LockWasherDims | null {
  const r = ROWS[sizeKey];
  if (!r) return null;
  return { size: sizeKey, aMax: r[0], aMin: r[1], bMax: r[2], tMin: r[3], wMin: r[4] };
}

/** Is this the regular series? McMaster's printed ID / OD / Thickness must equal A max / B max / T min.
 *  High-collar and extra-duty washers share the standard, not the table — this is how they show up. */
export function lockWasherMatchesPage(d: LockWasherDims, id: number, od: number, t: number): boolean {
  const eq = (a: number, b: number) => Math.abs(a - b) < 0.0005;
  return eq(id, d.aMax) && eq(od, d.bMax) && eq(t, d.tMin);
}
