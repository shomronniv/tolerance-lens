/*
 * ISO 13337 / DIN 7346 slotted spring pin (roll pin), LIGHT duty — free-state OD (d).
 * d = OD before mounting, oversized so the pin grips. Hole = nominal at H12
 * (confirmed independently by Bossard BN 878: "Mounting hole: nominal diameter tol. H12").
 *
 * ⭐ VERIFIED FINDING — light-duty free OD is IDENTICAL to ISO 8752 heavy duty.
 * The two duties differ in WALL THICKNESS and shear strength, not in free outer diameter.
 * (Sanity check from the same source: at Ø3 the light pin's inner Ø is 2.7 mm vs the heavy
 * pin's thicker wall, and min double shear is 3.5 kN light — but d max/min are the same
 * 3.5/3.3 in both standards.)
 *
 * Double-sourced, agreeing on all 24 sizes:
 *   1. Vogelsang Fastener Solutions, "Specifications: Slotted Light Duty Tension Pins 13337"
 *   2. GlobalFastener standard sheets for ISO 13337-1997 AND ISO 13337-2009
 *      (both revisions publish identical d max/min, so the 1997→2009 revision did not move them)
 *
 * Range differs from ISO 8752: light duty is 2–50 mm and does NOT include the
 * 1, 1.5, 32 and 38 mm sizes that the heavy-duty standard lists.
 */
export interface LightSpringLookup {
  nominal: number; dmax: number; dmin: number; exact: boolean;
}

/* nominal -> [d max, d min] (mm), free state, before mounting. */
const TABLE: Record<string, readonly [number, number]> = {
  "2": [2.4, 2.3], "2.5": [2.9, 2.8], "3": [3.5, 3.3], "3.5": [4.0, 3.8],
  "4": [4.6, 4.4], "4.5": [5.1, 4.9], "5": [5.6, 5.4], "6": [6.7, 6.4],
  "8": [8.8, 8.5], "10": [10.8, 10.5], "12": [12.8, 12.5], "13": [13.8, 13.5],
  "14": [14.8, 14.5], "16": [16.8, 16.5], "18": [18.9, 18.5], "20": [20.9, 20.5],
  "21": [21.9, 21.5], "25": [25.9, 25.5], "28": [28.9, 28.5], "30": [30.9, 30.5],
  "35": [35.9, 35.5], "40": [40.9, 40.5], "45": [45.9, 45.5], "50": [50.9, 50.5],
};

export function bounds(): { min: number; max: number } {
  const keys = Object.keys(TABLE).map(Number);
  return { min: Math.min(...keys), max: Math.max(...keys) };
}

export function lookup(nominal: number): LightSpringLookup | null {
  const exact = TABLE[String(nominal)];
  if (exact) return { nominal, dmax: exact[0], dmin: exact[1], exact: true };
  const keys = Object.keys(TABLE).map(Number).sort((a, b) => a - b);
  let best: number | null = null, bd = Infinity;
  for (const k of keys) { const d = Math.abs(k - nominal); if (d < bd) { bd = d; best = k; } }
  if (best == null) return null;
  const v = TABLE[String(best)]!;
  return { nominal: best, dmax: v[0], dmin: v[1], exact: false };
}

export const STANDARD = "ISO 13337 / DIN 7346 (light duty)";
export const iso13337 = { lookup, bounds, TABLE, standard: STANDARD };
export default iso13337;

export { TABLE };
