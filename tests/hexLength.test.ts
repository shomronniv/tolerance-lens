/* HEX BOLT / HEX CAP SCREW length tolerance — engine tests.
 *
 * Covers the two halves of the hex family's length row, which shipped together in v0.9.0:
 *   - INCH   ASME B18.2.1 Table 5 (bolts) and Table 13 (screws)
 *   - METRIC ISO 4014 / ISO 4017 -> ISO 4759-1 -> js15 (grade A) / js17 (grade B)
 *
 * ⭐ THE INCH ORACLE IS DELIBERATELY TRANSPOSED. The engine stores those tables as
 * [diameter band][length band]; the standard prints them the other way round, with length down the
 * side and size across the top. The cells below are restated in the STANDARD's orientation, so a
 * transcription that drifted while being transposed into the engine fails here. Same reasoning the
 * screwLength.ts header gives for trusting its two inch sources: agreement across a transposition
 * is much stronger evidence than agreement within a shared layout.
 */
import { describe, it, expect } from "vitest";
import {
  asmeB1821Length, asmeB1831mLength,
  ASME_B18_2_1_BOLT_LENGTH_STANDARD, ASME_B18_2_1_SCREW_LENGTH_STANDARD,
  ISO_4759_1_LENGTH_CLASS,
} from "../src/engines/screwLength";
import { compute } from "../src/engines/iso286";

/* A representative diameter from each of the six size columns, at the band's TOP EDGE where the
 * band is closed — edges are where an off-by-one in the comparison shows up. */
const HD = [0.375, 0.5, 0.75, 1.0, 1.5, 1.75];
/* A representative length from each of the five rows. */
const HL = [0.75, 2, 3, 5, 8];

type Cell = readonly [number, number] | null;

/* Table 5 — BOLTS, in the standard's own orientation: [length row][size column] -> [plus, minus] */
const BOLT_ROWS: ReadonlyArray<ReadonlyArray<Cell>> = [
  /* up to 1"   */ [[0.02, 0.03], [0.02, 0.03], [0.02, 0.03], null, null, null],
  /* 1 – 2 1/2" */ [[0.02, 0.04], [0.04, 0.06], [0.06, 0.08], [0.08, 0.10], [0.12, 0.12], [0.18, 0.18]],
  /* 2 1/2 – 4" */ [[0.04, 0.06], [0.06, 0.08], [0.08, 0.10], [0.10, 0.14], [0.16, 0.16], [0.20, 0.20]],
  /* 4 – 6"     */ [[0.06, 0.10], [0.08, 0.10], [0.10, 0.10], [0.12, 0.16], [0.18, 0.18], [0.22, 0.22]],
  /* over 6"    */ [[0.10, 0.18], [0.12, 0.18], [0.14, 0.18], [0.16, 0.20], [0.22, 0.22], [0.24, 0.24]],
];

/* Table 13 — SCREWS. Every upper deviation is +0.00; the lowers match Table 5. */
const SCREW_ROWS: ReadonlyArray<ReadonlyArray<Cell>> = [
  /* up to 1"   */ [[0, 0.03], [0, 0.03], [0, 0.03], null, null, null],
  /* 1 – 2 1/2" */ [[0, 0.04], [0, 0.06], [0, 0.08], [0, 0.10], [0, 0.12], [0, 0.18]],
  /* 2 1/2 – 4" */ [[0, 0.06], [0, 0.08], [0, 0.10], [0, 0.14], [0, 0.16], [0, 0.20]],
  /* 4 – 6"     */ [[0, 0.10], [0, 0.10], [0, 0.10], [0, 0.16], [0, 0.18], [0, 0.22]],
  /* over 6"    */ [[0, 0.18], [0, 0.18], [0, 0.18], [0, 0.20], [0, 0.22], [0, 0.24]],
];

