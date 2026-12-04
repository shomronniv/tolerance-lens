/*
 * FLAT, BUTTON AND PAN HEAD SCREWS — head diameter and head height (v0.9.60).
 *
 * McMaster prints every one of these heads as a bare nominal (`Head Diameter`, `Head Height`), and
 * on every page checked that nominal is the standard's MAXIMUM — so the band is max → min, the same
 * convention as the socket head cap and DIN 934 tables. Eight tables, five standards:
 *
 *   ISO 7380-1   metric hexagon socket BUTTON head           dk max/min · k max/min
 *   DIN 7991     metric hexagon socket COUNTERSUNK (90°)     dk max/min · k max (DIN gives no k min)
 *   ISO 10642    metric hexagon socket COUNTERSUNK (90°)     dk theoretical max / actual min · k max
 *   ASME B18.3   inch socket BUTTON head                     A max/min · H max/min
 *   ASME B18.3   inch socket FLAT head (82°)                 A theoretical sharp max / absolute min · H ref
 *   ASME B18.6.3 inch PAN head machine screw                 A max/min · H max/min, SLOTTED and RECESSED
 *   ASME B18.6.3 inch FLAT head machine screw (82°)          A max/min · H ref
 *
 * ── PROVENANCE — every served row double-sourced; 446 comparisons, 0 unexplained disagreements ──
 * Parsed mechanically and diffed cell for cell (2026-10-19, session 38 — see SOURCING_HEADS.md):
 *   ISO 7380-1   fasteners.eu/standards/iso/7380 · fasten.it DIN EN ISO 7380-1 (11/2011) ·
 *                CDE Fasteners metric button sheet (ASME B18.3.4M — the ASME twin, same values)
 *   DIN 7991     fasteners.eu/standards/din/7991 · fasten.it DIN 7991 (01/1986)
 *   ISO 10642    fasten.it DIN EN ISO 10642 (2004 and 2013 tables — ONE site) · engineersedge.com
 *                BS EN ISO 10642
 *   B18.3 button amesweb.info calculator (ASME B18.3-2003) · CDE Fasteners sheet (ASME B18.3-2012) ·
 *                Unbrako Socket Products Engineering Guide (ANSI/ASME B18.3), added 0.9.60 for #0–#5
 *   B18.3 flat   amesweb.info calculator · CDE Fasteners sheet (ASME B18.3-2012) · Unbrako guide
 *                (⚠ 1/2 A max: Unbrako .937 vs .938 elsewhere — the same 15/16 = .9375, rounded; 7/8 and
 *                1 A min genuinely disagree, so those rows are withheld)
 *   B18.6.3 pan  amesweb.info slotted + Phillips calculators (one site) · CDE Fasteners pan/combo
 *                sheet (B18.6.3-2010, BOTH heights) · torqbolt.com slotted pan (slotted only)
 *   B18.6.3 flat amesweb.info slotted + Phillips · CDE Fasteners flat sheet (B18.6.3-2013) ·
 *                torqbolt.com slotted flat
 * `doubleSourced` is per row and counts SITES, not pages: amesweb's slotted and Phillips calculators
 * are one site, and so are fasten.it's 2004 and 2013 tables. The tables below were GENERATED from
 * the compared data, not typed — a transcription error would have to be in two sources at once.
 *
 * ⛔⛔ SOURCE TRAPS FOUND WHILE SOURCING — each would have shipped a confident wrong number:
 *   1. fasteners.eu's page titled "ISO 10642" carries the DIN 7991 table (M3 dk 6 / k 1.7; ISO 10642
 *      is 6.72 / 1.86). The two standards' heads genuinely differ — see the panel's countersunk pick.
 *   2. torqbolt.com's "ASME B18.3 button head" page carries SHOULDER-SCREW columns, and its
 *      "ISO 10642" page carries socket-head-cap values (M5 8.72 = ISO 4762 knurled dk). Only its
 *      B18.6.3 slotted pan and slotted flat tables are used.
 *   3. CDE's metric flat sheet is ASME B18.3.5M, not ISO 10642: same dk max, different absolute
 *      min (M3 5.35 vs ISO's 5.54). Not counted as an ISO 10642 source.
 *   4. 🐞 The first parse keyed amesweb's bare "1" (ONE INCH) as "#1" — the §0a-8 collision again,
 *      caught because #1 came out with 1-inch head dimensions. Numbered sizes are "#n" here, and
 *      tests/screwHeads.test.ts asserts every table grows with size, which is what exposed it.
 *
 * ⚠ REVISION DRIFT — ISO 10642. The table below is the 2004/2013 revision. ISO 10642:2020 moved
 *   the M20 dk min (36.05 → 35.04) and several t (socket depth) values, and a 2026 edition exists.
 *   McMaster never says which revision it meets, so the M20 dk min carries a `revisionNote`.
 * ⚠ B18.6.3 PAN HEADS HAVE TWO HEIGHTS. A recessed (Phillips) pan head is taller than a slotted one
 *   (#6: 0.097 vs 0.082). The drive style picks the table; the printed height must then agree.
 *
 * ⛔ Not encoded, deliberately: DIN 7991 M22/M24 (60° heads — see the table), ISO 7380-2 flanged
 *   buttons, B18.6.3 100° flat heads, DIN 7985 / DIN 85 pan heads (see the metric pan block).
 *   Hex socket size is `hexSocket.ts` (session 40); metric pan heads ISO 7045 / 14583 / 1580 are
 *   below (session 40). Length tolerance (session 39) is panel `headLength()` over
 *   `screwLength.ts`; the countersink angle is `HEAD_ANGLE` below.
 *
 * Values only — no standard's table layout is reproduced (MEMORY.md §8). All of these standards
 * are paywalled; these are facts read off public vendor and reference sheets.
 */

