/*
 * DIN 471 / DIN 472 retaining-ring table — engine checks.
 * Spot values are cited to SOURCING_RETAINING_RINGS.md; the structural checks re-derive what the
 * standard's own pattern says, so a transcription slip in a single cell fails here even where all
 * the spot checks pass.
 */
import { describe, it, expect } from "vitest";
import {
  lookupRing, ringSizes, grooveWidth, isGap, type Band, type RingStandard,
} from "../src/engines/retainingRing";

const STDS: RingStandard[] = ["DIN 471", "DIN 472"];
const band = (x: unknown) => x as Band;

describe("spot values (two or three sources agreeing — SOURCING_RETAINING_RINGS.md)", () => {
  it("DIN 471 d1 10: s 0.94–1.00, d3 8.94–9.40 (= McMaster 98541A118's printed bands)", () => {
    const r = lookupRing("DIN 471", 10)!;
    expect(r.s).toEqual([1, 1, 0.94]);
    expect(r.d3).toEqual([9.3, 9.4, 8.94]);
    expect(r.m).toBe(1.1);
  });
  it("DIN 471 d1 50: d3 44.90–46.19 (globalfastener explicit limits; Westfield and Rotor Clip +0.39/−0.90)", () => {
    expect(lookupRing("DIN 471", 50)!.d3).toEqual([45.8, 46.19, 44.9]);
    expect(lookupRing("DIN 471", 50)!.d2).toEqual([47, 47, 46.75]);
  });
  it("DIN 472 d1 70: groove 73.00–73.30 (= the band McMaster prints on 97250A280, same groove)", () => {
    const r = lookupRing("DIN 472", 70)!;
    expect(r.d2).toEqual([73, 73.3, 73]);
    expect(r.s).toEqual([2.5, 2.5, 2.43]);
    expect(r.d3).toEqual([74.5, 75.6, 74.04]);
  });
});

describe("disagreements are withheld, not resolved by vote", () => {
  it("DIN 471 groove Ø at 10 mm — Westfield 0/−0.11 vs Rotor Clip 0/−0.06", () => {
    const g = lookupRing("DIN 471", 10)!.d2;
    expect(isGap(g)).toBe(true);
  });
  it("DIN 471 free Ø at 56 / 58 mm — Westfield's nominal differs from Rotor Clip and globalfastener", () => {
    expect(isGap(lookupRing("DIN 471", 56)!.d3)).toBe(true);
    expect(isGap(lookupRing("DIN 471", 58)!.d3)).toBe(true);
  });
  it("DIN 472 thickness at 31 / 32 mm — Westfield prints 1.5 against a 1.3 groove", () => {
    expect(isGap(lookupRing("DIN 472", 31)!.s)).toBe(true);
    expect(isGap(lookupRing("DIN 472", 32)!.s)).toBe(true);
  });
  it("sizes only one source lists are not encoded at all", () => {
    for (const d of [23, 27, 31, 33, 37, 39, 41]) expect(lookupRing("DIN 471", d)).toBeNull();
    for (const d of [23, 27, 29, 33, 39, 41]) expect(lookupRing("DIN 472", d)).toBeNull();
  });
});

describe("groove width m — H13 computed by the ISO 286 engine", () => {
  it("H13 is +0.14 up to 3 mm and +0.18 from 3 to 6 mm, lower deviation 0", () => {
    expect(grooveWidth(1.1)).toEqual([1.1, 1.24, 1.1]);
    expect(grooveWidth(2.65)).toEqual([2.65, 2.79, 2.65]);
    expect(grooveWidth(3.15)).toEqual([3.15, 3.33, 3.15]);
  });
});

