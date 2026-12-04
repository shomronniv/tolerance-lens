/* ASME B18.3 socket head cap screw LENGTH tolerance — engine tests.
 *
 * The oracle is the published table itself, restated below as an independent transcription: if
 * someone later "tidies" a band edge or flips the sign convention, these fail immediately. Same
 * idea as the ISO 8734 row oracle in pinLength.test.ts.
 *
 * Two things beyond the raw cells are asserted on purpose, because they are the parts a plausible
 * refactor would silently break:
 *   - the tolerance is UNILATERAL NEGATIVE (max === nominal, always);
 *   - the untabulated cell returns null rather than a neighbour's value.
 */
import { describe, it, expect } from "vitest";
import {
  asmeB183Length, ASME_B18_3_LENGTH_STANDARD, ASME_B18_3_LENGTH_TABLE,
  asmeB1831mLength, ASME_B18_3_1M_LENGTH_STANDARD,
  asmeB1863Length, ASME_B18_6_3_LENGTH_TABLE,
} from "../src/engines/screwLength";
import { lookupInch, INCH_SIZES, inchNominal } from "../src/engines/socketcap";

/* A representative diameter from each band, chosen to sit at a band EDGE where possible —
 * edges are where an off-by-one in the comparison shows up. */
const D_BAND1 = 0.375;   // 3/8 — top of "#0 thru 3/8 incl"
const D_BAND2 = 0.75;    // 3/4 — top of "7/16 thru 3/4 incl"
const D_BAND3 = 1.5;     // 1 1/2 — top of "7/8 thru 1 1/2 incl"
const D_BAND4 = 1.75;    // over 1 1/2

/* [nominal Ø, length, expected minus] — every populated cell of the 4x4 table. */
const CELLS: ReadonlyArray<readonly [number, number, number]> = [
  [D_BAND1, 0.75, 0.03], [D_BAND1, 2, 0.04], [D_BAND1, 4, 0.06], [D_BAND1, 8, 0.12],
  [D_BAND2, 0.75, 0.03], [D_BAND2, 2, 0.06], [D_BAND2, 4, 0.08], [D_BAND2, 8, 0.12],
  [D_BAND3, 0.75, 0.05], [D_BAND3, 2, 0.10], [D_BAND3, 4, 0.14], [D_BAND3, 8, 0.20],
  /* band 4 has no "up to 1 inch" cell — see the null test below. */
  [D_BAND4, 2, 0.18], [D_BAND4, 4, 0.20], [D_BAND4, 8, 0.24],
];

describe("ASME B18.3 length — every populated cell", () => {
  for (const [dia, len, minus] of CELLS) {
    it(`Ø${dia}" x ${len}" long -> 0 to -${minus}"`, () => {
      const r = asmeB183Length(dia, len);
      expect(r).not.toBeNull();
      expect(r!.minus).toBeCloseTo(minus, 6);
      expect(r!.min).toBeCloseTo(len - minus, 6);
      expect(r!.standard).toBe(ASME_B18_3_LENGTH_STANDARD);
    });
  }

  it("covers all 15 populated cells", () => {
    expect(CELLS.length).toBe(15);
    const populated = ASME_B18_3_LENGTH_TABLE.flat().filter((v) => v != null).length;
    expect(populated).toBe(15);
  });
});

describe("the tolerance is unilateral NEGATIVE, never symmetric", () => {
  /* If this ever fails, something is rendering these screws as able to run LONG, which they
   * cannot. It is the single most consequential property in the module. */
  it("max always equals the nominal length", () => {
    for (const [dia, len] of CELLS) {
      const r = asmeB183Length(dia, len)!;
      expect(r.max).toBe(len);
    }
  });

  it("min is always below the nominal", () => {
    for (const [dia, len] of CELLS) {
      const r = asmeB183Length(dia, len)!;
      expect(r.min).toBeLessThan(len);
    }
  });
});