/** Rows: values in the table's unit, then `doubleSourced`. */
type Row3 = readonly [number, number, number, boolean];
type Row4 = readonly [number, number, number, number, boolean];

// ISO 7380-1: [dkMax, dkMin, kMax, kMin, doubleSourced]
const ISO_7380_1: Record<string, Row4> = {
  "M3": [5.7, 5.4, 1.65, 1.4, true],
  "M4": [7.6, 7.24, 2.2, 1.95, true],
  "M5": [9.5, 9.14, 2.75, 2.5, true],
  "M6": [10.5, 10.07, 3.3, 3.0, true],
  "M8": [14.0, 13.57, 4.4, 4.1, true],
  "M10": [17.5, 17.07, 5.5, 5.2, true],
  "M12": [21.0, 20.48, 6.6, 6.24, true],
  "M16": [28.0, 27.48, 8.8, 8.44, true],
};

// DIN 7991: [dkMax, dkMin, kMax, doubleSourced]
const DIN_7991: Record<string, Row3> = {
  "M3": [6.0, 5.7, 1.7, true],
  "M4": [8.0, 7.64, 2.3, true],
  "M5": [10.0, 9.64, 2.8, true],
  "M6": [12.0, 11.57, 3.3, true],
  "M8": [16.0, 15.57, 4.4, true],
  "M10": [20.0, 19.48, 5.5, true],
  "M12": [24.0, 23.48, 6.5, true],
  "M14": [27.0, 26.48, 7.0, true],
  "M16": [30.0, 29.48, 7.5, true],
  "M18": [33.0, 32.38, 8.0, true],
  "M20": [36.0, 35.38, 8.5, true],
  /* ⛔ M22 and M24 are NOT encoded, though both sources agree on them (36 / 35.38 / 13.1 and
   * 39 / 38.38 / 14): DIN 7991 makes those two heads 60° COUNTERSINKS, not 90°, and the panel gates
   * metric flat heads on a 90° angle. Serving them needs a per-row angle; withheld until then. */
};

// ISO 10642: [dkMax, dkMin, kMax, doubleSourced]
const ISO_10642: Record<string, Row3> = {
  "M3": [6.72, 5.54, 1.86, true],
  "M4": [8.96, 7.53, 2.48, true],
  "M5": [11.2, 9.43, 3.1, true],
  "M6": [13.44, 11.34, 3.72, true],
  "M8": [17.92, 15.24, 4.96, true],
  "M10": [22.4, 19.22, 6.2, true],
  "M12": [26.88, 23.12, 7.44, true],
  "M14": [30.8, 26.52, 8.4, true],
  "M16": [33.6, 29.01, 8.8, true],
  "M20": [40.32, 36.05, 10.16, true],
};

