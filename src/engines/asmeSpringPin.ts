/*
 * ASME B18.8.2-2020 — INCH SPRING PINS: free diameter A and length tolerance.
 *
 * Added v0.9.50 (Niv, 2026-10-16: "add inch spring pins to beta"). Read directly from the standard
 * in `MyDocs- might help/ASME B18.8.2-2020.pdf` with `tools/pdfLayout.mjs`, and the coiled rows
 * re-read with item x-positions because the plain layout run interleaves that table's columns:
 *   · Table 9.4.4-1 "Dimensions of Slotted-Type Spring Pins"     (p. 30) — A max / A min
 *   · Table 9.4.4-2 "Dimensions of Coiled-Type Spring Pins"      (pp. 31–32) — A max / A min per duty
 *   · Table 9.4.2-1 "Tolerance on Length of Spring Pins"         (p. 28)
 *
 * ⭐ THE FREE DIAMETER IS A GAGE PAIR, NOT A ± BAND. Note (3): max diameter is checked by a GO ring
 * gage; note (4): min is the average of three diameters (slotted) or a NO-GO ring gage (coiled).
 * Both are stated in the table as limits, so they ship as limits — nominal is the basic pin size.
 *
 * ⚠ ONE STANDARD, TWO RULE SHAPES — and a third here. B18.8.2's dowel length is a flat ±0.010
 * (pinLength.ts); its spring-pin length is a 2-D band table by TYPE, SIZE and LENGTH. Nothing is
 * shared between the two (SOURCING_ASME_B18_8_2.md §7).
 *
 * ⛔ NOT ENCODED, deliberately:
 *   · Recommended hole. The coiled table's hole columns overlap in the PDF's own text layer (the
 *     1/4" row reads `0.2247 0.2247`), so the values cannot be read with confidence. McMaster prints
 *     its own hole on every spring-pin page seen; the panel quotes that, attributed to McMaster.
 *   · ASME B18.8.4. A different document we do not hold — pages citing only it stay guarded.
 */

export const ASME_SPRING_STANDARD = "ASME B18.8.2";

export type SpringType = "slotted" | "coiled";
export type CoiledDuty = "standard" | "heavy" | "light";

interface Limits { max: number; min: number }

/* Table 9.4.4-1 — slotted. Key: basic pin diameter, inches (the table's own decimal column). */
const SLOTTED: Record<string, Limits> = {
  "0.062": { max: 0.069, min: 0.066 }, // 1/16
  "0.078": { max: 0.086, min: 0.083 }, // 5/64
  "0.094": { max: 0.103, min: 0.099 }, // 3/32
  "0.125": { max: 0.135, min: 0.131 }, // 1/8
  "0.141": { max: 0.149, min: 0.145 }, // 9/64
  "0.156": { max: 0.167, min: 0.162 }, // 5/32
  "0.188": { max: 0.199, min: 0.194 }, // 3/16
  "0.219": { max: 0.232, min: 0.226 }, // 7/32
  "0.250": { max: 0.264, min: 0.258 }, // 1/4
  "0.312": { max: 0.330, min: 0.321 }, // 5/16
  "0.375": { max: 0.395, min: 0.385 }, // 3/8
  "0.438": { max: 0.459, min: 0.448 }, // 7/16
  "0.500": { max: 0.524, min: 0.513 }, // 1/2
  "0.625": { max: 0.653, min: 0.640 }, // 5/8
  "0.750": { max: 0.784, min: 0.769 }, // 3/4
};

/* Table 9.4.4-2 — coiled, per duty. A missing duty is the table's "…": not made in that size. */
const COILED: Record<string, Partial<Record<CoiledDuty, Limits>>> = {
  "0.031": { standard: { max: 0.035, min: 0.033 } },                                    // 1/32
  "0.039": { standard: { max: 0.044, min: 0.041 } },
  "0.047": { standard: { max: 0.052, min: 0.049 } },                                    // 3/64
  "0.052": { standard: { max: 0.057, min: 0.054 } },
  "0.062": { standard: { max: 0.072, min: 0.067 }, heavy: { max: 0.070, min: 0.066 }, light: { max: 0.073, min: 0.067 } }, // 1/16
  "0.078": { standard: { max: 0.088, min: 0.083 }, heavy: { max: 0.086, min: 0.082 }, light: { max: 0.089, min: 0.083 } }, // 5/64
  "0.094": { standard: { max: 0.105, min: 0.099 }, heavy: { max: 0.103, min: 0.098 }, light: { max: 0.106, min: 0.099 } }, // 3/32
  "0.109": { standard: { max: 0.120, min: 0.114 }, heavy: { max: 0.118, min: 0.113 }, light: { max: 0.121, min: 0.114 } }, // 7/64
  "0.125": { standard: { max: 0.138, min: 0.131 }, heavy: { max: 0.136, min: 0.130 }, light: { max: 0.139, min: 0.131 } }, // 1/8
  "0.156": { standard: { max: 0.171, min: 0.163 }, heavy: { max: 0.168, min: 0.161 }, light: { max: 0.172, min: 0.163 } }, // 5/32
  "0.188": { standard: { max: 0.205, min: 0.196 }, heavy: { max: 0.202, min: 0.194 }, light: { max: 0.207, min: 0.196 } }, // 3/16
  "0.219": { standard: { max: 0.238, min: 0.228 }, heavy: { max: 0.235, min: 0.226 }, light: { max: 0.240, min: 0.228 } }, // 7/32
  "0.250": { standard: { max: 0.271, min: 0.260 }, heavy: { max: 0.268, min: 0.258 }, light: { max: 0.273, min: 0.260 } }, // 1/4
  "0.312": { standard: { max: 0.337, min: 0.324 }, heavy: { max: 0.334, min: 0.322 }, light: { max: 0.339, min: 0.324 } }, // 5/16
  "0.375": { standard: { max: 0.403, min: 0.388 }, heavy: { max: 0.400, min: 0.386 }, light: { max: 0.405, min: 0.388 } }, // 3/8
  "0.438": { standard: { max: 0.469, min: 0.452 }, heavy: { max: 0.466, min: 0.450 }, light: { max: 0.471, min: 0.452 } }, // 7/16
  "0.500": { standard: { max: 0.535, min: 0.516 }, heavy: { max: 0.532, min: 0.514 }, light: { max: 0.537, min: 0.516 } }, // 1/2
  "0.625": { standard: { max: 0.661, min: 0.642 }, heavy: { max: 0.658, min: 0.640 } },  // 5/8
  "0.750": { standard: { max: 0.787, min: 0.768 }, heavy: { max: 0.784, min: 0.766 } },  // 3/4
};

