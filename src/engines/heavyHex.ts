/*
 * HEAVY HEX BOLTS AND SCREWS, INCH — ASME B18.2.1: width across flats F (bolts and screws share it)
 * and head height H for both the heavy hex BOLT and the heavy hex SCREW (different heights).
 *
 * McMaster prints `Hex Head Profile: Heavy`, a head `Width` and `Height` as bare fractions — `94705A723`
 * (1/2"-13): 7/8" / 5/16", read live 2026-11-01 — and cites ASME B18.2.1. ⚠ Not every page tagged
 * Heavy has a heavy head: `94705A711` (3/8"-16) prints the REGULAR 9/16" width. So the printed width
 * must equal this table's F before anything is shown.
 *
 * ── PROVENANCE (session 43, 2026-11-01) ──────────────────────────────────────────────────────
 *   F max/min, 1/2 – 3 in., 15 sizes: torqbolt B18.2.1 heavy hex SCREWS (mm, converted back) and AFT
 *     Fasteners heavy hex BOLTS (B18.2.1-1996) — identical, as B18.2.1 gives both the same head width.
 *   Bolt H max/min: AFT and torqbolt's heavy hex BOLT table — identical on all 15.
 *   Basic heights (to tell bolt from screw): bolt from AFT; screw from torqbolt's heavy hex screw page
 *     (fractions + mm), agreeing with fasten.it Table 7 on 13 of 15 — fasten.it's 2-1/2 and 2-3/4
 *     (1.219 / 1.063) are typos, torqbolt reads 1-17/32 and 1-11/16.
 *   Screw H max/min (session 46, 2026-11-16 — closed the last withheld cell): Boltport "ASME B18.2.1
 *     Heavy Hex Screws" (inch, max/min, with J; no basic column) and torqbolt's heavy hex screw page
 *     (inch + mm, with basic; no J) — identical on all 15. Independent layouts: different column sets,
 *     torqbolt publishes mm. Also equal to the regular hex cap screw H in hexbolt.ts at every shared
 *     size (1/2 – 1-1/2), as B18.2.1 gives a heavy screw the cap screw's head height on a wider head.
 * Values only; no table layout is reproduced.
 */

export const B1821_HEAVY = "ASME B18.2.1 (heavy hex)";
export const HEAVY_SCREW_H_SOURCE = "ASME B18.2.1 heavy hex screws — Boltport and torqbolt, cell for cell";
export const HEAVY_SOURCE = "ASME B18.2.1 heavy hex — torqbolt and AFT Fasteners, cell for cell";

/* d: [F max (= basic), F min, bolt H basic, bolt H max, bolt H min, screw H basic, screw H max, screw H min] (in) */
const ROWS: Record<string, readonly [number, number, number, number, number, number, number, number]> = {
  0.5: [0.875, 0.85, 0.3438, 0.364, 0.302, 0.3125, 0.323, 0.302],
  0.625: [1.062, 1.031, 0.4219, 0.444, 0.378, 0.3906, 0.403, 0.378],
  0.75: [1.25, 1.212, 0.5, 0.524, 0.455, 0.4688, 0.483, 0.455],
  0.875: [1.438, 1.394, 0.5781, 0.604, 0.531, 0.5469, 0.563, 0.531],
  1.0: [1.625, 1.575, 0.6719, 0.7, 0.591, 0.6094, 0.627, 0.591],
  1.125: [1.812, 1.756, 0.75, 0.78, 0.658, 0.6875, 0.718, 0.658],
  1.25: [2.0, 1.938, 0.8438, 0.876, 0.749, 0.7812, 0.813, 0.749],
  1.375: [2.188, 2.119, 0.9062, 0.94, 0.81, 0.8438, 0.878, 0.81],
  1.5: [2.375, 2.3, 1.0, 1.036, 0.902, 0.9375, 0.974, 0.902],
  1.75: [2.75, 2.662, 1.1562, 1.196, 1.054, 1.0938, 1.134, 1.054],
  2.0: [3.125, 3.025, 1.3438, 1.388, 1.175, 1.2188, 1.263, 1.175],
  2.25: [3.5, 3.388, 1.5, 1.548, 1.327, 1.375, 1.423, 1.327],
  2.5: [3.875, 3.75, 1.6562, 1.708, 1.479, 1.5312, 1.583, 1.479],
  2.75: [4.25, 4.112, 1.8125, 1.869, 1.632, 1.6875, 1.744, 1.632],
  3.0: [4.625, 4.475, 2.0, 2.06, 1.815, 1.875, 1.935, 1.815],
};