// B18.3 button: [aMax, aMin, hMax, hMin, doubleSourced]
const B18_3_BUTTON: Record<string, Row4> = {
  "#0": [0.114, 0.104, 0.032, 0.026, true],
  "#1": [0.139, 0.129, 0.039, 0.033, true],
  "#2": [0.164, 0.154, 0.046, 0.038, true],
  "#3": [0.188, 0.176, 0.052, 0.044, true],
  "#4": [0.213, 0.201, 0.059, 0.051, true],
  "#5": [0.238, 0.226, 0.066, 0.058, true],
  "#6": [0.262, 0.25, 0.073, 0.063, true],
  "#8": [0.312, 0.298, 0.087, 0.077, true],
  "#10": [0.361, 0.347, 0.101, 0.091, true],
  "1/4": [0.437, 0.419, 0.132, 0.122, true],
  "5/16": [0.547, 0.527, 0.166, 0.152, true],
  "3/8": [0.656, 0.636, 0.199, 0.185, true],
  "1/2": [0.875, 0.851, 0.265, 0.245, true],
  "5/8": [1.0, 0.97, 0.331, 0.311, true],
};

// B18.3 flat: [aMax, aMin, hRef, doubleSourced]
const B18_3_FLAT: Record<string, Row3> = {
  "#0": [0.138, 0.117, 0.044, true],
  "#1": [0.168, 0.143, 0.054, true],
  "#2": [0.197, 0.168, 0.064, true],
  "#3": [0.226, 0.193, 0.073, true],
  "#4": [0.255, 0.218, 0.083, true],
  "#5": [0.281, 0.24, 0.09, true],
  "#6": [0.307, 0.263, 0.097, true],
  "#8": [0.359, 0.311, 0.112, true],
  "#10": [0.411, 0.359, 0.127, true],
  "1/4": [0.531, 0.48, 0.161, true],
  "5/16": [0.656, 0.6, 0.198, true],
  "3/8": [0.781, 0.72, 0.234, true],
  "7/16": [0.844, 0.781, 0.234, true],
  "1/2": [0.938, 0.872, 0.251, true],
  "5/8": [1.188, 1.112, 0.324, true],
  "3/4": [1.438, 1.355, 0.396, true],
  "7/8": [1.688, 1.605, 0.468, false],
  "1": [1.938, 1.855, 0.54, false],
};

// B18.6.3 pan: [aMax, aMin, hSlotMax, hSlotMin, doubleSourced]
const B18_6_3_PAN_SLOTTED: Record<string, Row4> = {
  "#00": [0.09, 0.082, 0.032, 0.025, true],
  "#0000": [0.042, 0.036, 0.016, 0.01, true],
  "#000": [0.066, 0.06, 0.023, 0.017, true],
  "#0": [0.116, 0.104, 0.039, 0.031, true],
  "#1": [0.142, 0.13, 0.046, 0.038, true],
  "#2": [0.167, 0.155, 0.053, 0.045, true],
  "#3": [0.193, 0.18, 0.06, 0.051, true],
  "#4": [0.219, 0.205, 0.068, 0.058, true],
  "#5": [0.245, 0.231, 0.075, 0.065, true],
  "#6": [0.27, 0.256, 0.082, 0.072, true],
  "#8": [0.322, 0.306, 0.096, 0.085, true],
  "#10": [0.373, 0.357, 0.11, 0.099, true],
  "#12": [0.425, 0.407, 0.125, 0.112, true],
  "1/4": [0.492, 0.473, 0.144, 0.13, true],
  "5/16": [0.615, 0.594, 0.178, 0.162, true],
  "3/8": [0.74, 0.716, 0.212, 0.195, true],
  "7/16": [0.863, 0.837, 0.247, 0.228, true],
  "1/2": [0.987, 0.958, 0.281, 0.26, true],
  "9/16": [1.041, 1.0, 0.315, 0.293, true],
  "5/8": [1.172, 1.125, 0.35, 0.325, true],
  "3/4": [1.435, 1.375, 0.419, 0.39, true],
};

