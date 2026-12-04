/* ISO 8734 length tolerance — engine tests.
 *
 * The oracle here is the standard's OWN table (EN ISO 8734 : 1997, Seite 3, "Tabelle 1: Maße"),
 * transcribed row for row below and independently confirmed against fasteners.eu. Same idea as
 * the DIN 6325 sourcing oracle in engines.test.ts: if someone later "simplifies" the band
 * boundaries, these rows fail immediately.
 *
 * ⚠ fasteners.eu's l=65 row prints max 66,75. That is a typo on their site — the standard says
 * 65,75, and every other row in that band is ±0,75. The table below follows the standard.
 */
import { describe, it, expect } from "vitest";
import {
  iso8734Length, ISO8734_MIN_LENGTH, ISO8734_MAX_LENGTH,
  iso8750Length, ISO8750_MIN_LENGTH, ISO8750_MAX_LENGTH,
  iso2338Length, ISO2338_MIN_LENGTH, ISO2338_MAX_LENGTH, ISO8751_MIN_LENGTH,
  asmeB1882Length, ASME_B1882_LENGTH_PM_IN,
  asmeB1882GroovedLength, ASME_B1882_GROOVED_LENGTH_PM_IN,
  ASME_B1882_THEAD_COTTER_LENGTH_PM_IN,
  milP21143Length, milP21143Identity, MIL21143_2_LENGTH_TOL_IN, MIL_P_21143_2_STANDARD,
} from "../src/engines/pinLength";

/* [nominal, min, max] exactly as tabulated. */
const TABLE: ReadonlyArray<readonly [number, number, number]> = [
  [3, 2.75, 3.25], [4, 3.75, 4.25], [5, 4.75, 5.25], [6, 5.75, 6.25],
  [8, 7.75, 8.25], [10, 9.75, 10.25],
  [12, 11.5, 12.5], [14, 13.5, 14.5], [16, 15.5, 16.5], [18, 17.5, 18.5],
  [20, 19.5, 20.5], [22, 21.5, 22.5], [24, 23.5, 24.5], [26, 25.5, 26.5],
  [28, 27.5, 28.5], [30, 29.5, 30.5], [32, 31.5, 32.5], [35, 34.5, 35.5],
  [40, 39.5, 40.5], [45, 44.5, 45.5], [50, 49.5, 50.5],
  [55, 54.25, 55.75], [60, 59.25, 60.75], [65, 64.25, 65.75], [70, 69.25, 70.75],
  [75, 74.25, 75.75], [80, 79.25, 80.75], [85, 84.25, 85.75], [90, 89.25, 90.75],
  [95, 94.25, 95.75], [100, 99.25, 100.75],
];

describe("ISO 8734 length — every tabulated row", () => {
  for (const [nominal, min, max] of TABLE) {
    it("l = " + nominal + " mm -> " + min + "/" + max, () => {
      const r = iso8734Length(nominal);
      expect(r).not.toBeNull();
      expect(r!.min).toBeCloseTo(min, 6);
      expect(r!.max).toBeCloseTo(max, 6);
    });
  }
});

describe("ISO 8734 length — shape of the rule", () => {
  it("is symmetric about nominal on every row", () => {
    for (const [nominal] of TABLE) {
      const r = iso8734Length(nominal)!;
      expect(nominal - r.min).toBeCloseTo(r.max - nominal, 9);
    }
  });

  it("uses exactly the three published bands", () => {
    const bands = new Set(TABLE.map(([n]) => iso8734Length(n)!.plusMinus));
    expect([...bands].sort((a, b) => a - b)).toEqual([0.25, 0.5, 0.75]);
  });

  it("depends only on LENGTH — there is no diameter argument to pass", () => {
    // Guards the shape of the API, not just its values: ISO 8734 tolerances the length
    // independently of pin diameter, unlike the m6/h8 diameter field.
    expect(iso8734Length.length).toBe(1);
  });

  it("steps at 10->12 and 50->55, not somewhere in between", () => {
    expect(iso8734Length(10)!.plusMinus).toBe(0.25);
    expect(iso8734Length(12)!.plusMinus).toBe(0.5);
    expect(iso8734Length(50)!.plusMinus).toBe(0.5);
    expect(iso8734Length(55)!.plusMinus).toBe(0.75);
  });

  it("bands an untabulated intermediate length by range", () => {
    // The rule is a range rule ("bis Länge 10 ... bis Länge 50 ... darüber"), so a length that
    // isn't a tabulated row still resolves.
    expect(iso8734Length(7)!.plusMinus).toBe(0.25);
    expect(iso8734Length(33)!.plusMinus).toBe(0.5);
  });
});