/* ── G AND E (session 46, 2026-11-27 — Niv: "no missing tolerances" on real heavy heads) ────────────
 *   Width across corners G max/min: AFT (heavy hex BOLTS), Boltport heavy hex bolts AND heavy hex screws,
 *     torqbolt (heavy hex screws) — four tables, identical on all 15 sizes; B18.2.1 gives bolt and screw
 *     the same G, as it does F.
 *   Body diameter E: bolt E max from AFT + Boltport heavy hex bolts (it runs OVER nominal, like the regular
 *     hex bolt); screw E max = basic diameter in torqbolt + Boltport heavy hex screws (never over nominal).
 *     E min is the same for bolt and screw in all four tables.
 *   ⚠ torqbolt's page HEADING says "Hex Screws" but its rows are the heavy series (F 7/8 at 1/2) — a
 *     web-fetch subagent misread it as regular AGAIN this session. It is heavy.
 *   Boltport (and torqbolt) also list 1-5/8 and 1-7/8; AFT does not, so those stay out, as for F and H.
 * d: [G max, G min, bolt E max, E min] (in) */
const GE: Record<string, readonly [number, number, number, number]> = {
  0.5: [1.01, 0.969, 0.515, 0.482],
  0.625: [1.227, 1.175, 0.642, 0.605],
  0.75: [1.443, 1.383, 0.768, 0.729],
  0.875: [1.66, 1.589, 0.895, 0.852],
  1.0: [1.876, 1.796, 1.022, 0.976],
  1.125: [2.093, 2.002, 1.149, 1.098],
  1.25: [2.309, 2.209, 1.277, 1.223],
  1.375: [2.526, 2.416, 1.404, 1.345],
  1.5: [2.742, 2.622, 1.531, 1.47],
  1.75: [3.175, 3.035, 1.785, 1.716],
  2.0: [3.608, 3.449, 2.039, 1.964],
  2.25: [4.041, 3.862, 2.305, 2.214],
  2.5: [4.474, 4.275, 2.559, 2.461],
  2.75: [4.907, 4.688, 2.827, 2.711],
  3.0: [5.34, 5.102, 3.081, 2.961],
};
export const HEAVY_GE_SOURCE = "ASME B18.2.1 heavy hex — AFT, Boltport and torqbolt, cell for cell";

export interface HeavyHexDims {
  d: number; fMax: number; fMin: number; boltH: number; boltHMax: number; boltHMin: number;
  screwH: number; screwHMax: number; screwHMin: number;
  gMax: number; gMin: number; boltEMax: number; screwEMax: number; eMin: number;
}

export function lookupHeavyHex(d: number): HeavyHexDims | null {
  const k = Object.keys(ROWS).find((x) => Math.abs(parseFloat(x) - d) < 1e-4);
  if (!k) return null;
  const r = ROWS[k]!;
  const g = GE[k]!;
  return {
    d: parseFloat(k), fMax: r[0], fMin: r[1], boltH: r[2], boltHMax: r[3], boltHMin: r[4],
    screwH: r[5], screwHMax: r[6], screwHMin: r[7],
    gMax: g[0], gMin: g[1], boltEMax: g[2], screwEMax: parseFloat(k), eMin: g[3],
  };
}