// B18.6.3 pan: [aMax, aMin, hRecMax, hRecMin, doubleSourced]
const B18_6_3_PAN_RECESSED: Record<string, Row4> = {
  "#0": [0.116, 0.104, 0.044, 0.036, true],
  "#1": [0.142, 0.13, 0.053, 0.044, false],
  "#2": [0.167, 0.155, 0.062, 0.053, true],
  "#3": [0.193, 0.18, 0.071, 0.062, true],
  "#4": [0.219, 0.205, 0.08, 0.07, true],
  "#5": [0.245, 0.231, 0.089, 0.079, true],
  "#6": [0.27, 0.256, 0.097, 0.087, true],
  "#8": [0.322, 0.306, 0.115, 0.105, true],
  "#10": [0.373, 0.357, 0.133, 0.122, true],
  "#12": [0.425, 0.407, 0.151, 0.139, true],
  "1/4": [0.492, 0.473, 0.175, 0.162, true],
  "5/16": [0.615, 0.594, 0.218, 0.203, true],
  "3/8": [0.74, 0.716, 0.261, 0.244, true],
  "7/16": [0.863, 0.837, 0.305, 0.284, false],
  "1/2": [0.987, 0.958, 0.348, 0.325, true],
  "9/16": [1.041, 1.0, 0.391, 0.366, false],
  "5/8": [1.172, 1.125, 0.434, 0.406, false],
  "3/4": [1.435, 1.375, 0.521, 0.488, false],
};

// B18.6.3 flat: [aMax, aMin, hRef, doubleSourced]
const B18_6_3_FLAT: Record<string, Row3> = {
  "#00": [0.087, 0.08, 0.028, true],
  "#0000": [0.04, 0.035, 0.011, true],
  "#000": [0.06, 0.055, 0.016, true],
  "#0": [0.112, 0.096, 0.035, true],
  "#1": [0.137, 0.12, 0.043, true],
  "#2": [0.162, 0.144, 0.051, true],
  "#3": [0.187, 0.167, 0.059, true],
  "#4": [0.212, 0.191, 0.067, true],
  "#5": [0.237, 0.215, 0.075, true],
  "#6": [0.262, 0.238, 0.083, true],
  "#7": [0.287, 0.262, 0.091, false],
  "#8": [0.312, 0.285, 0.1, true],
  "#10": [0.362, 0.333, 0.116, true],
  "#12": [0.412, 0.38, 0.132, true],
  "#14": [0.462, 0.427, 0.148, false],
  "#16": [0.512, 0.475, 0.164, false],
  "#18": [0.561, 0.522, 0.18, false],
  "#20": [0.611, 0.569, 0.196, false],
  "#24": [0.711, 0.664, 0.228, false],
  "1/4": [0.477, 0.442, 0.153, true],
  "5/16": [0.597, 0.556, 0.191, true],
  "3/8": [0.717, 0.67, 0.23, true],
  "7/16": [0.76, 0.715, 0.223, true],
  "1/2": [0.815, 0.765, 0.223, true],
  "9/16": [0.932, 0.878, 0.26, true],
  "5/8": [1.05, 0.99, 0.298, true],
  "3/4": [1.285, 1.215, 0.372, true],
};

/* ── METRIC PAN HEADS (session 40) ────────────────────────────────────────────────────────────
 * ISO 7045 (cross recess, type H Phillips / type Z Pozidriv), ISO 14583 (hexalobular) and ISO 1580
 * (slotted), all product grade A. Sourced 2026-10-21 (SOURCING_HEADS.md §9):
 *   ISO 7045   ISO 7045:2011 Table 1 (iTeh preview; the 1994 edition's table is identical) ·
 *              fullerfasteners.com ISO 7045 — 40/40 · engineersedge.com ISO 7045 (max only) — 18/18
 *   ISO 14583  ISO 14583:2011 Table 1 (iTeh preview) · fasteners.eu/standards/iso/14583 — 36/36.
 *              Its head is ISO 7045's, cell for cell, M2–M10 (no M1.6).
 *   ISO 1580   ISO 1580:2011 Table 1 (iTeh preview) · fasteners.eu/standards/iso/1580 — 40/40.
 *              Same dk as ISO 7045; a LOWER head (M3 k 1.80 vs 2.40).
 * ⛔⛔ TRAPS: fasteners.eu's "ISO 7045" page and fasten.it's "DIN EN ISO 7045" page both carry the
 *   DIN 7985 head (M3 dk 6, M5 dk 10 — ISO is 5.6 and 9.5); fasteners.eu's "DIN 85" page carries
 *   ISO 1580's. And McMaster's "DIN 7985, ISO 7045" pages print DIN's M3 head (Ø 6). DIN 7985 and
 *   DIN 85 are NOT encoded: each has one usable source, and the two DIN 7985 sources disagree on
 *   whether k is a nominal (±0.12) or a max. */
