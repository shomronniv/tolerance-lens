/* ISO 13337 / DIN 7346 light-duty slotted spring pins.
 * The headline claim — light-duty free OD == heavy-duty free OD — is asserted here so that if
 * anyone ever "fixes" one table without the other, the suite fails loudly. */
import { describe, it, expect } from "vitest";
import { TABLE as LIGHT, lookup, bounds } from "../src/engines/iso13337";
import { TABLE as HEAVY } from "../src/engines/iso8752";

describe("ISO 13337 light-duty table", () => {
  it("covers 2–50 mm across the 24 standard sizes", () => {
    expect(Object.keys(LIGHT)).toHaveLength(24);
    expect(bounds()).toEqual({ min: 2, max: 50 });
  });

  it("omits the 1, 1.5, 32 and 38 mm sizes that only heavy duty has", () => {
    for (const absent of ["1", "1.5", "32", "38"]) {
      expect(LIGHT[absent], `light should not list ${absent} mm`).toBeUndefined();
      expect(HEAVY[absent], `heavy should list ${absent} mm`).toBeDefined();
    }
  });

  /* The verified finding, double-sourced (Vogelsang + GlobalFastener ISO 13337-1997 & -2009):
   * the duties differ in wall thickness and shear, NOT in free outer diameter. */
  it("free OD is identical to ISO 8752 heavy duty for every shared size", () => {
    for (const [nominal, [dmax, dmin]] of Object.entries(LIGHT)) {
      const heavy = HEAVY[nominal];
      expect(heavy, `heavy duty missing ${nominal} mm`).toBeDefined();
      expect([dmax, dmin], `${nominal} mm`).toEqual([heavy![0], heavy![1]]);
    }
  });

  it("every row is oversized vs nominal and correctly ordered", () => {
    for (const [nominal, [dmax, dmin]] of Object.entries(LIGHT)) {
      expect(dmin, `${nominal} mm`).toBeGreaterThan(Number(nominal));  // grips the hole
      expect(dmax, `${nominal} mm`).toBeGreaterThan(dmin);
    }
  });

  it("spot-checks against the published table", () => {
    expect(lookup(3)).toMatchObject({ nominal: 3, dmax: 3.5, dmin: 3.3, exact: true });
    expect(lookup(2)).toMatchObject({ nominal: 2, dmax: 2.4, dmin: 2.3, exact: true });
    expect(lookup(50)).toMatchObject({ nominal: 50, dmax: 50.9, dmin: 50.5, exact: true });
    expect(lookup(21)).toMatchObject({ nominal: 21, dmax: 21.9, dmin: 21.5, exact: true });
  });

  it("a non-standard size snaps to the nearest and says so", () => {
    const r = lookup(32)!;   // exists in heavy duty, not in light
    expect(r.exact).toBe(false);
    expect(r.nominal).toBe(30);
  });
});