describe("ISO 8734 length — refuses to extrapolate", () => {
  it("returns null above the tabulated 100 mm", () => {
    expect(iso8734Length(ISO8734_MAX_LENGTH)).not.toBeNull();
    expect(iso8734Length(101)).toBeNull();
    expect(iso8734Length(120)).toBeNull();
  });

  it("returns null below the tabulated 3 mm", () => {
    expect(iso8734Length(ISO8734_MIN_LENGTH)).not.toBeNull();
    expect(iso8734Length(2.5)).toBeNull();
    expect(iso8734Length(0)).toBeNull();
  });

  it("returns null on non-finite input", () => {
    expect(iso8734Length(NaN)).toBeNull();
    expect(iso8734Length(Infinity)).toBeNull();
  });
});

/* ⭐ THE CORRECTION, ASSERTED PERMANENTLY.
 * js14 is DIN 6325's length rule and is the value ISO 8734 shipped with by mistake until
 * 2026-08-02. It is TIGHTER than the real ISO band everywhere, which is why the bug was
 * dangerous rather than merely wrong — a too-tight limit rejects conforming stock. */
describe("ISO 8734 is NOT js14", () => {
  // js14 = ±IT14/2. IT14 at these lengths: 30-50mm -> 620 µm, 18-30mm -> 520 µm.
  const JS14 = [
    { l: 20, js14: 0.26 },
    { l: 50, js14: 0.31 },
  ];

  for (const { l, js14 } of JS14) {
    it("at l = " + l + " mm the ISO band is WIDER than js14 (±" + js14 + ")", () => {
      const r = iso8734Length(l)!;
      expect(r.plusMinus).toBeGreaterThan(js14);
    });
  }

  it("never coincides with js14 on a tabulated row", () => {
    // If a future refactor routes ISO 8734 back through compute(l, "js14"), the band values
    // stop being flat within each range — this catches that.
    const inBand12to50 = TABLE.filter(([n]) => n >= 12 && n <= 50);
    const widths = new Set(inBand12to50.map(([n]) => iso8734Length(n)!.plusMinus));
    expect(widths.size).toBe(1);   // js14 would widen with length; the ISO band does not
  });
});

/* ── COILED spring-pin length (ISO 8750 / 8748) ────────────────────────────────────────────────
 * Oracle: SPIROL's own sheet (the company that invented the coiled pin), hosted by Intafast —
 * "1 – 10 mm long ± 0.25 | 12 – 50 mm long ± 0.50 | Over 50 mm long ± 0.75" — cross-checked
 * against the amironic SEP catalogue, which prints the identical three values.
 */
describe("ISO 8750 coiled spring-pin length", () => {
  it("91612A221's actual case: 8 mm long -> 7.75-8.25 (±0.25)", () => {
    const r = iso8750Length(8)!;
    expect(r.plusMinus).toBe(0.25);
    expect(r.min).toBeCloseTo(7.75, 6);
    expect(r.max).toBeCloseTo(8.25, 6);
  });

  const BANDS: [number, number][] = [
    [1, 0.25], [4, 0.25], [10, 0.25],       // "1 - 10 mm long"
    [12, 0.5], [30, 0.5], [50, 0.5],        // "12 - 50 mm long"
    [55, 0.75], [100, 0.75], [180, 0.75],   // "Over 50 mm long"
  ];
  it.each(BANDS)("l = %d mm -> ±%f", (l, pm) => {
    expect(iso8750Length(l)!.plusMinus).toBe(pm);
  });

  /* ⚠ The band edges are the whole point of the table — an off-by-one here silently mis-sizes
   * every pin at a boundary, and both boundaries sit on a STOCKED length (10 and 50). */
  it("boundaries are inclusive on the lower band, per both sources", () => {
    expect(iso8750Length(10)!.plusMinus).toBe(0.25);
    expect(iso8750Length(12)!.plusMinus).toBe(0.5);
    expect(iso8750Length(50)!.plusMinus).toBe(0.5);
    expect(iso8750Length(55)!.plusMinus).toBe(0.75);
  });

  it("returns null outside the sourced range rather than extrapolating", () => {
    expect(iso8750Length(ISO8750_MIN_LENGTH - 0.5)).toBeNull();
    expect(iso8750Length(ISO8750_MAX_LENGTH + 1)).toBeNull();
    expect(iso8750Length(NaN)).toBeNull();
  });

  /* ⭐ THE COILED BAND AND THE ISO 8734 DOWEL BAND ARE NUMERICALLY IDENTICAL where they overlap.
   * That is real and double-sourced on both sides, but it is also exactly the coincidence that
   * invites a future "simplification" merging the two engines. They are DIFFERENT STANDARDS for
   * DIFFERENT PARTS with different ranges — ISO 8734 stops at 100 mm and starts at 3, ISO 8750
   * runs 1-180 — and §0a-6 is the record of what assuming two pin standards agree on length
   * actually costs. This test exists to make the merge fail loudly. */
  it("is NOT interchangeable with the ISO 8734 dowel band at the range edges", () => {
    expect(iso8734Length(150)).toBeNull();        // dowel band stops at 100
    expect(iso8750Length(150)).not.toBeNull();    // coiled band runs to 180
    expect(iso8734Length(2)).toBeNull();          // dowel band starts at 3
    expect(iso8750Length(2)).not.toBeNull();      // coiled band starts at 1
  });

  it("is symmetric, and the half-width is flat within a band", () => {
    for (const l of [12, 20, 35, 50]) {
      const r = iso8750Length(l)!;
      expect(r.max - r.nominal).toBeCloseTo(r.nominal - r.min, 6);
      expect(r.plusMinus).toBe(0.5);
    }
  });
});