// [dkMax, dkMin, kMax, kMin, doubleSourced]
const ISO_7045: Record<string, Row4> = {
  "M1.6": [3.2, 2.9, 1.3, 1.16, true],
  "M2": [4.0, 3.7, 1.6, 1.46, true],
  "M2.5": [5.0, 4.7, 2.1, 1.96, true],
  "M3": [5.6, 5.3, 2.4, 2.26, true],
  "M3.5": [7.0, 6.64, 2.6, 2.46, true],
  "M4": [8.0, 7.64, 3.1, 2.92, true],
  "M5": [9.5, 9.14, 3.7, 3.52, true],
  "M6": [12.0, 11.57, 4.6, 4.3, true],
  "M8": [16.0, 15.57, 6.0, 5.7, true],
  "M10": [20.0, 19.48, 7.5, 7.14, true],
};

const ISO_14583: Record<string, Row4> = {
  "M2": [4.0, 3.7, 1.6, 1.46, true],
  "M2.5": [5.0, 4.7, 2.1, 1.96, true],
  "M3": [5.6, 5.3, 2.4, 2.26, true],
  "M3.5": [7.0, 6.64, 2.6, 2.46, true],
  "M4": [8.0, 7.64, 3.1, 2.92, true],
  "M5": [9.5, 9.14, 3.7, 3.52, true],
  "M6": [12.0, 11.57, 4.6, 4.3, true],
  "M8": [16.0, 15.57, 6.0, 5.7, true],
  "M10": [20.0, 19.48, 7.5, 7.14, true],
};

const ISO_1580: Record<string, Row4> = {
  "M1.6": [3.2, 2.9, 1.0, 0.86, true],
  "M2": [4.0, 3.7, 1.3, 1.16, true],
  "M2.5": [5.0, 4.7, 1.5, 1.36, true],
  "M3": [5.6, 5.3, 1.8, 1.66, true],
  "M3.5": [7.0, 6.64, 2.1, 1.96, true],
  "M4": [8.0, 7.64, 2.4, 2.26, true],
  "M5": [9.5, 9.14, 3.0, 2.86, true],
  "M6": [12.0, 11.57, 3.6, 3.3, true],
  "M8": [16.0, 15.57, 4.8, 4.5, true],
  "M10": [20.0, 19.48, 6.0, 5.7, true],
};

/* Longest length each metric pan standard's OWN length column holds to js15 (ISO 4759-1 grade A).
 * ISO 7045 and ISO 1580 switch to ±0.95 (js16) from 55 mm; ISO 14583 stays js15 to its last row,
 * 60 mm. Beyond these the panel withholds rather than extend either rule. */
export const METRIC_PAN_JS15_MAX_MM: Readonly<Partial<Record<HeadFamily, number>>> = {
  "iso7045": 50, "iso1580": 50, "iso14583": 60,
};

export type HeadFamily =
  | "iso7380" | "din7991" | "iso10642"
  | "iso7045" | "iso14583" | "iso1580"
  | "b183-button" | "b183-flat"
  | "b1863-pan-slotted" | "b1863-pan-recessed" | "b1863-flat";

export const HEAD_STANDARD: Readonly<Record<HeadFamily, string>> = {
  "iso7380": "ISO 7380-1",
  "din7991": "DIN 7991",
  "iso10642": "ISO 10642",
  "iso7045": "ISO 7045",
  "iso14583": "ISO 14583",
  "iso1580": "ISO 1580",
  "b183-button": "ASME B18.3",
  "b183-flat": "ASME B18.3",
  "b1863-pan-slotted": "ASME B18.6.3",
  "b1863-pan-recessed": "ASME B18.6.3",
  "b1863-flat": "ASME B18.6.3",
};

