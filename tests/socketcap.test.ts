/* ISO 4762 / DIN 912 socket head cap screw dimensions.
 *
 * The double-sourcing itself happened at extraction time — fasteners.eu and globalfastener's
 * ISO 4762:2004 sheet were parsed mechanically and diffed, 280 values, zero disagreements
 * (see the header of src/engines/socketcap.ts). These tests do the OTHER half of the job: stop
 * the encoded table drifting afterwards, and pin the structural invariants that would catch a
 * transcription slip nobody notices by eye.
 */
import { describe, it, expect } from "vitest";
import {
  lookup, normaliseSize, SIZES, TABLE, S_MAX_REVISION_SENSITIVE,
  lookupInch, normaliseInchSize, INCH_SIZES, INCH_SINGLE_SOURCED,
} from "../src/engines/socketcap";
import type { SocketCapDims } from "../src/engines/socketcap";

describe("coverage", () => {
  it("tabulates all 20 ISO 4762 sizes, M1.6 to M64", () => {
    expect(SIZES.length).toBe(20);
    expect(SIZES[0]).toBe("M1.6");
    expect(SIZES[SIZES.length - 1]).toBe("M64");
  });

  it("every row has the full 16 columns", () => {
    for (const s of SIZES) expect(TABLE[s]!.length).toBe(16);
  });
});

describe("spot values (both sources agreed on these)", () => {
  it("M6", () => {
    const r = lookup("M6")!;
    expect(r.dkMax).toBe(10);
    expect(r.dkMaxKnurled).toBe(10.22);
    expect(r.dkMin).toBe(9.78);
    expect(r.kMax).toBe(6);
    expect(r.kMin).toBe(5.7);
    expect(r.sNominal).toBe(5);
    expect(r.tMin).toBe(3);
    expect(r.pitch).toBe(1);
  });

  it("M10", () => {
    const r = lookup("M10")!;
    expect(r.dkMax).toBe(16);
    expect(r.dkMin).toBe(15.73);
    expect(r.kMax).toBe(10);
    expect(r.sNominal).toBe(8);
    expect(r.sMax).toBe(8.175);
    expect(r.sMin).toBe(8.025);
    expect(r.tMin).toBe(5);
  });

  it("M64 (the top of the range)", () => {
    const r = lookup("M64")!;
    expect(r.dkMax).toBe(96);
    expect(r.kMax).toBe(64);
    expect(r.sNominal).toBe(46);
    expect(r.bRef).toBe(140);
  });
});

/* ⭐ Structural invariants — these are the ones that catch a mistyped digit.
 * A wrong value that still satisfies all of them is a much smaller class than a wrong value. */
describe("invariants across every size", () => {
  it("head height max == nominal thread diameter (an ISO 4762 identity)", () => {
    for (const s of SIZES) {
      const d = parseFloat(s.slice(1));
      expect(lookup(s)!.kMax).toBeCloseTo(d, 9);
    }
  });

  it("body diameter max == nominal thread diameter", () => {
    for (const s of SIZES) {
      const d = parseFloat(s.slice(1));
      expect(lookup(s)!.dsMax).toBeCloseTo(d, 9);
    }
  });

  it("head diameter max == 1.5 x nominal, for M12 and up", () => {
    // Below M12 the head is proportionally larger, so the identity only holds from M12.
    for (const s of SIZES) {
      const d = parseFloat(s.slice(1));
      if (d < 12) continue;
      expect(lookup(s)!.dkMax).toBeCloseTo(1.5 * d, 9);
    }
  });

  it("min is below max on every toleranced dimension", () => {
    for (const s of SIZES) {
      const r = lookup(s)!;
      expect(r.dkMin).toBeLessThan(r.dkMax);
      expect(r.kMin).toBeLessThan(r.kMax);
      expect(r.dsMin).toBeLessThan(r.dsMax);
      expect(r.sMin).toBeLessThan(r.sMax);
    }
  });

  it("a knurled head is never smaller than a plain one", () => {
    for (const s of SIZES) {
      const r = lookup(s)!;
      expect(r.dkMaxKnurled).toBeGreaterThan(r.dkMax);
    }
  });

  it("the socket is larger than the key that goes in it", () => {
    // s nominal is the KEY size; the socket itself runs sMin..sMax and must clear it.
    for (const s of SIZES) {
      const r = lookup(s)!;
      expect(r.sMin).toBeGreaterThan(r.sNominal);
    }
  });

  it("across-corners exceeds across-flats but stays under the 2/sqrt(3) bound", () => {
    for (const s of SIZES) {
      const r = lookup(s)!;
      expect(r.eMin).toBeGreaterThan(r.sMin);
      expect(r.eMin).toBeLessThan(r.sMin * 1.1547);
    }
  });

  it("every dimension grows monotonically with size", () => {
    const cols: Array<keyof SocketCapDims> =
      ["dkMax", "dkMin", "kMax", "dsMax", "sNominal", "sMax", "tMin", "daMax", "bRef", "eMin"];
    for (const c of cols) {
      for (let i = 1; i < SIZES.length; i++) {
        const prev = lookup(SIZES[i - 1]!)! as unknown as Record<string, number>;
        const cur = lookup(SIZES[i]!)! as unknown as Record<string, number>;
        expect(cur[c]!).toBeGreaterThanOrEqual(prev[c]!);
      }
    }
  });
});