describe("ASME B18.2.1 length — every cell of both tables", () => {
  for (const [product, rows] of [
    ["hex-bolt", BOLT_ROWS], ["hex-cap-screw", SCREW_ROWS],
  ] as const) {
    for (let li = 0; li < rows.length; li++) {
      for (let di = 0; di < rows[li]!.length; di++) {
        const cell = rows[li]![di]!;
        const dia = HD[di]!, len = HL[li]!;
        if (cell == null) {
          it(`${product} d${dia}" x ${len}" is NOT tabulated -> null`, () => {
            expect(asmeB1821Length(product, dia, len)).toBeNull();
          });
          continue;
        }
        const [plus, minus] = cell;
        it(`${product} d${dia}" x ${len}" -> +${plus} / -${minus}"`, () => {
          const r = asmeB1821Length(product, dia, len);
          expect(r).not.toBeNull();
          expect(r!.plus).toBeCloseTo(plus, 6);
          expect(r!.minus).toBeCloseTo(minus, 6);
          expect(r!.max).toBeCloseTo(len + plus, 6);
          expect(r!.min).toBeCloseTo(len - minus, 6);
        });
      }
    }
  }
});

describe("ASME B18.2.1 length — Trap 1 in the length dimension", () => {
  /* THE REASON THE PANEL MUST RESOLVE THE PRODUCT BEFORE CALLING THIS.
   * A bolt may run long; a cap screw may not. If this ever stops being true, someone has merged
   * the two tables and the panel is now free to show a bolt's permitted overlength on a screw. */
  it("bolts may run LONG, cap screws never may", () => {
    for (const dia of HD) {
      for (const len of HL) {
        const b = asmeB1821Length("hex-bolt", dia, len);
        const s = asmeB1821Length("hex-cap-screw", dia, len);
        if (!b || !s) { expect(b).toBeNull(); expect(s).toBeNull(); continue; }
        expect(s.plus).toBe(0);
        expect(s.max).toBe(s.nominal);
        expect(b.plus).toBeGreaterThan(0);
        expect(b.max).toBeGreaterThan(b.nominal);
      }
    }
  });

  /* THE RELATIONSHIP IS ASSERTED, NOT EXPRESSED AS CODE SHARING — the ISO 2338 / ISO 8734
   * decision repeated. The two tables happen to share their lower deviations today. Encoding that
   * as a derivation would mean a future edition changing one silently changes the other; encoding
   * it as a test means the change shows up here as a failure, which is the point. */
  it("shares LOWER deviations between the two tables — a fact, not a derivation", () => {
    for (const dia of HD) {
      for (const len of HL) {
        const b = asmeB1821Length("hex-bolt", dia, len);
        const s = asmeB1821Length("hex-cap-screw", dia, len);
        if (!b || !s) continue;
        expect(s.minus).toBeCloseTo(b.minus, 9);
      }
    }
  });

  it("names each table as its own source", () => {
    expect(asmeB1821Length("hex-bolt", 0.5, 2)!.standard)
      .toBe(ASME_B18_2_1_BOLT_LENGTH_STANDARD);
    expect(asmeB1821Length("hex-cap-screw", 0.5, 2)!.standard)
      .toBe(ASME_B18_2_1_SCREW_LENGTH_STANDARD);
    expect(ASME_B18_2_1_BOLT_LENGTH_STANDARD).not.toBe(ASME_B18_2_1_SCREW_LENGTH_STANDARD);
  });

  /* NEGATIVE CONTROL — routing a bolt through the screw table must give a DIFFERENT answer.
   * If this ever passes trivially, the two tables are interchangeable and Trap 1 is back. */
  it("negative control: the two products are not interchangeable", () => {
    const asBolt = asmeB1821Length("hex-bolt", 0.5, 2)!;
    const asScrew = asmeB1821Length("hex-cap-screw", 0.5, 2)!;
    expect(asBolt.max).not.toBeCloseTo(asScrew.max, 6);
  });
});