/* ── COUNTERSINK HEAD ANGLE (session 39) ──────────────────────────────────────────────────────
 * ⚠ THREE DIFFERENT SHAPES — do not "harmonise" them, each is what its own sources print:
 *   metric (ISO 10642, DIN 7991)  90° +2°/0   → 90°–92°, may be blunter, never sharper
 *   ASME B18.6.3 machine screws   82° 0/−2°   → 80°–82°, may be sharper, never blunter
 *   ASME B18.3 socket flat        82° ±2°     → 80°–84°, either way
 *   ISO 10642  90°–92°  ISO 10642:2004 and :1997 previews (iTeh, "90° to 92°") · Unbrako USA metric
 *                       countersunk sheet ("92°/90°")
 *   DIN 7991   90° +2°/0  fasteners.eu DIN 7991 (α 90°, tol stacked +2°/0) · globalfastener.com
 *                       DIN 7991-1986 ("tol. (+2)"). M22/M24 are 60° — not served (see the table).
 *   B18.6.3    80°–82°  amesweb.info flat countersunk note 1 ("between 80 deg - 82 deg") · ASME
 *                       B18.6.3-2010 App. C head-height formulas (min. angle 80°, max. angle 82°)
 *   B18.3      82° ±2°  ASME B18.3-2012 Table 8 figure ("82° ±2°", text-layer copy, rendered and read) ·
 *                       globalfastener.com B18.3-2012 Table 8 ("α ±2°"). ⚠ Unbrako's guide prints
 *                       +0°/−2° — an OLDER ANSI edition; first served as withheld on that conflict,
 *                       then settled by reading the 2012 figure (Niv: "no angle? that can't be right").
 */
export interface HeadAngle { nominal: number; min: number | null; max: number | null }
export const HEAD_ANGLE: Readonly<Partial<Record<HeadFamily, HeadAngle>>> = {
  "iso10642": { nominal: 90, min: 90, max: 92 },
  "din7991": { nominal: 90, min: 90, max: 92 },
  "b1863-flat": { nominal: 82, min: 80, max: 82 },
  "b183-flat": { nominal: 82, min: 80, max: 84 },
};

/** How the head-height column is tabulated — the panel renders each differently. */
export type HeightKind = "range" | "max-only" | "reference";

export interface HeadDims {
  family: HeadFamily;
  standard: string;
  /** Tabulated key: "M6", "#10", "1/4". */
  size: string;
  unit: "mm" | "in";
  headDiaMax: number;
  headDiaMin: number;
  /** True where the max is a THEORETICAL SHARP diameter (countersunk heads): a gauge figure, not
   *  something a caliper reads on the part, because the real edge is rounded off. */
  headDiaMaxIsSharp: boolean;
  /** The tabulated max — or the reference value when `heightKind` is "reference". */
  headHeightMax: number;
  /** Present only when `heightKind` is "range". */
  headHeightMin?: number;
  heightKind: HeightKind;
  doubleSourced: boolean;
  /** Set where revisions of the standard disagree on a value we show. */
  revisionNote?: string;
}

const TABLES: Readonly<Record<HeadFamily, Readonly<Record<string, Row3 | Row4>>>> = {
  "iso7380": ISO_7380_1,
  "din7991": DIN_7991,
  "iso10642": ISO_10642,
  "iso7045": ISO_7045,
  "iso14583": ISO_14583,
  "iso1580": ISO_1580,
  "b183-button": B18_3_BUTTON,
  "b183-flat": B18_3_FLAT,
  "b1863-pan-slotted": B18_6_3_PAN_SLOTTED,
  "b1863-pan-recessed": B18_6_3_PAN_RECESSED,
  "b1863-flat": B18_6_3_FLAT,
};

const HEIGHT_KIND: Readonly<Record<HeadFamily, HeightKind>> = {
  "iso7380": "range", "din7991": "max-only", "iso10642": "max-only",
  "iso7045": "range", "iso14583": "range", "iso1580": "range",
  "b183-button": "range", "b183-flat": "reference",
  "b1863-pan-slotted": "range", "b1863-pan-recessed": "range", "b1863-flat": "reference",
};

const SHARP: ReadonlySet<HeadFamily> = new Set<HeadFamily>(["iso10642", "b183-flat"]);