describe("normaliseSize", () => {
  it("accepts the forms McMaster actually prints", () => {
    expect(normaliseSize("M6")).toBe("M6");
    expect(normaliseSize("m6")).toBe("M6");
    expect(normaliseSize("M6 x 1")).toBe("M6");
    expect(normaliseSize("M6x1.0")).toBe("M6");
    expect(normaliseSize("M2.5")).toBe("M2.5");
    expect(normaliseSize("M2,5")).toBe("M2.5");
  });

  it("returns null for an untabulated or non-metric size", () => {
    expect(normaliseSize("M7")).toBeNull();
    expect(normaliseSize("M72")).toBeNull();
    expect(normaliseSize('1/4"-20')).toBeNull();
    expect(normaliseSize("")).toBeNull();
  });
});

describe("lookup refuses to guess", () => {
  it("returns null rather than snapping to a neighbouring size", () => {
    // Deliberately unlike the spring-pin engines' nearest-size fallback: these numbers are what
    // the buyer machines a counterbore to, so a near-miss is worse than no answer.
    expect(lookup("M7")).toBeNull();
    expect(lookup("M13")).toBeNull();
    expect(lookup("nonsense")).toBeNull();
  });
});

/* ================= ASME B18.3 inch series ================= */

describe("inch: coverage", () => {
  it("carries the numbered sizes and the fractional sizes, keyed distinctly", () => {
    expect(INCH_SIZES).toContain("#10");
    expect(INCH_SIZES).toContain("1/4");
    expect(INCH_SIZES).toContain("1");
    expect(INCH_SIZES).toContain("1 1/2");
  });

  it("omits 3 3/4 — both sources print an impossible H min there", () => {
    expect(INCH_SIZES).not.toContain("3 3/4");
    expect(lookupInch("3 3/4")).toBeNull();
  });
});

describe("inch: spot values (both sources agreed)", () => {
  it("1/4", () => {
    const r = lookupInch("1/4")!;
    expect(r.dMax).toBe(0.25);
    expect(r.dMin).toBe(0.2435);
    expect(r.aMax).toBe(0.375);
    expect(r.aMin).toBe(0.365);
    expect(r.hMax).toBe(0.25);
    expect(r.j).toBe(0.188);
    expect(r.tMin).toBe(0.12);
  });

  it("#10", () => {
    const r = lookupInch("#10")!;
    expect(r.nominal).toBe(0.19);
    expect(r.aMax).toBe(0.312);
    expect(r.aMin).toBe(0.303);
    expect(r.hMax).toBe(0.19);
    expect(r.j).toBe(0.156);
  });
});

/* ⭐ THE INVARIANT THAT CAUGHT A REAL EXTRACTION BUG.
 * The first extraction keyed numbered sizes as "1","2","3", colliding with the INCH sizes of the
 * same name — #1 silently inherited 1-inch values (head height 1.000" instead of 0.073"). Reading
 * the numbers did not catch it; this did. It is permanent now. */
