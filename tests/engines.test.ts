import { describe, it, expect } from "vitest";
import { compute, itWidth, stepMeanD } from "../src/engines/iso286";
import { lookup as slotted } from "../src/engines/iso8752";
import { lookup as coiled, bounds } from "../src/engines/iso8750";

describe("ISO 286 fundamental deviations (µm)", () => {
  const cases: [number, string, number, number][] = [
    [1, "h6", 0, -6], [1, "m6", 8, 2], [1, "h7", 0, -10],
    [10, "g6", -5, -14], [10, "H7", 15, 0], [10, "js9", 18, -18],
    [20, "k6", 15, 2], [30, "p6", 35, 22], [50, "n6", 33, 17], [25, "K7", 6, -15],
  ];
  it.each(cases)("%d %s -> %d/%d", (nom, cls, up, lo) => {
    const r = compute(nom, cls);
    expect(r.upper_um).toBeCloseTo(up, 2);
    expect(r.lower_um).toBeCloseTo(lo, 2);
  });
});

describe("ISO 286 mm limits (4-decimal regression)", () => {
  const cases: [number, string, number, number][] = [
    [1, "m6", 1.008, 1.002], [1, "h6", 1.000, 0.994],
    [10, "H7", 10.015, 10.000], [30, "p6", 30.035, 30.022],
  ];
  it.each(cases)("%d %s -> %f/%f", (nom, cls, mx, mn) => {
    const r = compute(nom, cls);
    expect(r.upper_mm).toBeCloseTo(mx, 4);
    expect(r.lower_mm).toBeCloseTo(mn, 4);
  });
});

/* Length tolerance (S2 sourcing). DIN 6325 specifies the dowel-pin LENGTH to js14 — which is an
 * ISO 286 class, so the shipped engine already computes it and no new table is needed.
 *
 * ⭐ This is a SOURCING ORACLE, not just an engine test. Brighton-Best/xlnmachinery publish the
 * worked example "50 mm long -> 50.31 / 49.69" (i.e. ±0.31 mm); Intafast's spec sheet independently
 * states "Length Tolerances to js14" for DIN 6325. If this assertion ever fails, the engine has
 * drifted away from the published standard — that is exactly the failure the dowel bug taught us
 * to catch automatically. */
describe("DIN 6325 dowel length = js14 (ISO 286), double-sourced", () => {
  it("reproduces the published 50 mm example: 49.69–50.31 mm", () => {
    const r = compute(50, "js14");
    expect(r.upper_um).toBe(310);
    expect(r.lower_um).toBe(-310);
    expect(r.upper_mm).toBeCloseTo(50.31, 3);
    expect(r.lower_mm).toBeCloseTo(49.69, 3);
  });

  it("is symmetric at every length band, because js is always ±IT/2", () => {
    for (const len of [3, 10, 12, 30, 80, 120]) {
      const r = compute(len, "js14");
      expect(r.upper_um).toBe(-r.lower_um);
    }
  });
});

/*
 * ISO 286's IT grades are a formula-generated series, which makes the shipped IT_TABLE
 * self-checking: it can be corroborated against the standard's own construction rules instead of
 * against a second vendor sheet. Same idea as the ISO 965 formula check in tests/thread.test.ts.
 * Added by the D5 provenance skim (2026-08-03) — the table had no citation and no oracle.
 * ⚠ Both bounds below are MEASURED. Tightening them makes correct data fail — see iso286.ts.
 */