describe("the untabulated cell is withheld, not interpolated", () => {
  /* Confirmed blank in BOTH sources, which print the table transposed relative to each other —
   * Boltport renders it "...", Unbrako prints nothing. That is how we know the standard omits it
   * rather than our extraction dropping it. */
  it("over 1 1/2 inch diameter and 1 inch or shorter returns null", () => {
    expect(asmeB183Length(1.75, 1)).toBeNull();
    expect(asmeB183Length(2, 0.5)).toBeNull();
    expect(asmeB183Length(3.5, 1)).toBeNull();
  });

  it("does not fall back to the neighbouring length band", () => {
    /* The cell to its right is -0.18. If a fallback ever creeps in, this catches it. */
    expect(asmeB183Length(1.75, 1)).toBeNull();
    expect(asmeB183Length(1.75, 1.01)!.minus).toBeCloseTo(0.18, 6);
  });

  it("does not fall back to the diameter band above", () => {
    /* 1 1/2 x 1 inch IS tabulated, at -0.05. Just over 1 1/2 must not inherit it. */
    expect(asmeB183Length(1.5, 1)!.minus).toBeCloseTo(0.05, 6);
    expect(asmeB183Length(1.51, 1)).toBeNull();
  });
});

describe("band edges are inclusive on the upper bound", () => {
  /* "up to 1 inch" includes exactly 1"; "over 1 to 2 1/2" includes exactly 2.5". Every one of
   * these is a place an accidental `<` for `<=` would go unnoticed on ordinary inputs. */
  it("length 1.0 takes the first band, 1.01 the second", () => {
    expect(asmeB183Length(0.25, 1)!.minus).toBeCloseTo(0.03, 6);
    expect(asmeB183Length(0.25, 1.01)!.minus).toBeCloseTo(0.04, 6);
  });

  it("length 2.5 takes the second band, 2.51 the third", () => {
    expect(asmeB183Length(0.25, 2.5)!.minus).toBeCloseTo(0.04, 6);
    expect(asmeB183Length(0.25, 2.51)!.minus).toBeCloseTo(0.06, 6);
  });

  it("length 6 takes the third band, 6.01 the fourth", () => {
    expect(asmeB183Length(0.25, 6)!.minus).toBeCloseTo(0.06, 6);
    expect(asmeB183Length(0.25, 6.01)!.minus).toBeCloseTo(0.12, 6);
  });

  it("diameter 0.375 (3/8) is in band 1, 0.4375 (7/16) in band 2", () => {
    expect(asmeB183Length(0.375, 2)!.minus).toBeCloseTo(0.04, 6);
    expect(asmeB183Length(0.4375, 2)!.minus).toBeCloseTo(0.06, 6);
  });

  it("diameter 0.75 (3/4) is in band 2, 0.875 (7/8) in band 3", () => {
    expect(asmeB183Length(0.75, 2)!.minus).toBeCloseTo(0.06, 6);
    expect(asmeB183Length(0.875, 2)!.minus).toBeCloseTo(0.10, 6);
  });

  it("the top length band is open-ended — unlike ISO 8734's 100 mm ceiling", () => {
    /* ISO 8734 stops tabulating and we withhold beyond it. ASME's last row says "over 6" with
     * no upper limit, so there is nothing to withhold here. Different standards, different rule. */
    expect(asmeB183Length(0.25, 40)!.minus).toBeCloseTo(0.12, 6);
  });
});

describe("the decimal band edges really do reproduce the standard's SIZE ranges", () => {
  /* The standard states its diameter bands as size names ("#0 thru 3/8 incl"), and the engine
   * compares decimals. This asserts the translation, using socketcap's own nominals so the two
   * modules cannot drift apart. The numbered sizes are the risk — #0..#12 must all land in
   * band 1, which is the same collision class as the §0a-8 "#1 vs 1 inch" extraction bug. */
  const expectedMinusAt2Inch = (nominal: number): number =>
    nominal <= 0.375 ? 0.04 : nominal <= 0.75 ? 0.06 : nominal <= 1.5 ? 0.10 : 0.18;

  for (const size of INCH_SIZES) {
    it(`size ${size} lands in the band its name implies`, () => {
      const nominal = inchNominal(size)!;
      const r = asmeB183Length(nominal, 2);
      expect(r).not.toBeNull();
      expect(r!.minus).toBeCloseTo(expectedMinusAt2Inch(nominal), 6);
    });
  }

  it("every numbered size (#0 thru #12) is in the smallest diameter band", () => {
    const numbered = INCH_SIZES.filter((s) => s.startsWith("#"));
    expect(numbered.length).toBeGreaterThan(0);
    for (const s of numbered) {
      expect(asmeB183Length(inchNominal(s)!, 2)!.minus).toBeCloseTo(0.04, 6);
    }
  });

  it("agrees with lookupInch's nominal for a known size", () => {
    /* #10 is the live-verification SKU's size (91251A242). */
    const ten = lookupInch("#10")!;
    expect(ten.nominal).toBeCloseTo(0.19, 6);
    expect(asmeB183Length(ten.nominal, 0.5)!.minus).toBeCloseTo(0.03, 6);
  });
});

