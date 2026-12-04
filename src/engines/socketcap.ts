/*
 * ISO 4762 / DIN 912 — hexagon socket head cap screw dimensions (metric).
 *
 * This is the S3/S4 marquee family (PLAN_v0.7 §S3–S4). McMaster prints every one of these as a
 * BARE NOMINAL with no tolerance — head diameter, head height, drive size — which is exactly the
 * gap the project exists to fill. They are also the numbers that set the buyer's counterbore
 * diameter and depth and their wrench clearance, so getting them wrong makes the user's part wrong.
 *
 * ── PROVENANCE — double-sourced, 280 values compared, ZERO disagreements ─────────────────────
 *  1. fasteners.eu/standards/iso/4762/            ("Table according to ISO 4762")
 *  2. globalfastener.com/standards/detail_1737.html  (ISO 4762 - 2004)
 * Both were parsed mechanically and diffed row by row across all 20 sizes (M1.6–M64) for
 * dk max / dk max knurled / dk min / da max / ds max / ds min / e min / k max / k min /
 * s nominal / s max / s min / t min / P. Every value agreed.
 * `r min` and `b` were additionally confirmed against globalfastener's ISO 4762 - 1997 sheet
 * (detail_152.html), 10/10 on the sizes that sheet parses cleanly.
 *
 * fasteners.eu is the same source that transcribed EN ISO 8734:1997 row-for-row against the
 * standard's own scanned table in session 6 — it earned its credibility there (MEMORY.md §0a-6).
 *
 * ⚠ REVISION DRIFT, the one thing that is NOT stable — `s max` (socket across-flats):
 *   - ISO 4762:1997 splits s max by property class: a tighter socket for class 12.9 than for
 *     everything else (at M6: 5.084 for 12.9 vs 5.14 otherwise).
 *   - ISO 4762:2004 publishes ONE s max, and it equals the 1997 non-12.9 column — except on the
 *     three smallest sizes, where 2004 is looser: M1.6/M2 1.58 vs 1.56, M2.5 2.08 vs 2.06.
 * Everything else (dk, k, ds, s nominal, s min, t) is IDENTICAL across the two revisions.
 * The table below encodes **2004**. `S_MAX_REVISION_SENSITIVE` marks the affected sizes so the
 * panel can caveat them rather than silently pick a revision for the user.
 * (e min also differs, but only in printed precision — 1997 rounds to 2 dp. Not a value change.)
 *
 * ⚠ dk has TWO maxima. The standard permits a knurled head, which is allowed to be larger. For
 * counterbore sizing the buyer needs the WORST CASE, so `dkMaxKnurled` is the number that matters
 * unless the part is known to be plain-headed — the panel must not quietly show only the plain max.
 *
 * Values only — the standard's table layout is not reproduced (MEMORY.md §8).
 * Copyright note: ISO 4762 itself is paywalled; these are facts read off two public vendor
 * standard sheets, not a copy of the standard. The §D5 copyright skim is due after this family.
 */

export interface SocketCapDims {
  /** Thread designation as tabulated, e.g. "M6". */
  size: string;
  /** Thread pitch, mm (coarse). */
  pitch: number;
  /** Head diameter, plain head. */
  dkMax: number;
  /** Head diameter, knurled head — the larger permitted max. Use this for counterbore worst case. */
  dkMaxKnurled: number;
  dkMin: number;
  /** Head height. */
  kMax: number;
  kMin: number;
  /** Body / shank diameter. */
  dsMax: number;
  dsMin: number;
  /** Hexagon socket across flats. */
  sNominal: number;
  sMax: number;
  sMin: number;
  /** Socket across corners, min. */
  eMin: number;
  /** Key engagement depth, min. */
  tMin: number;
  /** Transition (under-head fillet) diameter, max. */
  daMax: number;
  /** Under-head fillet radius, min. */
  rMin: number;
  /** Reference thread length. */
  bRef: number;
  /** True where the 1997 and 2004 revisions disagree on sMax. */
  sMaxRevisionSensitive: boolean;
}

/* Sizes whose `s max` moved between the 1997 and 2004 revisions. */
export const S_MAX_REVISION_SENSITIVE = ["M1.6", "M2", "M2.5"] as const;

/* Non-preferred sizes — the standard prints these in parentheses. */
export const NON_PREFERRED = ["M14"] as const;

