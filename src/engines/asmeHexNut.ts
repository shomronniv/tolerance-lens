/*
 * HEX NUTS, INCH — ASME B18.2.2 "Hex Nuts" (the regular finished series, NOT jam, thick or heavy):
 * width across flats F and thickness H.
 *
 * McMaster prints a nut's `Width` (= F basic, e.g. 9/16") and `Height` (= H basic, e.g. 21/64") as bare
 * fractions. The standard tabulates F max / F min and H max / H min around them.
 *
 * ── PROVENANCE ───────────────────────────────────────────────────────────────────────────────
 * Three sources, 21 sizes (1/4 – 3 in), F min/max and H min/max (G also diffed), cell for cell,
 * ZERO disagreements:
 *   1. amesweb.info/Fasteners/Nut/Hex-Nut-Sizes-Dimensions-Table.aspx   (table parsed from HTML)
 *   2. torqbolt.com/asme-b18-2-2-hex-nuts-dimensions-standards-specifications  (mm table, converted back)
 *   3. ⭐ Brighton-Best International tech guide "Finished Hex Nuts", PUBLISHED 2020, read with
 *      `tools/pdfLayout.mjs`: fastenersetcinc.com/documents/BBI Tech Guides/Finished Hex Nuts.pdf
 *      — a major distributor, independent of 1 and 2 (the §0a-11 route again).
 * ⚠ 1 and 2 are probably one upstream in two coats (same quirks, e.g. 1 5/8 F 2.35/2.43); 3 is what
 * makes this genuinely multi-sourced.
 *
 * ⚠⚠ TRAP — "HEX NUT" IS NOT ONE PRODUCT. B18.2.2 also tabulates hex JAM nuts (H about 0.6 x), hex THICK
 * nuts (e.g. 3/8: H 0.398-0.415) and heavy hex nuts (larger F). They share F at small sizes and
 * differ in H. The panel therefore serves a row only when the page's printed height falls INSIDE this
 * series' H min-max (`hexNutHeightMatches`); anything else stays withheld. No nearest fit.
 * ⚠ fasten.it's B18.2.2 "Table 6" (thick nuts) prints 3/8 F max 0.562; the regular series prints
 * 0.563 in all three sources above. Different tables — not a disagreement, and NOT mixed here.
 *
 * ⛔ 1 5/8 is NOT encoded: all three sources print F max 2.430, but the basic width is 2 7/16 = 2.4375
 * (F max 2.438 expected, as at every other size) — a misprint they share. Tests re-derive F max from the
 * basic width, which is what caught it.
 * ⛔ Machine-screw (#) sizes, 2 3/4 in and over 3 in are not encoded: not in the independent sheet.
 * Values only; no table layout is reproduced.
 */

export interface AsmeHexNutDims {
  size: string;
  fMin: number;
  fMax: number;
  hMin: number;
  hMax: number;
}

export const ASME_B18_2_2_STANDARD = "ASME B18.2.2";
export const ASME_B18_2_2_SOURCE =
  "ASME B18.2.2 hex nuts (amesweb + torqbolt + Brighton-Best 2020, agreeing cell for cell)";

/* [fMin, fMax, hMin, hMax] inches */
const ROWS: Record<string, readonly [number, number, number, number]> = {
  "1/4": [0.428, 0.438, 0.212, 0.226],
  "5/16": [0.489, 0.500, 0.258, 0.273],
  "3/8": [0.551, 0.563, 0.320, 0.337],
  "7/16": [0.675, 0.688, 0.365, 0.385],
  "1/2": [0.736, 0.750, 0.427, 0.448],
  "9/16": [0.861, 0.875, 0.473, 0.496],
  "5/8": [0.922, 0.938, 0.535, 0.559],
  "3/4": [1.088, 1.125, 0.617, 0.665],
  "7/8": [1.269, 1.312, 0.724, 0.776],
  "1": [1.450, 1.500, 0.831, 0.887],
  "1 1/8": [1.631, 1.688, 0.939, 0.999],
  "1 1/4": [1.812, 1.875, 1.030, 1.094],
  "1 3/8": [1.994, 2.062, 1.138, 1.206],
  "1 1/2": [2.175, 2.250, 1.245, 1.317],
  "1 3/4": [2.538, 2.625, 1.460, 1.540],
  "1 7/8": [2.722, 2.813, 1.567, 1.651],
  "2": [2.900, 3.000, 1.675, 1.763],
  "2 1/4": [3.263, 3.375, 1.890, 1.986],
  "2 1/2": [3.625, 3.750, 2.105, 2.209],
  "3": [4.350, 4.500, 2.534, 2.654],
};

export const ASME_HEX_NUT_SIZES = Object.keys(ROWS);

function sizeValue(key: string): number {
  const parts = key.split(" ");
  const frac = (s: string) => { const [a, b] = s.split("/"); return b ? +a! / +b : +a!; };
  return parts.reduce((t, p) => t + frac(p), 0);
}

/** Look a nut up by the nominal diameter in decimal inches (e.g. 0.375). Null if untabulated. */
export function lookupAsmeHexNut(nominalIn: number): AsmeHexNutDims | null {
  for (const key of ASME_HEX_NUT_SIZES) {
    if (Math.abs(sizeValue(key) - nominalIn) < 1e-4) {
      const r = ROWS[key]!;
      return { size: key, fMin: r[0], fMax: r[1], hMin: r[2], hMax: r[3] };
    }
  }
  return null;
}

/** True when a page-printed height (inches) lies inside this series' H min–max for the size. */
export function hexNutHeightMatches(d: AsmeHexNutDims, printedH: number): boolean {
  return printedH >= d.hMin - 1e-4 && printedH <= d.hMax + 1e-4;
}

/** True when a page-printed width (inches) is this size's F basic (within F min–max). */
export function hexNutWidthMatches(d: AsmeHexNutDims, printedF: number): boolean {
  return printedF >= d.fMin - 1e-4 && printedF <= d.fMax + 1e-4;
}

export const asmeHexNut = {
  lookupAsmeHexNut, hexNutHeightMatches, hexNutWidthMatches, ASME_HEX_NUT_SIZES,
  ASME_B18_2_2_STANDARD, ASME_B18_2_2_SOURCE,
};
export default asmeHexNut;
