/*
 * ISO 8750 / 8748 / 8751 coiled (spiral) spring pin free-state OD (d1), TS port.
 * Three duties (each its own d1 table): standard 8750 (0.8-20), heavy 8748 (2-20), light 8751 (2-8).
 * Hole = nominal at H12 (shared). Values are published dimensional facts (mm).
 *
 * ── PROVENANCE ───────────────────────────────────────────────────────────────────────────────
 * ISO 8750 (standard duty): westfieldfasteners.co.uk/Standards/*.pdf
 * ISO 8748 (heavy) + ISO 8751 (light): vogelsangfastener.com coiled-duty specification pages.
 * Values only — the standard's table layout is not reproduced (MEMORY.md §8).
 *
 * ⭐ Ø1.5 STANDARD-DUTY max CORRECTED 1.75 -> 1.73 on 2026-08-05 (session 9). The shipped 1.75 was
 * ISO 8751 LIGHT-duty contamination: 1.75/1.62 is character-for-character the light Ø1.5 row.
 * Six independent publishers print 1.73/1.62 (globalfastener 1997 AND 2007, fasteners.eu, Aspen,
 * SPIROL-via-Intafast, fastenersco, + the amironic.co.il SEP catalogue in MyDocs/). The clinching
 * argument is NOT the headcount: at Ø1.5 heavy = 1.71/1.61 and light = 1.75/1.62, so 1.73/1.62 is
 * distinct from BOTH adjacent tables and therefore cannot itself be contamination. `min` was
 * always 1.62 and did not move. Full reasoning: SOURCING_SPRINGPIN.md §2, MEMORY.md §0a-10.
 *
 * ⚠ The amironic sheet is a CORROBORATOR AT Ø1.5 ONLY — it is itself contaminated elsewhere.
 * It prints, under an "ISO 8750" heading, our ISO 8748 HEAVY values at Ø3.5 (3.79/3.64), Ø10
 * (10.65/10.30) and Ø12 (12.75/12.35), plus a heavy `min` at Ø2.5. Those four rows stand
 * unchanged: five sources agree with the shipped standard-duty values there (SOURCING_SPRINGPIN.md
 * §2 checked 34/34 cells). ⇒ Do NOT "reconcile" this table to that sheet. `engines.test.ts` pins
 * standard != heavy at exactly those sizes so the two can never silently re-converge.
 *
 * ⭐ Ø1.5 ADDED to HEAVY and LIGHT on 2026-08-05 (session 9), closing a coverage gap every source
 * tabulated and we omitted (SOURCING_SPRINGPIN.md §3, §4):
 *   heavy (ISO 8748) `1.71/1.61` — FOUR sources: globalfastener 1997 + 2007, fasteners.eu, SPIROL
 *   light (ISO 8751) `1.75/1.62` — THREE sources: globalfastener 1997 + 2007, fastenersco
 * ⚠⚠ THE LIGHT VALUE `1.75/1.62` IS THE EXACT NUMBER THAT CONTAMINATED THE STANDARD TABLE until
 * earlier the same day, when standard-duty Ø1.5 was corrected 1.75 -> 1.73. That is not a
 * coincidence to smooth over — it is *why* the contamination was plausible, and re-introducing the
 * value in the neighbouring table is exactly how it could creep back. `engines.test.ts` therefore
 * asserts all three duties differ at Ø1.5. **Never "reconcile" these three rows to each other.**
 *
 * 📌 Adding Ø1.5 widened the heavy and light lower bounds from 2 mm to 1.5 mm. `bounds()` derives
 * them from the table keys, so the panel's "no <duty> pin below X mm" copy followed automatically —
 * but the bounds assertions in engines.test.ts moved, and that is a deliberate behaviour change.
 *
 * ⚠ THE THREE DUTIES WERE ALL SINGLE-SOURCED when shipped, predating Guiding Principle 1
 * ("double-source or don't ship"). Flagged by the D5 copyright/provenance skim, 2026-08-03 —
 * COPYRIGHT_SKIM_D5.md F2. That is now largely repaired: ISO 8748 is double/triple-sourced (26
 * cells), ISO 8751 double-sourced (16 cells), and ISO 8750 rests on a five-source cross-check of
 * all 34 cells — not on westfieldfasteners alone.
 * Corroboration short of a second source: the shared H12 hole rule is independently confirmed
 * (Bossard BN 878), the three duties are mutually consistent in the right direction across the
 * eight sizes all three tabulate (2–8 mm): heavy d1 max is strictly BELOW standard at every one,
 * and light is at or above standard — a thinner wall coils to a larger free OD. ⚠ Not a strict
 * ordering: at Ø5 light and standard print the same 5.50 max. Don't "fix" that to look monotonic.
 * 91612A221 live-verified the standard-duty Ø3 output against McMaster's own "For Hole Diameter".
 * ⇒ Second-sourcing these tables is on the sourcing backlog. Do not add sizes without one.
 */