describe("inch: invariants", () => {
  it("body diameter max == head height max == nominal, every size", () => {
    // D max is tabulated to 4 dp and equals nominal exactly.
    // H max is tabulated to only 3 dp, so on sizes whose nominal has a 4th decimal it can sit
    // up to 0.0005 low — 5/16 prints 0.312 against a nominal of 0.3125. That is printing
    // precision in the source, not a different dimension, so the tolerance says so explicitly.
    for (const s of INCH_SIZES) {
      const r = lookupInch(s)!;
      expect(r.dMax).toBeCloseTo(r.nominal, 4);
      // 5.1e-4, not 5e-4: 0.3125 - 0.312 lands on 0.0005000000000000004 in binary floating point.
      expect(Math.abs(r.hMax - r.nominal)).toBeLessThan(5.1e-4);
    }
  });

  it("#1 is 0.073 in, NOT 1 inch — the collision this guards against", () => {
    const r = lookupInch("#1")!;
    expect(r.nominal).toBe(0.073);
    expect(r.hMax).toBe(0.073);
    expect(lookupInch("1")!.hMax).toBe(1);
  });

  it("head height min sits just below its max on every size", () => {
    // The corrupt 3 3/4 row (H min 2.727 vs H max 3.750) fails this by a mile.
    for (const s of INCH_SIZES) {
      const r = lookupInch(s)!;
      expect(r.hMin).toBeLessThan(r.hMax);
      expect(r.hMax - r.hMin).toBeLessThan(r.hMax * 0.05);
    }
  });

  it("head is wider than the body, and the socket fits inside the head", () => {
    for (const s of INCH_SIZES) {
      const r = lookupInch(s)!;
      expect(r.aMin).toBeGreaterThan(r.dMax);
      expect(r.j).toBeLessThan(r.aMin);
    }
  });

  it("every dimension grows monotonically with nominal size", () => {
    const sorted = INCH_SIZES.map((s) => lookupInch(s)!).sort((a, b) => a.nominal - b.nominal);
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i]!.aMax).toBeGreaterThanOrEqual(sorted[i - 1]!.aMax);
      expect(sorted[i]!.tMin).toBeGreaterThanOrEqual(sorted[i - 1]!.tMin);
      expect(sorted[i]!.j).toBeGreaterThanOrEqual(sorted[i - 1]!.j);
    }
  });
});

describe("inch: single-sourced rows are flagged, not silently shipped", () => {
  it("flags exactly #12 and 9/16", () => {
    const flagged = INCH_SIZES.filter((s) => !lookupInch(s)!.doubleSourced);
    expect(flagged).toEqual([...INCH_SINGLE_SOURCED]);
  });

  it("marks the rest as double-sourced", () => {
    expect(lookupInch("1/4")!.doubleSourced).toBe(true);
    expect(lookupInch("#10")!.doubleSourced).toBe(true);
  });
});

describe("inch: normaliseInchSize", () => {
  it("accepts the forms McMaster prints", () => {
    expect(normaliseInchSize("#10-24")).toBe("#10");
    expect(normaliseInchSize("No. 10")).toBe("#10");
    expect(normaliseInchSize('1/4"-20')).toBe("1/4");
    expect(normaliseInchSize("1/4")).toBe("1/4");
    expect(normaliseInchSize('1-1/2"')).toBe("1 1/2");
    expect(normaliseInchSize("1 1/2")).toBe("1 1/2");
  });

  it("returns null for untabulated or metric input", () => {
    expect(normaliseInchSize("#7")).toBeNull();
    expect(normaliseInchSize("M6")).toBeNull();
    expect(normaliseInchSize("")).toBeNull();
  });
});

describe("revision sensitivity is flagged, not hidden", () => {
  it("marks exactly the three sizes whose s max moved between 1997 and 2004", () => {
    const flagged = SIZES.filter((s) => lookup(s)!.sMaxRevisionSensitive);
    expect(flagged).toEqual([...S_MAX_REVISION_SENSITIVE]);
  });

  it("does not flag sizes the revisions agree on", () => {
    expect(lookup("M6")!.sMaxRevisionSensitive).toBe(false);
    expect(lookup("M64")!.sMaxRevisionSensitive).toBe(false);
  });
});
