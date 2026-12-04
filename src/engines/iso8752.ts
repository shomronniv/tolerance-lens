/*
 * ISO 8752 / DIN 1481 slotted spring pin (roll pin) free-state OD (d2), TS port.
 * d2 = OD before mounting (free state), oversized so the pin grips. Hole = nominal d1 at H12.
 * Values are published dimensional facts (mm). Nominal d1 1-50 mm.
 *
 * ── PROVENANCE ───────────────────────────────────────────────────────────────────────────────
 * Source: westfieldfasteners.co.uk/Standards/*.pdf (ISO 8752 / DIN 1481 standard sheet).
 * Values only — the standard's table layout is not reproduced (MEMORY.md §8).
 *
 * ⚠ SINGLE-SOURCED, and it predates Guiding Principle 1 ("double-source or don't ship").
 * Flagged by the D5 copyright/provenance skim, 2026-08-03 — see COPYRIGHT_SKIM_D5.md finding F2.
 * It is NOT re-derivable from a formula the way ISO 286's IT grades are, so the only route to a
 * second source is another published sheet. Corroborating evidence, short of a second source:
 * the H12 hole rule is independently confirmed (Bossard BN 878, see iso13337.ts), the Ø3 row
 * 3.5/3.3 is confirmed by BOTH ISO 13337 sources (light d == heavy d2, MEMORY.md §3d), and
 * 91612A221 live-verified the hole output against McMaster's own printed "For Hole Diameter".
 * ⇒ Second-sourcing this table is on the sourcing backlog. Do not add sizes without one.
 */
export interface SpringLookup {
  nominal: number; d2max: number; d2min: number; exact: boolean;
}

const TABLE: Record<string, readonly [number, number]> = {
  "1": [1.3, 1.2], "1.5": [1.8, 1.7], "2": [2.4, 2.3], "2.5": [2.9, 2.8],
  "3": [3.5, 3.3], "3.5": [4.0, 3.8], "4": [4.6, 4.4], "4.5": [5.1, 4.9],
  "5": [5.6, 5.4], "6": [6.7, 6.4], "8": [8.8, 8.5], "10": [10.8, 10.5],
  "12": [12.8, 12.5], "13": [13.8, 13.5], "14": [14.8, 14.5], "16": [16.8, 16.5],
  "18": [18.9, 18.5], "20": [20.9, 20.5], "21": [21.9, 21.5], "25": [25.9, 25.5],
  "28": [28.9, 28.5], "30": [30.9, 30.5], "32": [32.9, 32.5], "35": [35.9, 35.5],
  "38": [38.9, 38.5], "40": [40.9, 40.5], "45": [45.9, 45.5], "50": [50.9, 50.5],
};

export function lookup(nominal: number): SpringLookup | null {
  const keys = Object.keys(TABLE).map(Number).sort((a, b) => a - b);
  const exact = TABLE[String(nominal)];
  if (exact) return { nominal, d2max: exact[0], d2min: exact[1], exact: true };
  let best: number | null = null, bd = Infinity;
  for (const k of keys) { const d = Math.abs(k - nominal); if (d < bd) { bd = d; best = k; } }
  if (best == null) return null;
  const v = TABLE[String(best)]!;
  return { nominal: best, d2max: v[0], d2min: v[1], exact: false };
}

export const iso8752 = { lookup, TABLE, standard: "ISO 8752 / DIN 1481" };
export default iso8752;

export { TABLE };