/*
 * Column order:
 * [pitch, dkMax, dkMaxKnurled, dkMin, kMax, kMin, dsMax, dsMin,
 *  sNominal, sMax, sMin, eMin, tMin, daMax, rMin, bRef]
 */
type Row = readonly [
  number, number, number, number, number, number, number, number,
  number, number, number, number, number, number, number, number,
];

const TABLE: Record<string, Row> = {
  "M1.6": [0.35, 3, 3.14, 2.86, 1.6, 1.46, 1.6, 1.46, 1.5, 1.58, 1.52, 1.733, 0.7, 2, 0.1, 15],
  "M2": [0.4, 3.8, 3.98, 3.62, 2, 1.86, 2, 1.86, 1.5, 1.58, 1.52, 1.733, 1, 2.6, 0.1, 16],
  "M2.5": [0.45, 4.5, 4.68, 4.32, 2.5, 2.36, 2.5, 2.36, 2, 2.08, 2.02, 2.303, 1.1, 3.1, 0.1, 17],
  "M3": [0.5, 5.5, 5.68, 5.32, 3, 2.86, 3, 2.86, 2.5, 2.58, 2.52, 2.873, 1.3, 3.6, 0.1, 18],
  "M4": [0.7, 7, 7.22, 6.78, 4, 3.82, 4, 3.82, 3, 3.08, 3.02, 3.443, 2, 4.7, 0.2, 20],
  "M5": [0.8, 8.5, 8.72, 8.28, 5, 4.82, 5, 4.82, 4, 4.095, 4.02, 4.583, 2.5, 5.7, 0.2, 22],
  "M6": [1, 10, 10.22, 9.78, 6, 5.7, 6, 5.82, 5, 5.14, 5.02, 5.723, 3, 6.8, 0.25, 24],
  "M8": [1.25, 13, 13.27, 12.73, 8, 7.64, 8, 7.78, 6, 6.14, 6.02, 6.863, 4, 9.2, 0.4, 28],
  "M10": [1.5, 16, 16.27, 15.73, 10, 9.64, 10, 9.78, 8, 8.175, 8.025, 9.149, 5, 11.2, 0.4, 32],
  "M12": [1.75, 18, 18.27, 17.73, 12, 11.57, 12, 11.73, 10, 10.175, 10.025, 11.429, 6, 13.7, 0.6, 36],
  "M14": [2, 21, 21.33, 20.67, 14, 13.57, 14, 13.73, 12, 12.212, 12.032, 13.716, 7, 15.7, 0.6, 40],
  "M16": [2, 24, 24.33, 23.67, 16, 15.57, 16, 15.73, 14, 14.212, 14.032, 15.996, 8, 17.7, 0.6, 44],
  "M20": [2.5, 30, 30.33, 29.67, 20, 19.48, 20, 19.67, 17, 17.23, 17.05, 19.437, 10, 22.4, 0.8, 52],
  "M24": [3, 36, 36.39, 35.61, 24, 23.48, 24, 23.67, 19, 19.275, 19.065, 21.734, 12, 26.4, 0.8, 60],
  "M30": [3.5, 45, 45.39, 44.61, 30, 29.48, 30, 29.67, 22, 22.275, 22.065, 25.154, 15.5, 33.4, 1, 72],
  "M36": [4, 54, 54.46, 53.54, 36, 35.38, 36, 35.61, 27, 27.275, 27.065, 30.854, 19, 39.4, 1, 84],
  "M42": [4.5, 63, 63.46, 62.54, 42, 41.38, 42, 41.61, 32, 32.33, 32.08, 36.571, 24, 45.6, 1.2, 96],
  "M48": [5, 72, 72.46, 71.54, 48, 47.38, 48, 47.61, 36, 36.33, 36.08, 41.131, 28, 52.6, 1.6, 108],
  "M56": [5.5, 84, 84.54, 83.46, 56, 55.26, 56, 55.54, 41, 41.33, 41.08, 46.831, 34, 63, 2, 124],
  "M64": [6, 96, 96.54, 95.46, 64, 63.26, 64, 63.54, 46, 46.33, 46.08, 52.531, 38, 71, 2, 140],
};

export const SIZES = Object.keys(TABLE);
export const STANDARD = "ISO 4762 / DIN 912";
export const SOURCE = "ISO 4762:2004 (fasteners.eu + globalfastener, agreeing on all 20 sizes)";