/** Basic diameters of the inch sizes these tables carry, inches. */
const INCH_NOMINAL: Readonly<Record<string, number>> = {
  "#0000": 0.021, "#000": 0.034, "#00": 0.047, "#0": 0.06, "#1": 0.073, "#2": 0.086, "#3": 0.099,
  "#4": 0.112, "#5": 0.125, "#6": 0.138, "#7": 0.151, "#8": 0.164, "#10": 0.19, "#12": 0.216,
  "#14": 0.242, "#16": 0.268, "#18": 0.294, "#20": 0.32, "#24": 0.372,
  "1/4": 0.25, "5/16": 0.3125, "3/8": 0.375, "7/16": 0.4375, "1/2": 0.5, "9/16": 0.5625,
  "5/8": 0.625, "3/4": 0.75, "7/8": 0.875, "1": 1,
};

/** Inch key from a nominal diameter (McMaster's `Screw Size Decimal Equivalent`). Exact match
 *  within half a thou — no nearest-size fallback, same rule as the socket-cap table. */
export function inchKeyByNominal(nominalInch: number): string | null {
  if (!isFinite(nominalInch) || nominalInch <= 0) return null;
  for (const [k, n] of Object.entries(INCH_NOMINAL)) if (Math.abs(n - nominalInch) < 0.0005) return k;
  return null;
}

/*
 * Inch key from McMaster's `Thread Size`. ⚠ McMaster writes numbered sizes WITHOUT a hash and
 * WITHOUT an inch mark ("6-32", "10-24") and fractional or whole-inch sizes WITH one ("1/4"-20",
 * "1"-8"). That mark is the only thing separating #1-64 from 1"-8 in the string, so it decides:
 * no mark + integer → numbered. The decimal equivalent, when the page prints it, is preferred.
 */
export function inchKeyFromThreadSize(raw: string): string | null {
  if (!raw) return null;
  const s = raw.trim();
  const numbered = s.match(/^(?:#|No\.?\s*)?(\d{1,2})\s*-\s*\d+$/i);
  if (numbered && !/["”]/.test(s)) return INCH_NOMINAL["#" + numbered[1]] != null ? "#" + numbered[1] : null;
  if (!/["”]/.test(s)) return null;
  const frac = s.replace(/["”]/g, "").match(/^(?:(\d+)\s*[-\s]\s*)?(\d+\/\d+|\d+)\s*-\s*\d+$/);
  if (!frac) return null;
  const key = (frac[1] ? frac[1] + " " : "") + frac[2];
  return INCH_NOMINAL[key] != null ? key : null;
}

/** Metric key from "M6", "M6 × 1 mm", "M6x1". */
export function metricKey(raw: string): string | null {
  const m = (raw || "").trim().match(/^M\s*(\d+(?:[.,]\d+)?)/i);
  return m ? "M" + String(parseFloat(m[1]!.replace(",", "."))) : null;
}

/** Look a head up by family and tabulated key. Null for anything not tabulated — no nearest-size
 *  fallback: the buyer sizes a countersink or a clearance pocket to these numbers. */
export function lookupHead(family: HeadFamily, key: string): HeadDims | null {
  const row = TABLES[family][key] as readonly (number | boolean)[] | undefined;
  if (!row) return null;
  const kind = HEIGHT_KIND[family];
  const out: HeadDims = {
    family, standard: HEAD_STANDARD[family], size: key,
    unit: key.startsWith("M") ? "mm" : "in",
    headDiaMax: row[0] as number, headDiaMin: row[1] as number,
    headDiaMaxIsSharp: SHARP.has(family),
    headHeightMax: row[2] as number,
    heightKind: kind,
    doubleSourced: row[row.length - 1] as boolean,
  };
  if (kind === "range") out.headHeightMin = row[3] as number;
  if (family === "iso10642" && key === "M20") {
    out.revisionNote = "ISO 10642:2020 lowered the M20 head Ø minimum to 35.04 mm (36.05 in the " +
      "2004 and 2013 editions shown here), and McMaster doesn't say which edition it meets.";
  }
  return out;
}

/** Exposed for the invariant tests. */
export const HEAD_TABLES = TABLES;
export const HEAD_INCH_NOMINAL = INCH_NOMINAL;