export interface SpringDiameter {
  /** The table's basic pin diameter, inches. */
  basic: number;
  max: number;
  min: number;
  standard: string;
}

/* Exact-size lookup only. A page's fraction (5/64 = 0.078125) is matched to the table's 3-place
 * basic (0.078) within half a thou; anything further is not a tabulated size, and we do not round
 * a non-standard pin onto its neighbour. */
function findKey(keys: string[], nominalIn: number): string | null {
  for (const k of keys) if (Math.abs(parseFloat(k) - nominalIn) <= 0.0006) return k;
  return null;
}

export function springDiameter(
  type: SpringType, nominalIn: number, duty: CoiledDuty = "standard",
): SpringDiameter | null {
  if (!isFinite(nominalIn) || nominalIn <= 0) return null;
  if (type === "slotted") {
    const k = findKey(Object.keys(SLOTTED), nominalIn);
    if (!k) return null;
    return { basic: parseFloat(k), ...SLOTTED[k]!, standard: ASME_SPRING_STANDARD };
  }
  const k = findKey(Object.keys(COILED), nominalIn);
  const row = k ? COILED[k]![duty] : undefined;
  if (!k || !row) return null;
  return { basic: parseFloat(k), ...row, standard: ASME_SPRING_STANDARD };
}

/** Is this size tabulated at all, for any duty? Lets the panel say "not made in this duty" rather
 * than "not a standard size" when only the duty is missing. */
export function coiledSizeExists(nominalIn: number): boolean {
  return findKey(Object.keys(COILED), nominalIn) != null;
}

/* Table 9.4.2-1. Columns: up to 1 incl. · over 1 to 2 incl. · over 2 to 3 incl. · over 3 to 4 incl.
 * · over 4. Rows by type and size group. */
const LENGTH_PM: Record<string, readonly number[]> = {
  "slotted 1/16–3/4": [0.015, 0.020, 0.025, 0.030, 0.035],
  "coiled 1/32–3/8": [0.010, 0.010, 0.015, 0.025, 0.025],
  "coiled 7/16–3/4": [0.025, 0.025, 0.025, 0.025, 0.025],
};

export interface SpringLength {
  nominalIn: number;
  minIn: number;
  maxIn: number;
  plusMinusIn: number;
  /** Which row of Table 9.4.2-1 applied — named on the panel so the rule is checkable. */
  row: string;
  standard: string;
}

export function springLength(type: SpringType, basicIn: number, lengthIn: number): SpringLength | null {
  if (!isFinite(lengthIn) || lengthIn <= 0 || !isFinite(basicIn)) return null;
  let row: string;
  if (type === "slotted") {
    if (basicIn < 0.062 - 0.0006 || basicIn > 0.750 + 0.0006) return null;
    row = "slotted 1/16–3/4";
  } else {
    if (basicIn < 0.031 - 0.0006 || basicIn > 0.750 + 0.0006) return null;
    row = basicIn <= 0.375 + 0.0006 ? "coiled 1/32–3/8" : "coiled 7/16–3/4";
  }
  const col = lengthIn <= 1 ? 0 : lengthIn <= 2 ? 1 : lengthIn <= 3 ? 2 : lengthIn <= 4 ? 3 : 4;
  const pm = LENGTH_PM[row]![col]!;
  return {
    nominalIn: lengthIn, minIn: lengthIn - pm, maxIn: lengthIn + pm, plusMinusIn: pm,
    row, standard: ASME_SPRING_STANDARD,
  };
}