/** Normalise "m6", "M6x1", "M6 x 1.0", "M6-1.0" to the tabulated key "M6". */
export function normaliseSize(raw: string): string | null {
  if (!raw) return null;
  const m = raw.trim().match(/^M\s*(\d+(?:[.,]\d+)?)/i);
  if (!m) return null;
  const n = parseFloat(m[1]!.replace(",", "."));
  // Re-derive the key so "M2.50" and "M2,5" both land on "M2.5".
  const key = "M" + (Number.isInteger(n) ? String(n) : String(n));
  return TABLE[key] ? key : null;
}

/*
 * Look up a socket head cap screw by thread designation.
 * Returns null for anything not tabulated — there is deliberately NO nearest-size fallback here.
 * A pin's free OD degrades gracefully to the neighbouring size; a screw head does not, and the
 * whole point of these numbers is that the buyer machines a counterbore to them.
 */
export function lookup(size: string): SocketCapDims | null {
  const key = normaliseSize(size);
  if (!key) return null;
  const r = TABLE[key]!;
  return {
    size: key,
    pitch: r[0],
    dkMax: r[1], dkMaxKnurled: r[2], dkMin: r[3],
    kMax: r[4], kMin: r[5],
    dsMax: r[6], dsMin: r[7],
    sNominal: r[8], sMax: r[9], sMin: r[10],
    eMin: r[11], tMin: r[12], daMax: r[13], rMin: r[14], bRef: r[15],
    sMaxRevisionSensitive: (S_MAX_REVISION_SENSITIVE as readonly string[]).includes(key),
  };
}

/* ============================================================================================
 * ASME B18.3 — hexagon socket head cap screws, INCH series.
 *
 * ── PROVENANCE — double-sourced, 135 values compared, ZERO disagreements ────────────────────
 *  1. boltport.com/standards/asme-b18.3/hexagon-socket-head-cap-screws/  (ASME's own symbols:
 *     D body diameter, A head diameter, H head height, J socket size, T key engagement)
 *  2. fullerfasteners.com/tech/ansi-asme-b18-3-specifications-hex-socket-head-cap-screws/
 * Parsed mechanically and diffed across 29 shared sizes on D max/min, A max/min, H max/min,
 * J and T. ASME B18.3 itself is paywalled; these are two independent vendor transcriptions.
 *
 * ⛔ **Deliberately NOT used:** two search hits (`finesz.com`, `camtechindustries.com`) serve what
 * appear to be **complete copies of the paywalled ASME B18.3 standard**. Same call as the pirated
 * ISO 2338 PDF in MEMORY.md §0a — extracting *values* is defensible, but mining an unauthorised
 * copy of the standard is a different risk. Left untouched; vendor sheets were sufficient.
 *
 * ⚠ A THIRD source, Intafast's `ASME_B18.3_1960_SKT_CAP.pdf`, is the **1960 Series** — an older
 * series, NOT the current standard. It agrees on most sizes but genuinely differs on others
 * (#12: dk 0.343/0.332 vs the current 0.324/0.314). It is therefore NOT counted as a second
 * source here. Reading it as one would have silently mixed two series.
 *
 * 🐞 **Extraction bug worth remembering:** the first pass keyed numbered sizes as "1","2","3"…,
 * which **collided with the inch sizes 1", 2", 3"** — #1 silently inherited 1-inch values. It was
 * caught by the `Hmax == nominal` invariant, not by reading the numbers. Numbered sizes are keyed
 * "#1" here for exactly that reason.
 *
 * ⛔ Sizes withheld, and why:
 *   - **#12 and 9/16** — Boltport only. Fuller's table skips both, and Intafast is a different
 *     series, so they are SINGLE-sourced. Encoded but flagged `doubleSourced: false`.
 *   - **3 3/4** — omitted entirely: both sources print H min = 2.727 against an H max of 3.750,
 *     which is impossible (every neighbouring size runs ~0.022 below its max). A shared upstream
 *     typo. Not guessing the real value.
 * ========================================================================================== */

export interface SocketCapInchDims {
  /** Size as tabulated: "#10" for numbered sizes, "1/4" / "1 1/2" for inch. */
  size: string;
  /** Nominal (basic) screw diameter, inches. */
  nominal: number;
  /** Body diameter D. */
  dMax: number;
  dMin: number;
  /** Head diameter A. */
  aMax: number;
  aMin: number;
  /** Head height H. */
  hMax: number;
  hMin: number;
  /** Nominal hexagon socket size J, inches. */
  j: number;
  /** Minimum key engagement T. */
  tMin: number;
  /** False where only one source carries the row — the panel must withhold rather than show it. */
  doubleSourced: boolean;
}