describe("structure — every encoded row obeys the standard's own pattern", () => {
  for (const std of STDS) {
    it(std + ": ring thickness is +0 / −(0.05 | 0.06 | 0.07 | 0.08) by thickness", () => {
      for (const d of ringSizes(std)) {
        const s = lookupRing(std, d)!.s;
        if (isGap(s)) continue;
        const [nom, max, min] = band(s);
        expect(max, std + " " + d).toBe(nom);
        const dev = Math.round((nom - min) * 100) / 100;
        const want = nom <= 0.8 ? 0.05 : nom <= 1.75 ? 0.06 : nom <= 2.5 ? 0.07 : 0.08;
        expect(dev, std + " " + d + " s").toBe(want);
      }
    });
    it(std + ": groove Ø is one-sided — into the shaft on 471, out into the bore wall on 472", () => {
      for (const d of ringSizes(std)) {
        const g = lookupRing(std, d)!.d2;
        if (isGap(g)) continue;
        const [nom, max, min] = band(g);
        if (std === "DIN 471") { expect(max).toBe(nom); expect(min).toBeLessThan(nom); expect(nom).toBeLessThan(d); }
        else { expect(min).toBe(nom); expect(max).toBeGreaterThan(nom); expect(nom).toBeGreaterThan(d); }
      }
    });
    it(std + ": free Ø straddles its nominal, and the ring is sprung (smaller than the shaft / larger than the bore)", () => {
      for (const d of ringSizes(std)) {
        const r = lookupRing(std, d)!;
        if (isGap(r.d3)) continue;
        const [nom, max, min] = band(r.d3);
        expect(max).toBeGreaterThan(nom);
        expect(min).toBeLessThan(nom);
        if (std === "DIN 471") expect(nom).toBeLessThan(d); else expect(nom).toBeGreaterThan(d);
      }
    });
    it(std + ": the groove is wider than the ring is thick", () => {
      for (const d of ringSizes(std)) {
        const r = lookupRing(std, d)!;
        if (isGap(r.s)) continue;
        expect(r.m, std + " " + d).toBeGreaterThan(band(r.s)[0]);
      }
    });
  }
  it("covers 3–100 mm (DIN 471) and 8–100 mm (DIN 472)", () => {
    expect(ringSizes("DIN 471")[0]).toBe(3);
    expect(ringSizes("DIN 471").slice(-1)[0]).toBe(100);
    expect(ringSizes("DIN 472")[0]).toBe(8);
    expect(ringSizes("DIN 472").slice(-1)[0]).toBe(100);
  });
});

/* Heavy type (session 43): one table source, so every row is at least checked for geometric sense —
 * a shaft ring sits inside its groove (d3 < d2 < d1); a bore ring outside it (d1 < d2 < d3). */
import { lookupHeavyRing } from "../src/engines/retainingRing";
describe("heavy-type rows are geometrically sane", () => {
  it("DIN 471 heavy: d3 < d2 < d1, m > s", () => {
    for (const d1 of [15, 16, 17, 20, 22, 24, 25, 28, 30, 32, 34, 35, 38, 40, 42, 45, 48, 50, 52, 55, 58, 60, 65, 70, 75, 80, 85, 90, 100]) {
      const h = lookupHeavyRing("DIN 471", d1)!;
      expect(h.d3).toBeLessThan(h.d2); expect(h.d2).toBeLessThan(d1); expect(h.m).toBeGreaterThan(h.s);
    }
  });
  it("DIN 472 heavy: d1 < d2 < d3, m > s; 70 mm = McMaster 97250A280", () => {
    for (const d1 of [20, 22, 24, 25, 26, 28, 30, 32, 34, 35, 37, 38, 40, 42, 45, 47, 50, 52, 55, 60, 62, 65, 68, 70, 72, 75, 80, 85, 90, 95, 100]) {
      const h = lookupHeavyRing("DIN 472", d1)!;
      expect(d1).toBeLessThan(h.d2); expect(h.d2).toBeLessThan(h.d3); expect(h.m).toBeGreaterThan(h.s);
    }
    expect(lookupHeavyRing("DIN 472", 70)).toEqual({ d3: 74.5, s: 3, d2: 73, m: 3.15 });
  });
});