export type Duty = "standard" | "heavy" | "light";
export interface CoiledLookup {
  nominal: number; dmax: number; dmin: number; exact: boolean; duty: Duty;
}

const TABLES: Record<Duty, Record<string, readonly [number, number]>> = {
  standard: {
    "0.8": [0.91, 0.85], "1": [1.15, 1.05], "1.2": [1.35, 1.25], "1.5": [1.73, 1.62],
    "2": [2.25, 2.13], "2.5": [2.78, 2.65], "3": [3.30, 3.15], "3.5": [3.84, 3.67],
    "4": [4.40, 4.20], "5": [5.50, 5.25], "6": [6.50, 6.25], "8": [8.63, 8.30],
    "10": [10.80, 10.35], "12": [12.85, 12.40], "14": [14.95, 14.45], "16": [17.00, 16.45],
    "20": [21.10, 20.40],
  },
  heavy: {
    "1.5": [1.71, 1.61],
    "2": [2.21, 2.11], "2.5": [2.73, 2.62], "3": [3.25, 3.12], "3.5": [3.79, 3.64],
    "4": [4.30, 4.15], "5": [5.35, 5.15], "6": [6.40, 6.18], "8": [8.55, 8.25],
    "10": [10.65, 10.30], "12": [12.75, 12.35], "14": [14.85, 14.40], "16": [16.90, 16.40],
    "20": [21.00, 20.40],
  },
  light: {
    "1.5": [1.75, 1.62],
    "2": [2.28, 2.13], "2.5": [2.82, 2.65], "3": [3.35, 3.15], "3.5": [3.87, 3.67],
    "4": [4.45, 4.20], "5": [5.50, 5.20], "6": [6.55, 6.25], "8": [8.65, 8.30],
  },
};

const LABELS: Record<Duty, string> = {
  standard: "ISO 8750 (standard duty)",
  heavy: "ISO 8748 (heavy duty)",
  light: "ISO 8751 (light duty)",
};

function isDuty(d: string): d is Duty { return d === "standard" || d === "heavy" || d === "light"; }

export function bounds(duty: string): { min: number; max: number } {
  const table = isDuty(duty) ? TABLES[duty] : TABLES.standard;
  const keys = Object.keys(table).map(Number);
  return { min: Math.min(...keys), max: Math.max(...keys) };
}

export function lookup(nominal: number, duty: string = "standard"): CoiledLookup | null {
  const d: Duty = isDuty(duty) ? duty : "standard";
  const table = TABLES[d];
  const keys = Object.keys(table).map(Number).sort((a, b) => a - b);
  const exact = table[String(nominal)];
  if (exact) return { nominal, dmax: exact[0], dmin: exact[1], exact: true, duty: d };
  let best: number | null = null, bd = Infinity;
  for (const k of keys) { const dd = Math.abs(k - nominal); if (dd < bd) { bd = dd; best = k; } }
  if (best == null) return null;
  const v = table[String(best)]!;
  return { nominal: best, dmax: v[0], dmin: v[1], exact: false, duty: d };
}

export const iso8750 = {
  lookup, bounds, TABLES, LABELS,
  TABLE: TABLES.standard, // back-compat default
  standard: "ISO 8750 / 8748 / 8751 (coiled)",
};
export default iso8750;

export { LABELS, TABLES };