/** Rows carried by only one of the two sources. */
export const INCH_SINGLE_SOURCED = ["#12", "9/16"] as const;

/* [dMax, dMin, aMax, aMin, hMax, hMin, j, tMin] — inches. */
const INCH_TABLE: Record<string, readonly [number, number, number, number, number, number, number, number]> = {
  "#0": [0.06, 0.0568, 0.096, 0.091, 0.06, 0.057, 0.05, 0.025],
  "#1": [0.073, 0.0695, 0.118, 0.112, 0.073, 0.07, 0.062, 0.031],
  "#2": [0.086, 0.0822, 0.14, 0.134, 0.086, 0.083, 0.078, 0.038],
  "#3": [0.099, 0.0949, 0.161, 0.154, 0.099, 0.095, 0.078, 0.044],
  "#4": [0.112, 0.1075, 0.183, 0.176, 0.112, 0.108, 0.094, 0.051],
  "#5": [0.125, 0.1202, 0.205, 0.198, 0.125, 0.121, 0.094, 0.057],
  "#6": [0.138, 0.1329, 0.226, 0.218, 0.138, 0.134, 0.109, 0.064],
  "#8": [0.164, 0.1585, 0.27, 0.262, 0.164, 0.159, 0.141, 0.077],
  "#10": [0.19, 0.184, 0.312, 0.303, 0.19, 0.185, 0.156, 0.09],
  "#12": [0.216, 0.2095, 0.324, 0.314, 0.216, 0.21, 0.156, 0.103],
  "1/4": [0.25, 0.2435, 0.375, 0.365, 0.25, 0.244, 0.188, 0.12],
  "5/16": [0.3125, 0.3053, 0.469, 0.457, 0.312, 0.306, 0.25, 0.151],
  "3/8": [0.375, 0.3678, 0.562, 0.55, 0.375, 0.368, 0.312, 0.182],
  "7/16": [0.4375, 0.4294, 0.656, 0.642, 0.438, 0.43, 0.375, 0.213],
  "1/2": [0.5, 0.4919, 0.75, 0.735, 0.5, 0.492, 0.375, 0.245],
  "9/16": [0.5625, 0.5538, 0.843, 0.827, 0.562, 0.554, 0.437, 0.276],
  "5/8": [0.625, 0.6163, 0.938, 0.914, 0.625, 0.616, 0.5, 0.307],
  "3/4": [0.75, 0.7406, 1.125, 1.107, 0.75, 0.74, 0.625, 0.37],
  "7/8": [0.875, 0.8647, 1.312, 1.291, 0.875, 0.864, 0.75, 0.432],
  "1": [1, 0.9886, 1.5, 1.479, 1, 0.988, 0.75, 0.495],
  "1 1/8": [1.125, 1.1086, 1.688, 1.665, 1.125, 1.111, 0.875, 0.557],
  "1 1/4": [1.25, 1.2336, 1.875, 1.852, 1.25, 1.236, 0.875, 0.62],
  "1 3/8": [1.375, 1.3568, 2.062, 2.038, 1.375, 1.36, 1, 0.682],
  "1 1/2": [1.5, 1.4818, 2.25, 2.224, 1.5, 1.485, 1, 0.745],
  "1 3/4": [1.75, 1.7295, 2.625, 2.597, 1.75, 1.734, 1.25, 0.87],
  "2": [2, 1.978, 3, 2.97, 2, 1.983, 1.5, 0.995],
  "2 1/4": [2.25, 2.228, 3.375, 3.344, 2.25, 2.232, 1.75, 1.12],
  "2 1/2": [2.5, 2.4762, 3.75, 3.717, 2.5, 2.481, 1.75, 1.245],
  "2 3/4": [2.75, 2.7262, 4.125, 4.09, 2.75, 2.73, 2, 1.37],
  "3": [3, 2.9762, 4.5, 4.464, 3, 2.979, 2.25, 1.495],
  "3 1/4": [3.25, 3.2262, 4.875, 4.837, 3.25, 3.228, 2.25, 1.62],
  "3 1/2": [3.5, 3.4762, 5.25, 5.211, 3.5, 3.478, 2.75, 1.745],
  // "3 3/4" omitted — see the header: both sources print an impossible H min of 2.727.
};

