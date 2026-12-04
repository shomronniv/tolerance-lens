/*
 * Round-head grooved drive studs — ASME B18.8.2-2020 Table 8.2.1-2, the sourced head-dimension table.
 * Pins the values read from the standard and the live corroboration against McMaster's 98108A210,
 * whose printed basics are exactly the means of this table's Stud No. 8 limits.
 */
import { describe, it, expect } from "vitest";
import { STUD_TABLE, lookupGroovedStudByNominalIn } from "../src/engines/groovedstud";

describe("STUD_TABLE integrity", () => {
  it("every row is min < basic on the shank and min < max on head Ø and head height", () => {
    for (const r of STUD_TABLE) {
      expect(r.shankMinIn, `stud ${r.stud} shank`).toBeLessThan(r.shankBasicIn);
      expect(r.headDiaMinIn, `stud ${r.stud} head Ø`).toBeLessThan(r.headDiaMaxIn);
      expect(r.headHeightMinIn, `stud ${r.stud} head height`).toBeLessThan(r.headHeightMaxIn);
    }
  });

  it("shank basic diameters are strictly increasing with stud size", () => {
    for (let i = 1; i < STUD_TABLE.length; i++) {
      expect(STUD_TABLE[i]!.shankBasicIn).toBeGreaterThan(STUD_TABLE[i - 1]!.shankBasicIn);
    }
  });
});

describe("lookupGroovedStudByNominalIn", () => {
  it("0.144\" → Stud No. 8 (McMaster 98108A210)", () => {
    const r = lookupGroovedStudByNominalIn(0.144);
    expect(r?.stud).toBe(8);
    expect(r?.headDiaMaxIn).toBe(0.309);
    expect(r?.headDiaMinIn).toBe(0.287);
    expect(r?.headHeightMaxIn).toBe(0.119);
    expect(r?.headHeightMinIn).toBe(0.107);
  });

  it("0.250\" → Stud No. 16", () => {
    expect(lookupGroovedStudByNominalIn(0.250)?.stud).toBe(16);
  });

  it("a nominal the table does not carry returns null, never the nearest size", () => {
    expect(lookupGroovedStudByNominalIn(0.500), "snapped to the nearest tabulated stud").toBeNull();
    expect(lookupGroovedStudByNominalIn(0.175), "0.175 is between studs and must not snap").toBeNull();
  });
});

/* ⭐ THE LIVE CORROBORATION, as a test — the whole reason this leaf is servable. McMaster prints the
 * head Ø/height on 98108A210 as single BASIC values; those basics are exactly the MEANS of the
 * standard's limits. If the table ever drifts from the standard, this catches it. */
describe("McMaster's printed basics are the means of the ASME limits (98108A210, Stud No. 8)", () => {
  it("head Ø basic 0.298\" = (0.287 + 0.309) / 2", () => {
    const r = lookupGroovedStudByNominalIn(0.144)!;
    expect((r.headDiaMaxIn + r.headDiaMinIn) / 2).toBeCloseTo(0.298, 4);
  });
  it("head height basic 0.113\" = (0.107 + 0.119) / 2", () => {
    const r = lookupGroovedStudByNominalIn(0.144)!;
    expect((r.headHeightMaxIn + r.headHeightMinIn) / 2).toBeCloseTo(0.113, 4);
  });
});