/* ⭐ fasteners.eu publishes the coiled length rule as a per-ROW table rather than as three bands,
 * on BOTH its ISO 8750 and its ISO 8748 pages. A row table is a different SHAPE of evidence from a
 * band statement — it cannot agree by accident, and it pins each boundary individually. These rows
 * are transcribed from that table and are the reason the max length moved 180 -> 200.
 * ⚠ Note l=65 -> 64.25/65.75 here. fasteners.eu's ISO 8734 page prints 66,75 at that same row —
 * a typo recorded in this module's ISO 8734 provenance. The coiled pages do NOT carry it, which is
 * positive evidence the two tables were transcribed separately rather than copied. */
describe("ISO 8750/8748 coiled length — fasteners.eu row oracle", () => {
  const ROWS: ReadonlyArray<readonly [number, number, number]> = [
    [4, 3.75, 4.25], [5, 4.75, 5.25], [6, 5.75, 6.25], [8, 7.75, 8.25], [10, 9.75, 10.25],
    [12, 11.5, 12.5], [20, 19.5, 20.5], [32, 31.5, 32.5], [35, 34.5, 35.5], [50, 49.5, 50.5],
    [55, 54.25, 55.75], [65, 64.25, 65.75], [100, 99.25, 100.75], [120, 119.25, 120.75],
    [180, 179.25, 180.75], [200, 199.25, 200.75],
  ];
  it.each(ROWS)("l = %d mm -> %f / %f", (l, min, max) => {
    const r = iso8750Length(l)!;
    expect(r).not.toBeNull();
    expect(r.min).toBeCloseTo(min, 6);
    expect(r.max).toBeCloseTo(max, 6);
  });

  it("l = 200 is the last tabulated row; 201 is null", () => {
    expect(iso8750Length(200)).not.toBeNull();
    expect(iso8750Length(201)).toBeNull();
    expect(iso8750Length(250)).toBeNull();
  });
});

/* ────────────────────────────────────────────────────────────────────────────────────────────
 * ⭐ SESSION 11 (§0a-19) — ISO 2338 resolved, and the coiled length made per-duty.
 * ──────────────────────────────────────────────────────────────────────────────────────────── */
describe("⭐ ISO 2338 length — from the standard's own Table 1", () => {
  /* Spot values read off ISO 2338:1997 Table 1 itself. If one fails, the TABLE is wrong. */
  it("matches Table 1 at the band boundaries", () => {
    expect(iso2338Length(2)!.plusMinus).toBe(0.25);    // 1,75 / 2,25 — the shortest row
    expect(iso2338Length(10)!.plusMinus).toBe(0.25);   // 9,75 / 10,25
    expect(iso2338Length(12)!.plusMinus).toBe(0.5);    // 11,5 / 12,5
    expect(iso2338Length(50)!.plusMinus).toBe(0.5);    // 49,5 / 50,5
    expect(iso2338Length(55)!.plusMinus).toBe(0.75);   // 54,25 / 55,75
    expect(iso2338Length(200)!.plusMinus).toBe(0.75);  // 199,25 / 200,75 — the longest row
  });

  it("is symmetric about nominal, as every row of Table 1 is", () => {
    for (const l of [2, 4, 10, 12, 30, 50, 55, 100, 140, 200]) {
      const r = iso2338Length(l)!;
      expect(r.max - l).toBeCloseTo(l - r.min, 10);
      expect(r.nominal).toBe(l);
    }
  });

  it("withholds outside the tabulated 2–200 mm range", () => {
    expect(iso2338Length(1.5)).toBeNull();
    expect(iso2338Length(201)).toBeNull();
    expect(iso2338Length(NaN)).toBeNull();
  });

  /* 🔴🔴 THE REASON THIS IS A SEPARATE FUNCTION. The band VALUES match ISO 8734's exactly, so the
   * temptation to reuse it is real — but the DOMAINS differ, and reusing it would silently
   * withhold at l=2 and across l=120–200. This test is the guard on that. */
  it("🔴 covers lengths ISO 8734 does NOT — the domains differ even though the bands match", () => {
    expect(iso8734Length(2)).toBeNull();               // 8734 starts at 3
    expect(iso2338Length(2)).not.toBeNull();           // 2338 tabulates l=2
    expect(iso8734Length(150)).toBeNull();             // 8734 stops at 100
    expect(iso2338Length(150)).not.toBeNull();         // 2338 tabulates to 200
    // ...and where both apply they agree, which is why the mix-up would be invisible.
    expect(iso2338Length(30)!.plusMinus).toBe(iso8734Length(30)!.plusMinus);
  });

  it("names ISO 2338, never ISO 8734", () => {
    expect(iso2338Length(30)!.standard).toContain("ISO 2338");
    expect(iso2338Length(30)!.standard).not.toContain("8734");
  });
});