describe("structural invariants of the table — transcription checks", () => {
  /* A mistyped digit that still satisfies all of these is a much smaller class than one that
   * doesn't. Same reasoning as the socketcap invariants in MEMORY §0a-7 — and the §0a-8 lesson
   * that a two-source diff does NOT protect against a bug in your own parser, so pair it with
   * something the DATA itself must satisfy. */
  it("tolerance never shrinks as a screw gets longer", () => {
    for (const row of ASME_B18_3_LENGTH_TABLE) {
      const vals = row.filter((v): v is number => v != null);
      for (let i = 1; i < vals.length; i++) expect(vals[i]!).toBeGreaterThanOrEqual(vals[i - 1]!);
    }
  });

  it("tolerance never shrinks as a screw gets fatter", () => {
    for (let col = 0; col < 4; col++) {
      const vals = ASME_B18_3_LENGTH_TABLE
        .map((row) => row[col])
        .filter((v): v is number => v != null);
      for (let i = 1; i < vals.length; i++) expect(vals[i]!).toBeGreaterThanOrEqual(vals[i - 1]!);
    }
  });

  it("every tolerance is positive and under a quarter inch", () => {
    for (const row of ASME_B18_3_LENGTH_TABLE) {
      for (const v of row) {
        if (v == null) continue;
        expect(v).toBeGreaterThan(0);
        expect(v).toBeLessThan(0.25);
      }
    }
  });
});

describe("bad input is refused rather than guessed", () => {
  it("returns null for non-finite and non-positive values", () => {
    expect(asmeB183Length(NaN, 2)).toBeNull();
    expect(asmeB183Length(0.25, NaN)).toBeNull();
    expect(asmeB183Length(Infinity, 2)).toBeNull();
    expect(asmeB183Length(0, 2)).toBeNull();
    expect(asmeB183Length(0.25, 0)).toBeNull();
    expect(asmeB183Length(-0.25, 2)).toBeNull();
    expect(asmeB183Length(0.25, -2)).toBeNull();
  });
});

/* ── METRIC: ASME B18.3.1M ─────────────────────────────────────────────────────────────────────
 * Oracle: the published table, transcribed independently below from SOURCING_ISO4759.md §2,
 * where Unbrako (print PDF) and Boltport (HTML) agreed on 14/14 populated cells plus the blank.
 *
 * ⚠ Asserted beyond the raw cells, because these are what a plausible refactor breaks:
 *   - the tolerance is BILATERAL here (the inch table is unilateral negative) — mixing the two
 *     conventions would claim a metric screw can only run short, which is false;
 *   - the untabulated cell returns null rather than a neighbour's value;
 *   - it depends on BOTH diameter and length (the ISO rule depends on length alone).
 */