describe("ISO 286 IT table — construction-rule oracle", () => {
  // One representative nominal per size step: the step's upper bound (stepIndex is `> lo && <= hi`).
  const STEP_HI = [3, 6, 10, 18, 30, 50, 80, 120, 180, 250, 315, 400, 500];
  const STEP_LO = [0, 3, 6, 10, 18, 30, 50, 80, 120, 180, 250, 315, 400];

  it("IT(g+5) is EXACTLY 10x IT(g) for every grade >= 7, all 13 steps (91 pairs)", () => {
    let pairs = 0;
    for (const hi of STEP_HI) {
      for (let g = 7; g <= 13; g++) {
        expect(itWidth(hi, g + 5)).toBeCloseTo(itWidth(hi, g) * 10, 9);
        pairs++;
      }
    }
    expect(pairs).toBe(91);
  });

  /* The negative half of the same oracle: the decade rule genuinely does NOT extend to the low
   * grades, so asserting it there would assert a fiction. Locked in so nobody "generalises" it. */
  it("does NOT hold for the low grades — IT1 -> IT6 at step 120-180 is 3.5 -> 25, not 35", () => {
    expect(itWidth(180, 1)).toBe(3.5);
    expect(itWidth(180, 6)).toBe(25);
    expect(itWidth(180, 6)).not.toBe(itWidth(180, 1) * 10);
  });

  it("i = 0.45*cbrt(D) + 0.001*D reproduces IT5-IT18 within 10%, for every step from 3 mm up", () => {
    const K: Record<number, number> = {
      5: 7, 6: 10, 7: 16, 8: 25, 9: 40, 10: 64, 11: 100,
      12: 160, 13: 250, 14: 400, 15: 640, 16: 1000, 17: 1600, 18: 2500,
    };
    let checked = 0;
    for (let s = 1; s < STEP_HI.length; s++) { // s = 1 skips the 0-3 mm step (see below)
      const D = stepMeanD(STEP_LO[s]!, STEP_HI[s]!);
      const i = 0.45 * Math.cbrt(D) + 0.001 * D;
      for (const g of Object.keys(K).map(Number)) {
        const table = itWidth(STEP_HI[s]!, g);
        expect(Math.abs(K[g]! * i - table) / table).toBeLessThan(0.1);
        checked++;
      }
    }
    expect(checked).toBe(168); // 12 steps x 14 grades
  });

  /* Why the 0-3 mm step is excluded above: the standard sets its values directly rather than
   * computing them, and they run as much as 13.3% ABOVE the formula. Asserted so the exclusion
   * reads as a documented property of the data, not as a test someone trimmed to get green. */
  it("the 0-3 mm step is excluded because it deviates from the formula by ~13%, not by accident", () => {
    const D = stepMeanD(0, 3);
    const i = 0.45 * Math.cbrt(D) + 0.001 * D;
    expect(itWidth(3, 7)).toBe(10);            // table
    expect(16 * i).toBeCloseTo(8.67, 2);       // formula — materially lower
    expect((itWidth(3, 7) - 16 * i) / itWidth(3, 7)).toBeGreaterThan(0.12);
  });
});

describe("ISO 8752 slotted free-OD", () => {
  const cases: [number, number, number][] = [[1, 1.3, 1.2], [6, 6.7, 6.4], [10, 10.8, 10.5], [50, 50.9, 50.5]];
  it.each(cases)("%d -> %f/%f", (nom, mx, mn) => {
    const r = slotted(nom)!;
    expect(r.exact).toBe(true);
    expect(r.d2max).toBeCloseTo(mx, 3);
    expect(r.d2min).toBeCloseTo(mn, 3);
  });
});