describe("ASME B18.2.1 length — the 1/4 inch floor", () => {
  /* THE GUARD THAT ASME B18.3 DOES NOT NEED, and the reason it is easy to omit. B18.3's smallest
   * band is "#0 thru 3/8" and covers every size it can be asked about, so its band lookup needs no
   * floor. B18.2.1's smallest column is 1/4" and the standard tabulates NOTHING below it — without
   * the floor a #10 lands in the 1/4-3/8 band and gets a confident, wrong number. These are the
   * numbered sizes McMaster actually sells. */
  for (const [label, dia] of [["#6", 0.138], ["#8", 0.164], ["#10", 0.19], ["#12", 0.216]] as const) {
    it(`${label} (d${dia}") is below the standard's floor -> null`, () => {
      expect(asmeB1821Length("hex-bolt", dia, 2)).toBeNull();
      expect(asmeB1821Length("hex-cap-screw", dia, 2)).toBeNull();
    });
  }

  it("1/4 inch itself IS tabulated — the floor is inclusive", () => {
    expect(asmeB1821Length("hex-cap-screw", 0.25, 2)).not.toBeNull();
    // A decimal arriving fractionally under 1/4 from a page field still enters.
    expect(asmeB1821Length("hex-cap-screw", 0.2499999999, 2)).not.toBeNull();
  });

  it("rejects non-positive and non-finite input", () => {
    expect(asmeB1821Length("hex-bolt", 0, 2)).toBeNull();
    expect(asmeB1821Length("hex-bolt", 0.5, 0)).toBeNull();
    expect(asmeB1821Length("hex-bolt", NaN, 2)).toBeNull();
    expect(asmeB1821Length("hex-bolt", 0.5, Infinity)).toBeNull();
  });
});

describe("ISO 4759-1 metric hex length — js15 / js17 off the shipped ISO 286 engine", () => {
  it("maps product grade to the ISO 286 class, and the two differ", () => {
    expect(ISO_4759_1_LENGTH_CLASS.A).toBe("js15");
    expect(ISO_4759_1_LENGTH_CLASS.B).toBe("js17");
  });

  /* SOURCING_ISO4759.md §3 — the standard's own clause 3.1.4.4, computed here FROM THE ENGINE so
   * the sourcing doc and the shipped numbers cannot drift apart. */
  const JS15: ReadonlyArray<readonly [number, number]> = [
    [3, 0.20], [6, 0.24], [10, 0.29], [18, 0.35], [30, 0.42],
    [50, 0.50], [80, 0.60], [120, 0.70], [180, 0.80],
  ];
  for (const [l, pm] of JS15) {
    it(`grade A, l=${l} mm -> +/-${pm} mm`, () => {
      const r = compute(l, ISO_4759_1_LENGTH_CLASS.A);
      expect(r.upper_mm - l).toBeCloseTo(pm, 6);
      expect(l - r.lower_mm).toBeCloseTo(pm, 6);
    });
  }

  /* MEMORY §0a-25 — Westfield's ISO 4017 sheet, "Table 3 Shank Length Tolerance", grade B column. */
  const JS17: ReadonlyArray<readonly [number, number]> = [
    [30, 1.05], [50, 1.25], [80, 1.50], [120, 1.75], [180, 2.00],
  ];
  for (const [l, pm] of JS17) {
    it(`grade B, l=${l} mm -> +/-${pm} mm`, () => {
      const r = compute(l, ISO_4759_1_LENGTH_CLASS.B);
      expect(r.upper_mm - l).toBeCloseTo(pm, 6);
    });
  }

  /* THE GRADE GATE IS NOT COSMETIC — it is why the panel refuses to guess when the page gives no
   * length. Grade A is much the tighter of the two, so defaulting to it would understate the
   * permitted variation, which is the direction that matters. */
  it("grade B is far looser than grade A — guessing A would understate the variation", () => {
    for (const l of [30, 50, 80, 120]) {
      const a = compute(l, "js15").upper_mm - l;
      const b = compute(l, "js17").upper_mm - l;
      expect(b).toBeGreaterThan(a * 2);
    }
  });

  /* NEGATIVE CONTROL — the ISO rule is keyed on LENGTH ALONE, the ASME metric rule on diameter
   * AND length. Guards against someone "unifying" the two into one lookup. */
  it("negative control: the ISO rule depends on length alone, ASME's does not", () => {
    expect(compute(50, "js15").upper_mm - 50).toBeCloseTo(0.50, 6);
    expect(asmeB1831mLength(5, 50)!.plusMinus).not.toBeCloseTo(0.50, 6);
    // Same length, different diameter => ASME moves, ISO cannot.
    expect(asmeB1831mLength(5, 100)!.plusMinus)
      .not.toBe(asmeB1831mLength(12, 100)!.plusMinus);
  });
});