describe("⭐ coiled length is per-duty, not per-category", () => {
  /* ⚠ N1 (§0a-12): the buyer reads the standard their page cites, so the attribution must name
   * exactly that one — not a slash-list of all three duties. */
  it("attributes each duty to its OWN standard", () => {
    expect(iso8750Length(8, "standard")!.standard).toContain("ISO 8750");
    expect(iso8750Length(8, "heavy")!.standard).toContain("ISO 8748");
    expect(iso8750Length(8, "light")!.standard).toContain("ISO 8751");
    for (const d of ["standard", "heavy", "light"] as const) {
      const s = iso8750Length(8, d)!.standard;
      expect(s.match(/ISO \d{4}/g)!.length, `${d} names more than one standard`).toBe(1);
    }
  });

  it("all three duties share the same sourced band values", () => {
    for (const d of ["standard", "heavy", "light"] as const) {
      expect(iso8750Length(10, d)!.plusMinus).toBe(0.25);
      expect(iso8750Length(50, d)!.plusMinus).toBe(0.5);
      expect(iso8750Length(200, d)!.plusMinus).toBe(0.75);
    }
  });

  /* ⚠ LIGHT has its own floor — 4 mm, where standard and heavy reach 1 mm. Borrowing a bound
   * across duties is precisely the shortcut §0a-6 shipped a wrong number for. */
  it("⚠ light duty stops at its own 4 mm floor", () => {
    expect(iso8750Length(3, "light")).toBeNull();
    expect(iso8750Length(4, "light")).not.toBeNull();
    expect(iso8750Length(3, "standard")).not.toBeNull();   // standard does reach down here
    expect(iso8750Length(3, "heavy")).not.toBeNull();
  });

  /* ⚠ SPIROL prints N/A in the `L ≤ 10` row for ø12–20 on standard and heavy — that combination
   * is not tabulated, so it is withheld rather than reported as ±0.25. Light never reaches ø12. */
  it("⚠ withholds the ø12–20 short-length cell SPIROL marks N/A", () => {
    expect(iso8750Length(8, "standard", 12)).toBeNull();
    expect(iso8750Length(8, "heavy", 20)).toBeNull();
    expect(iso8750Length(8, "standard", 10)).not.toBeNull();   // below ø12, tabulated
    expect(iso8750Length(12, "standard", 12)).not.toBeNull();  // above L=10, tabulated
    expect(iso8750Length(8, "standard")).not.toBeNull();       // diameter unknown -> unchanged
  });
});

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * ASME B18.8.2 — the INCH dowel length, double-sourced 2026-08-09 (session 16).
 *
 * The last unsourced dimension in McMaster's dowel-pin leaf, and the one that mattered most there:
 * McMaster prints no length tolerance on ANY of that category's 270 rows, and 116 cite B18.8.2.
 * Sources and the scope check live in the module's header comment.
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */
describe("asmeB1882Length — a flat ±0.010 in, inch-native", () => {
  it("is symmetric ±0.010 in, in INCHES not millimetres", () => {
    const r = asmeB1882Length(0.375)!;
    expect(r.plusMinusIn).toBe(0.01);
    expect(r.minIn).toBeCloseTo(0.365, 10);
    expect(r.maxIn).toBeCloseTo(0.385, 10);
    expect(r.standard).toBe("ASME B18.8.2 (length)");
  });

  /* ⭐ THE DEFINING PROPERTY, and the reason there is no table: source 2 states the tolerance for
   * "all sizes and lengths". Unlike every other rule in this module it varies with NOTHING. */
  it("does not vary with length — a 1/8\" pin and a 10\" pin get the same band", () => {
    for (const l of [0.125, 0.25, 1, 2.5, 6, 10, 40]) {
      expect(asmeB1882Length(l)!.plusMinusIn, `at ${l}"`).toBe(0.01);
    }
  });

  /* ⚠ NO upper/lower RANGE CHECK, deliberately — see the module header. Every other function here
   * returns null outside a tabulated range because its sources tabulate ROWS; this source states a
   * SCOPE. Inventing a bound would be the mirror image of extrapolating one. */
  it("has no tabulated range to fall outside of", () => {
    expect(asmeB1882Length(0.0625)).not.toBeNull();
    expect(asmeB1882Length(100)).not.toBeNull();
  });

  it("rejects what is not a length at all", () => {
    expect(asmeB1882Length(0)).toBeNull();
    expect(asmeB1882Length(-1)).toBeNull();
    expect(asmeB1882Length(NaN)).toBeNull();
    expect(asmeB1882Length(Infinity)).toBeNull();
  });

  /* ⚠ It must NOT be reachable through the millimetre helpers: the inch rule and the metric rules
   * are different standards, and this module's whole history (§0a-6) is what happens when two pin
   * standards are assumed to share a length rule. Separate function, separate unit, separate type. */
  it("is not the metric band in disguise — 0.010 in is 0.254 mm, which no metric band equals", () => {
    expect(ASME_B1882_LENGTH_PM_IN * 25.4).toBeCloseTo(0.254, 10);
    for (const band of [0.25, 0.5, 0.75]) expect(ASME_B1882_LENGTH_PM_IN * 25.4).not.toBe(band);
  });
});

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * ⭐⭐⭐ THE STANDARD ITSELF — ASME B18.8.2-2020, supplied by Niv 2026-08-09.
 *
 * The shipped ±0.010" was double-sourced from two secondary publishers, with an explicit caveat
 * that its SCOPE across B18.8.2's three dowel products rested on those sources agreeing. The
 * document settles it: each product states the tolerance in its own clause.
 *
 * ⛔ The standard's TEXT is not reproduced here and the PDF is not committed — only the values are
 * asserted, which is the same posture `MEMORY.md` §8 takes for every other standard in this project.
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */
describe("ASME B18.8.2-2020 — verified against the standard, not a transcription of it", () => {
  /* §4.3.2 hardened ground machine · §5.3.2 hardened ground production · §6.3.2 unhardened ground.
   * ⚠ §4.3.2 prints "±0.01 in." and the other two "±0.010 in." — the same number, typeset
   * differently. That is also why amesweb's transcription reads "±0.01"; it was faithful. */
  it("all THREE dowel products carry the same flat ±0.010 in", () => {
    expect(ASME_B1882_LENGTH_PM_IN).toBe(0.01);
    // One rule, so one function serves all three — which is only legitimate now that each clause
    // has been read. Before the PDF this was an inference; it is now a citation.
    expect(asmeB1882Length(1)!.plusMinusIn).toBe(0.01);
  });

  /* ⚠⚠ THE TRAP, PROVEN INSIDE THE SAME DOCUMENT. Table 9.4.2-1 gives SPRING pins a tolerance that
   * varies with both pin size and length AND differs by type — nothing like the dowel constant.
   * Asserted here as a guard on our own reasoning: if anyone ever routes a spring pin through
   * `asmeB1882Length()` because "it's the same standard", this comment is the reason not to.
   * 📌 Slotted 1/16-3/4: ±0.015 (≤1") · ±0.020 (1-2) · ±0.025 (2-3) · ±0.030 (3-4) · ±0.035 (>4).
   * ⛔ NOT ENCODED — spring pins are a different family and not in closure. */
  it("⚠ does NOT generalise to B18.8.2's spring pins, whose rule is banded, not flat", () => {
    // The dowel constant must not coincide with the spring-pin bands at any length...
    for (const band of [0.015, 0.02, 0.025, 0.03, 0.035]) {
      expect(ASME_B1882_LENGTH_PM_IN).not.toBe(band);
    }
  });

  /* ⭐ TABLE 4.1.1-1, STANDARD SERIES — the diameter oracle behind McMaster's own printed band.
   * The standard sets basic = nominal + 0.0002 with limits basic ± 0.0001, i.e. the pin runs
   * +0.0001 / +0.0003 over nominal — which is EXACTLY what McMaster prints on 133 of the leaf's
   * 134 inch rows (`categoryOracle.dom.test.ts`). We do not compute inch diameters (we defer to
   * the page), so this pins the AGREEMENT rather than an engine output.
   * ⚠ 3/32 is the one row where the arithmetic looks different, and it is a PRINTING artifact, not
   * a different rule: the standard prints that nominal as `0.093`, per its own Note (2) ("zeros
   * preceding decimal and in the fourth decimal place shall be omitted"), where the exact value is
   * 0.09375. Against the exact nominal it follows the same rule as every other size. */
  const B1882_STANDARD_SERIES_DEV_IN = [0.0001, 0.0003] as const;
  it("Table 4.1.1-1 standard-series pins run +0.0001/+0.0003 over nominal", () => {
    const [lo, hi] = B1882_STANDARD_SERIES_DEV_IN;
    // basic is nominal + 0.0002, and the limits are basic ± 0.0001.
    expect((lo + hi) / 2).toBeCloseTo(0.0002, 10);
    expect((hi - lo) / 2).toBeCloseTo(0.0001, 10);
    // The 15 tabulated sizes, verbatim from Table 4.1.1-1. 5/64 and 5/32 are marked Note (3),
    // "Nonpreferred sizes, not recommended for use in new designs" — they are still in the table.
    const SIZES = [1 / 16, 5 / 64, 3 / 32, 1 / 8, 5 / 32, 3 / 16, 1 / 4, 5 / 16, 3 / 8, 7 / 16,
      1 / 2, 5 / 8, 3 / 4, 7 / 8, 1];
    expect(SIZES.length).toBe(15);
    /* ⚠ The table STOPS at 1". McMaster cites B18.8.2 on a 1-1/4" pin, which is above it — a real
     * loose end, recorded rather than smoothed over. */
    expect(Math.max(...SIZES)).toBe(1);
    expect(SIZES).not.toContain(1.25);
  });
});

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * ⭐⭐⭐ THE LAST UNPINNED MIL ORACLE — the LENGTH corroboration. Written 2026-09-05.
 *
 * MEMORY §3 item 0c has carried "pin the MIL-P-21143/2 oracle" since session 22. Two thirds of it
 * were done on 2026-08-30 and live in `undersizedCategory.dom.test.ts`: the DIAMETER agreement
 * (`+0/−0.0002"` against McMaster's printed band, 14 rows) and the DASH-NUMBER decode (14/14).
 * ⚠ THE THIRD PART WAS STILL PROSE, and it is the one that matters most, because it is the reason
 * this project is willing to SHIP a single-sourced number at all. `pinLength.ts`'s own header says
 * it plainly: the ±0.010" comes from ONE manufacturer's table, and what makes that safe is that
 * **ASME B18.8.2-2020 gives the same ±0.010"** for inch dowel length — a figure read out of the
 * primary standard in session 16 (§4.3.2 / §5.3.2 / §6.3.2) and already shipping.
 *
 * ⇒ Two independently sourced rules, from documents that do not cite each other, agreeing on the
 * number and on its SHAPE (flat, length-independent). That claim was load-bearing and unasserted:
 * either constant could have been edited and every test would still have passed, while the
 * engine's comment quietly became false. ⭐ THE RULE THIS SERVES: a corroboration that lives only
 * in a comment is not corroboration, it is a memory of one.
 *
 * ⚠⚠ SAY WHAT THIS IS NOT. Agreement is CORROBORATION, not confirmation — it does not make the MIL
 * slash sheet double-sourced, because we still hold only one document for it. What it pins is that
 * the two numbers this project ships have not drifted apart, and that if anyone changes one, the
 * failure names the prose it falsifies rather than letting it rot. ⛔ If the agreement ever breaks,
 * the answer is NOT to edit a constant until it passes — it is to withhold the length row again
 * (`pinLength.ts` says so too); the diameter and the decode stand on their own.
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */
describe("MIL-P-21143/2 length — the corroboration that justifies shipping a single source", () => {
  it("is the SAME number ASME B18.8.2 gives, which is the whole reason it ships", () => {
    expect(MIL21143_2_LENGTH_TOL_IN).toBe(0.01);
    expect(MIL21143_2_LENGTH_TOL_IN).toBe(ASME_B1882_LENGTH_PM_IN);
  });

  /* ⭐ THE STRONGER FORM: not just equal constants, but equal OUTPUT from the two engines, which is
   * what a user actually sees. A refactor could keep the constants equal and still route one path
   * through a different rule. ⚠ Swept across the slash sheet's OWN fourteen length rows rather than
   * one convenient value — a spot-check is not an inventory, the rule this leaf paid for twice. */
  it("...and the two engines produce an identical band at every length the series tabulates", () => {
    /* Decoded from the dash numbers rather than retyped, so this cannot drift from the catalogue:
     * dashes 1..14 are the first diameter column, i.e. all fourteen length rows. */
    const lengths = Array.from({ length: 14 }, (_, i) =>
      milP21143Identity(`MIL-P-21143/2-${i + 1}`)!.lengthIn);
    expect(new Set(lengths).size).toBe(14);

    for (const L of lengths) {
      const mil = milP21143Length("MIL-P-21143/2-1", L)!;
      const asme = asmeB1882Length(L)!;
      expect(mil, `no MIL band at ${L}`).toBeTruthy();
      expect(mil.min, `min disagrees at ${L}`).toBeCloseTo(asme.minIn, 10);
      expect(mil.max, `max disagrees at ${L}`).toBeCloseTo(asme.maxIn, 10);
      /* Symmetric about nominal, in both — the shape, not only the magnitude. */
      expect(L - mil.min).toBeCloseTo(mil.max - L, 10);
    }
  });

  /* ⚠ FLAT IN BOTH, AND THAT IS PART OF THE AGREEMENT. A rule that varied with length could match
   * B18.8.2 at one size and diverge everywhere else — the failure mode a single spot-check misses.
   * ⛔ This is also the guard against "improving" MIL into a banded rule to look like ISO 8734:
   * §0a-6 is the record of what assuming two pin standards share a length rule costs. */
  it("is FLAT in both documents — the band does not vary with length in either", () => {
    const widths = [0.0937, 0.25, 0.5, 1.0, 4.0].map((L) => {
      const m = milP21143Length("MIL-P-21143/2-1", L)!;
      return { mil: (m.max - m.min) / 2, asme: asmeB1882Length(L)!.plusMinusIn };
    });
    for (const w of widths) {
      expect(w.mil).toBeCloseTo(0.01, 10);
      expect(w.asme).toBe(0.01);
    }
    /* ⚠ ROUNDED BEFORE THE SET, AND THE FIRST DRAFT OF THIS TEST FAILED FOR NOT DOING SO — it
     * found 3 distinct half-widths, none of them a varying rule. `(max − min) / 2` reconstructs
     * the band through two float operations, so 0.0937 and 4.0 disagree in the 17th digit while
     * the CONSTANT behind them is identical. ⭐ The distinct-value check is worth keeping (it is
     * stronger than per-value closeness: it would catch a rule that varied within tolerance), so
     * it is rounded to a precision far below anything a real length rule could turn on, rather
     * than dropped. 📌 Do not "fix" this by asserting bit equality on reconstructed floats. */
    expect(new Set(widths.map((w) => Number(w.mil.toFixed(12)))).size).toBe(1);
  });

  /* ⭐ The credit line is part of the claim. The panel must say MIL-P-21143/2 on a MIL row — not
   * ASME B18.8.2 — even though the number is identical, because the page cited the MIL spec and the
   * agreement is our corroboration, not the page's citation. ⚠⚠ Crediting the standard that merely
   * AGREES would be inventing a citation the page never made: exactly the "calling a debt an answer"
   * failure in its mirror image. */
  it("credits the standard the PAGE cites, not the one that happens to agree", () => {
    const band = milP21143Length("MIL-P-21143/2-150", 0.5)!;
    expect(band.standard).toBe(MIL_P_21143_2_STANDARD);
    expect(band.standard).toMatch(/MIL-P-21143\/2/);
    expect(band.standard).not.toMatch(/B18\.8\.2/);
  });

  /* ⛔ SCOPE, asserted: only the /2 undersize series decodes. `/1` is the +0.0002" press-fit series
   * and is deliberately not encoded — a series we have never seen on a page is a table we have no
   * business writing. A silent match here would ship /2's numbers for a /1 pin. */
  it("refuses everything that is not the /2 series", () => {
    expect(milP21143Length("MIL-P-21143/1-26", 0.25)).toBeNull();
    expect(milP21143Length("MIL-P-21143", 0.25)).toBeNull();
    expect(milP21143Length("ASME B18.8.2", 0.25)).toBeNull();
    expect(milP21143Length("MIL-P-21143/2-26", 0)).toBeNull();
    expect(milP21143Length("MIL-P-21143/2-26", -1)).toBeNull();
    expect(milP21143Length("MIL-P-21143/2-26", NaN)).toBeNull();
  });
});

/* ── ASME B18.8.2 §8.5.2, the GROOVED length clause (session 28, 2026-09-11) ───────────────────
 *
 * 🔴 THE DEFECT THESE TESTS EXIST FOR: this project asserted, in three source files and in the
 * panel's own user-facing copy, that *"ASME B18.8.2 states no length tolerance for grooved
 * products."* §8.5.2 states one in a single sentence, in a PDF this repo has held since session 16.
 * No test could have caught it, because nothing tests a sentence nobody sourced.
 *
 * ⚠⚠ THE HARD PART IS THAT THE TWO CLAUSES GIVE THE SAME NUMBER. §4–6 (dowels) and §8.5.2 (grooved)
 * are both ±0.01 in., so no assertion on the DIGITS can tell "sourced from §8.5.2" from "borrowed
 * from the dowel clause" — the exact confusion that produced the false sentence. The constants are
 * therefore kept separate, and the tests below assert the separation directly: equal in value,
 * independent in identity, and credited to different standard strings.
 */
describe("asmeB1882GroovedLength — §8.5.2, and kept distinct from the dowel clause", () => {
  it("gives a flat ±0.010 in band on the tabulated stud lengths McMaster actually sells", () => {
    // 98108A210 is 3/4"; 98108A130 is 1/2" — the two fixtures in the repo.
    const a = asmeB1882GroovedLength(0.75)!;
    expect(a.minIn).toBeCloseTo(0.74, 10);
    expect(a.maxIn).toBeCloseTo(0.76, 10);
    const b = asmeB1882GroovedLength(0.5)!;
    expect(b.minIn).toBeCloseTo(0.49, 10);
    expect(b.maxIn).toBeCloseTo(0.51, 10);
  });

  it("is flat — the same half-width at every length, like the dowel clause and unlike the metric pins", () => {
    for (const l of [0.125, 0.1875, 0.25, 0.375, 0.5, 0.625, 0.75, 1, 2, 4]) {
      expect(asmeB1882GroovedLength(l)!.plusMinusIn, `at ${l}"`).toBe(0.01);
    }
  });

  /* ⭐⭐ THE LOAD-BEARING TEST. The value is shared; the IDENTITY must not be. If someone later
   * "simplifies" `asmeB1882GroovedLength` into a call to `asmeB1882Length`, every numeric assertion
   * above still passes and only this one fails. */
  it("credits §8.5.2, never the plain-dowel clause, even though the number is identical", () => {
    const grooved = asmeB1882GroovedLength(0.75)!;
    const dowel = asmeB1882Length(0.75)!;
    expect(grooved.minIn, "the two clauses do give the same band today").toBe(dowel.minIn);
    expect(grooved.maxIn).toBe(dowel.maxIn);
    expect(grooved.standard, "credited the dowel clause on a grooved part").not.toBe(dowel.standard);
    expect(grooved.standard).toMatch(/8\.5\.2/);
    expect(dowel.standard).not.toMatch(/8\.5\.2/);
  });

  /* The two constants are equal TODAY and that is a fact about ASME B18.8.2-2020, not an invariant.
   * Asserting equality here documents it; asserting they are separate bindings keeps a future
   * revision of one clause from silently moving the other. */
  it("holds the two clauses as separate constants that happen to agree", () => {
    expect(ASME_B1882_GROOVED_LENGTH_PM_IN).toBe(ASME_B1882_LENGTH_PM_IN);
    expect(ASME_B1882_GROOVED_LENGTH_PM_IN).toBe(0.01);
  });

  /* ⛔ The same sentence of §8.5.2 gives grooved T-HEAD COTTER pins ±0.031 in. — 3.1x wider. It is
   * recorded so the clause is complete, and asserted NOT to be what the pin/stud function returns,
   * because substituting it would be the "carried a rule across the families" error one more time. */
  it("keeps the T-head cotter pin figure separate and never returns it for a pin or stud", () => {
    expect(ASME_B1882_THEAD_COTTER_LENGTH_PM_IN).toBe(0.031);
    expect(ASME_B1882_THEAD_COTTER_LENGTH_PM_IN).not.toBe(ASME_B1882_GROOVED_LENGTH_PM_IN);
    expect(asmeB1882GroovedLength(0.75)!.plusMinusIn).not.toBe(ASME_B1882_THEAD_COTTER_LENGTH_PM_IN);
  });

  /* No range check by design (§8.5.2 states a product-wide figure, and Driv-Lok says "for all
   * diameters") — but it must still refuse what is not a length. */
  it("refuses non-lengths, and only those", () => {
    expect(asmeB1882GroovedLength(0)).toBeNull();
    expect(asmeB1882GroovedLength(-1)).toBeNull();
    expect(asmeB1882GroovedLength(NaN)).toBeNull();
    expect(asmeB1882GroovedLength(Infinity)).toBeNull();
    expect(asmeB1882GroovedLength(0.0625)).not.toBeNull();
    expect(asmeB1882GroovedLength(100)).not.toBeNull();
  });
});