describe("ISO 8750 coiled free-OD + duties", () => {
  const cases: [number, string, number, number][] = [
    [0.8, "standard", 0.91, 0.85], [1, "standard", 1.15, 1.05], [3, "standard", 3.30, 3.15],
    [8, "standard", 8.63, 8.30], [20, "standard", 21.10, 20.40],
    [3, "heavy", 3.25, 3.12], [6, "heavy", 6.40, 6.18], [20, "heavy", 21.00, 20.40],
    [2, "light", 2.28, 2.13], [3, "light", 3.35, 3.15], [8, "light", 8.65, 8.30],
  ];
  it.each(cases)("%s %d -> %f/%f", (nom, duty, mx, mn) => {
    const r = coiled(nom, duty)!;
    expect(r.exact).toBe(true);
    expect(r.duty).toBe(duty);
    expect(r.dmax).toBeCloseTo(mx, 3);
    expect(r.dmin).toBeCloseTo(mn, 3);
  });

  it("nearest-size fallback 1.1 -> 1.2", () => {
    const r = coiled(1.1)!;
    expect(r.exact).toBe(false);
    expect(r.nominal).toBe(1.2);
  });

  /* ⚠ BEHAVIOUR CHANGE 2026-08-05: heavy and light both gained a Ø1.5 row, so their lower bounds
   * moved 2 -> 1.5. The panel's "no <duty> coiled pin below X mm" copy derives from bounds(), so
   * it followed automatically — this assertion is the only place the move had to be written down. */
  it("per-duty bounds", () => {
    expect(bounds("heavy")).toEqual({ min: 1.5, max: 20 });
    expect(bounds("light")).toEqual({ min: 1.5, max: 8 });
    expect(bounds("standard")).toEqual({ min: 0.8, max: 20 });
  });

  /* ── Ø1.5 across the three duties ─────────────────────────────────────────────────────────── */
  it.each([
    ["heavy", 1.71, 1.61],
    ["light", 1.75, 1.62],
    ["standard", 1.73, 1.62],
  ])("%s Ø1.5 -> %f/%f", (duty, mx, mn) => {
    const r = coiled(1.5, duty)!;
    expect(r.exact).toBe(true);          // was a nearest-size fallback to Ø2 before
    expect(r.duty).toBe(duty);
    expect(r.dmax).toBeCloseTo(mx, 3);
    expect(r.dmin).toBeCloseTo(mn, 3);
  });

  /* ⭐⭐ THE GUARD SOURCING_SPRINGPIN.md §4 ASKED FOR, and the reason it was asked for:
   * ISO 8751 LIGHT Ø1.5 is `1.75/1.62` — the EXACT value that was wrongly shipped as ISO 8750
   * STANDARD Ø1.5 until it was corrected to 1.73 earlier the same day. Adding the light row puts
   * that number back into the file, one table away from where it did the damage. If these three
   * ever converge again, adjacent-table contamination has returned. */
  it("all three duties DIFFER at Ø1.5 — the contamination guard", () => {
    const s = coiled(1.5, "standard")!;
    const h = coiled(1.5, "heavy")!;
    const l = coiled(1.5, "light")!;
    expect(s.dmax).not.toBeCloseTo(h.dmax, 3);
    expect(s.dmax).not.toBeCloseTo(l.dmax, 3);   // 1.73 must never be 1.75 again
    expect(h.dmax).not.toBeCloseTo(l.dmax, 3);
    // ...and the duty ordering holds here as it does elsewhere: heavy < standard < light.
    expect(h.dmax).toBeLessThan(s.dmax);
    expect(s.dmax).toBeLessThan(l.dmax);
  });

  it("unknown duty falls back to standard", () => {
    const r = coiled(3, "bogus")!;
    expect(r.duty).toBe("standard");
    expect(r.dmax).toBeCloseTo(3.30, 3);
  });

  // ── Ø1.5 contamination guards (session 9) ────────────────────────────────────────────────
  // Shipped 1.75 until 2026-08-05, which is the ISO 8751 LIGHT value. Six sources print 1.73.
  it("standard Ø1.5 max is 1.73, NOT the 1.75 light-duty value", () => {
    const r = coiled(1.5, "standard")!;
    expect(r.exact).toBe(true);
    expect(r.dmax).toBeCloseTo(1.73, 3);
    expect(r.dmin).toBeCloseTo(1.62, 3); // never moved
  });

  // The amironic.co.il SEP catalogue prints our ISO 8748 HEAVY rows under an "ISO 8750" heading at
  // these sizes. Five sources back the standard-duty values, so the two tables must stay apart —
  // if these ever converge, someone has "reconciled" ISO 8750 to a contaminated sheet.
  it.each([[2.5], [3.5], [10], [12]])("standard Ø%s does not equal heavy", (nom) => {
    const s = coiled(nom, "standard")!;
    const h = coiled(nom, "heavy")!;
    expect(s.dmax).not.toBeCloseTo(h.dmax, 3);
    expect(s.dmin).not.toBeCloseTo(h.dmin, 3);
  });
});