export const INCH_SIZES = Object.keys(INCH_TABLE);
export const INCH_STANDARD = "ASME B18.3";
export const INCH_SOURCE = "ASME B18.3 (Boltport + Fuller Fasteners, agreeing on 29 shared sizes)";

/** Basic screw diameter, inches, for a tabulated size key. */
export function inchNominal(size: string): number | null {
  const m = size.match(/^#(\d+)$/);
  if (m) {
    const NUMBERED: Record<string, number> = {
      "0": 0.06, "1": 0.073, "2": 0.086, "3": 0.099, "4": 0.112, "5": 0.125,
      "6": 0.138, "8": 0.164, "10": 0.19, "12": 0.216,
    };
    return NUMBERED[m[1]!] ?? null;
  }
  const f = size.trim().match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  if (f) return (f[1] ? parseInt(f[1], 10) : 0) + parseInt(f[2]!, 10) / parseInt(f[3]!, 10);
  if (/^\d+$/.test(size.trim())) return parseInt(size.trim(), 10);
  return null;
}

/*
 * Look a row up by NOMINAL DIAMETER rather than by size name.
 *
 * ⭐ This exists because of a live finding (2026-08-04): McMaster writes numbered sizes WITHOUT
 * the hash — "10-24", not "#10-24" — and `normaliseInchSize` strips the trailing TPI, leaving the
 * bare token "10". That misses, and for the small numbered sizes it does something worse:
 *   "2-56"  -> "2"  -> INCH_TABLE["2"] EXISTS, as **2 inches**.
 * A #2 screw would silently inherit 2-inch head dimensions. That is precisely the §0a-8 extraction
 * bug — "#1" colliding with 1" — reappearing at the DETECTION layer after it was fixed in the
 * table. Keying off the size string cannot resolve it: "2-56" is genuinely ambiguous in isolation.
 *
 * McMaster prints "Screw Size Decimal Equivalent" (0.19" on 91251A242), which is unambiguous, so
 * the panel prefers this path whenever that field exists.
 *
 * ⚠ Requires an EXACT match to a tabulated nominal (within half a thou, to absorb the printed
 * rounding). No nearest-size fallback — same rule as `lookup()`: the buyer machines a counterbore
 * to these numbers.
 */
export function lookupInchByNominal(nominalInch: number): SocketCapInchDims | null {
  if (!isFinite(nominalInch) || nominalInch <= 0) return null;
  for (const key of Object.keys(INCH_TABLE)) {
    const n = inchNominal(key);
    if (n != null && Math.abs(n - nominalInch) < 0.0005) return lookupInch(key);
  }
  return null;
}

/** Normalise `#10-24`, `No. 10`, `1/4"-20`, `1-1/2"` to a tabulated key. */
export function normaliseInchSize(raw: string): string | null {
  if (!raw) return null;
  let s = raw.trim().replace(/["”]/g, "").replace(/\s*-\s*\d+\s*$/, ""); // drop a trailing TPI
  s = s.replace(/^(?:No\.?|Number)\s*/i, "#");
  const num = s.match(/^#\s*(\d+)$/);
  if (num) return INCH_TABLE["#" + num[1]] ? "#" + num[1] : null;
  s = s.replace(/-/g, " ").replace(/\s+/g, " ").trim();
  return INCH_TABLE[s] ? s : null;
}

/*
 * Look up an inch socket head cap screw. Same no-guessing rule as the metric side: null for
 * anything not tabulated, no nearest-size fallback.
 */
export function lookupInch(size: string): SocketCapInchDims | null {
  const key = normaliseInchSize(size);
  if (!key) return null;
  const r = INCH_TABLE[key]!;
  const nominal = inchNominal(key);
  if (nominal == null) return null;
  return {
    size: key, nominal,
    dMax: r[0], dMin: r[1], aMax: r[2], aMin: r[3],
    hMax: r[4], hMin: r[5], j: r[6], tMin: r[7],
    doubleSourced: !(INCH_SINGLE_SOURCED as readonly string[]).includes(key),
  };
}

export const socketcap = {
  lookup, normaliseSize, SIZES, TABLE, STANDARD, SOURCE,
  lookupInch, lookupInchByNominal, normaliseInchSize, inchNominal,
  INCH_SIZES, INCH_TABLE, INCH_STANDARD, INCH_SOURCE,
};
export default socketcap;

export { TABLE, INCH_TABLE };