describe("ASME B18.3.1M metric length — every tabulated cell", () => {
  // [nominal Ø mm, length mm, expected ±] — one length inside each band, per diameter band.
  const CELLS: [number, number, number][] = [
    // M1.6–M10 band (probe at M5 and at the M10 edge)
    [5, 16, 0.3], [5, 50, 0.4], [5, 120, 0.7], [5, 200, 1.0], [5, 250, 2.0],
    [10, 16, 0.3], [10, 120, 0.7],
    // M12–M20 band (probe at both edges)
    [12, 16, 0.3], [12, 50, 0.4], [12, 120, 1.0], [12, 200, 1.5], [12, 250, 2.5],
    [20, 100, 1.0], [20, 300, 2.5],
    // over M20
    [24, 50, 0.7], [24, 120, 1.5], [24, 200, 2.0], [24, 250, 3.0],
  ];
  it.each(CELLS)("M%d × %d mm -> ±%f", (dia, len, pm) => {
    const r = asmeB1831mLength(dia, len)!;
    expect(r).not.toBeNull();
    expect(r.plusMinus).toBe(pm);
    expect(r.min).toBeCloseTo(len - pm, 6);
    expect(r.max).toBeCloseTo(len + pm, 6);
    expect(r.standard).toBe(ASME_B18_3_1M_LENGTH_STANDARD);
  });

  /* ⭐ CONFIRMED BLANK IN BOTH SOURCES, with different glyphs (Unbrako "–", Boltport "...") —
   * so it is the standard omitting the combination, not an extraction loss. Never interpolate. */
  it("the one untabulated cell (over M20, ≤16 mm) returns null", () => {
    expect(asmeB1831mLength(24, 16)).toBeNull();
    expect(asmeB1831mLength(30, 10)).toBeNull();
    // ...and its neighbours are populated, so null is not a range failure.
    expect(asmeB1831mLength(24, 20)).not.toBeNull();
    expect(asmeB1831mLength(20, 16)).not.toBeNull();
  });

  it("band edges are inclusive on the lower band, both axes", () => {
    expect(asmeB1831mLength(10, 100)!.plusMinus).toBe(0.7);   // M10 is in band 1
    expect(asmeB1831mLength(12, 100)!.plusMinus).toBe(1.0);   // M12 starts band 2
    expect(asmeB1831mLength(20, 100)!.plusMinus).toBe(1.0);   // M20 is in band 2
    expect(asmeB1831mLength(22, 100)!.plusMinus).toBe(1.5);   // over M20
    expect(asmeB1831mLength(5, 16)!.plusMinus).toBe(0.3);     // 16 closes band 1
    expect(asmeB1831mLength(5, 17)!.plusMinus).toBe(0.4);
  });

  /* ⚠ THE SIGN CONVENTION IS THE OPPOSITE OF THE INCH TABLE IN THIS SAME MODULE. */
  it("is BILATERAL — max is above nominal, unlike the inch table", () => {
    const m = asmeB1831mLength(5, 30)!;
    expect(m.max).toBeGreaterThan(m.nominal);
    expect(m.nominal - m.min).toBeCloseTo(m.max - m.nominal, 9);
    const inch = asmeB183Length(0.19, 0.5)!;
    expect(inch.max).toBe(inch.nominal);   // unilateral negative, unchanged
  });

  it("depends on DIAMETER as well as length — unlike the ISO js15 rule", () => {
    // Same length, different diameter band => different tolerance. If this ever stops being
    // true, someone has collapsed the metric table onto the length-only ISO rule.
    expect(asmeB1831mLength(5, 100)!.plusMinus).not.toBe(asmeB1831mLength(12, 100)!.plusMinus);
    expect(asmeB1831mLength.length).toBe(2);
  });

  it("rejects non-positive and non-finite input", () => {
    expect(asmeB1831mLength(0, 30)).toBeNull();
    expect(asmeB1831mLength(5, 0)).toBeNull();
    expect(asmeB1831mLength(NaN, 30)).toBeNull();
    expect(asmeB1831mLength(5, Infinity)).toBeNull();
  });
});

/* ASME B18.6.3 machine-screw length (session 39) — amesweb General Data + B18.6.3-2010 para. 3.4. */
describe("asmeB1863Length", () => {
  it("every populated cell, both sources", () => {
    expect(ASME_B18_6_3_LENGTH_TABLE).toEqual([
      [0.01, 0.02, null, null],
      [0.02, 0.03, 0.06, 0.09],
      [0.03, 0.03, 0.06, 0.09],
    ]);
  });
  it("size groups land on the standard's edges: #00 | #0 … #12 | 1/4 … 3/4", () => {
    expect(asmeB1863Length(0.047, 0.25)!.minus).toBe(0.01);   // #00
    expect(asmeB1863Length(0.06, 0.25)!.minus).toBe(0.02);    // #0
    expect(asmeB1863Length(0.216, 0.25)!.minus).toBe(0.02);   // #12
    expect(asmeB1863Length(0.25, 0.25)!.minus).toBe(0.03);    // 1/4
    expect(asmeB1863Length(0.75, 3)!.minus).toBe(0.09);       // 3/4
    expect(asmeB1863Length(0.875, 1)).toBeNull();             // beyond the table
  });
  it("length bands are inclusive at the top: 1/2, 1, 2", () => {
    expect(asmeB1863Length(0.138, 0.5)!.minus).toBe(0.02);
    expect(asmeB1863Length(0.138, 0.5625)!.minus).toBe(0.03);
    expect(asmeB1863Length(0.138, 2)!.minus).toBe(0.06);
    expect(asmeB1863Length(0.138, 2.25)!.minus).toBe(0.09);
  });
  it("unilateral: max is the nominal", () => {
    const r = asmeB1863Length(0.138, 0.375)!;
    expect(r.max).toBe(0.375);
    expect(r.min).toBeCloseTo(0.355, 9);
  });
  it("the two blanks (#0000–#00 over 1 in.) return null, not a neighbour", () => {
    expect(asmeB1863Length(0.034, 1.5)).toBeNull();
    expect(asmeB1863Length(0.021, 3)).toBeNull();
  });
});
