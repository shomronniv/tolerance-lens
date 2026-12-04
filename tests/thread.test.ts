/* Thread engine: table integrity + independent cross-derivation.
 *
 * The point of these tests is that the tables are not merely "as typed" — every row is
 * re-derived from the published construction rules of ASME B1.1 / ISO 965, so a typo in
 * a digit fails the suite rather than shipping a wrong tolerance to a user. */
import { describe, it, expect } from "vitest";
import {
  UN_TABLE, METRIC_TABLE, COARSE_PITCH, parseThreadSize,
  lookupUnified, lookupMetric, lookupThread, defaultClass, isSupportedClass, metricControlledDiameter,
} from "../src/engines/thread";

const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const r3 = (x: number) => Math.round(x * 1e3) / 1e3;

describe("Unified (ASME B1.1) table integrity", () => {
  it("basic pitch diameter equals D - 0.649519/tpi for every row", () => {
    for (const [label, D, tpi, , basic] of UN_TABLE) {
      expect(r4(D - 0.649519 / tpi), `${label}-${tpi}`).toBe(basic);
    }
  });

  it("class 3A max always equals basic (3A has zero allowance)", () => {
    for (const [label, , tpi, , basic, , , a3Amax] of UN_TABLE) {
      expect(a3Amax, `${label}-${tpi}`).toBe(basic);
    }
  });

  it("allowance is 30% of the 2A tolerance (±1 unit of the 4th decimal)", () => {
    for (const [label, , tpi, , basic, , , , , a2Amax, a2Amin] of UN_TABLE) {
      const T2A = a2Amax - a2Amin;
      const es = basic - a2Amax;
      expect(Math.abs(es - 0.3 * T2A), `${label}-${tpi}`).toBeLessThanOrEqual(0.00011);
    }
  });

  it("class tolerance ratios hold: 3A=0.75, 2B=1.30, 3B=0.975 of 2A", () => {
    for (const [label, , tpi, , basic, b2Bmax, b3Bmax, a3Amax, a3Amin, a2Amax, a2Amin] of UN_TABLE) {
      const T2A = a2Amax - a2Amin;
      const checks: [string, number, number][] = [
        ["3A", a3Amax - a3Amin, 0.75],
        ["2B", b2Bmax - basic, 1.30],
        ["3B", b3Bmax - basic, 0.975],
      ];
      for (const [name, T, factor] of checks) {
        expect(Math.abs(T - factor * T2A), `${label}-${tpi} ${name}`).toBeLessThanOrEqual(0.00016);
      }
    }
  });

  it("every row is internally ordered: min < max, and internal brackets external", () => {
    for (const [label, , tpi, , basic, b2Bmax, b3Bmax, , a3Amin, a2Amax, a2Amin] of UN_TABLE) {
      expect(a2Amin, `${label}-${tpi}`).toBeLessThan(a2Amax);
      expect(a3Amin).toBeLessThan(basic);
      expect(b3Bmax).toBeLessThan(b2Bmax);   // 3B is the tighter internal class
      expect(basic).toBeLessThan(b3Bmax);
      expect(a2Amax).toBeLessThan(basic);    // 2A external sits below basic by the allowance
    }
  });

  it("covers the standard series without duplicate size/pitch rows", () => {
    const keys = UN_TABLE.map(([, D, tpi]) => `${D}-${tpi}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(UN_TABLE.length).toBe(75);
  });
});

describe("Metric (ISO 965) table integrity", () => {
  it("basic pitch diameter equals d - 0.649519*P for every row", () => {
    for (const [d, P, basic] of METRIC_TABLE) {
      expect(r3(d - 0.649519 * P), `M${d}x${P}`).toBe(basic);
    }
  });

  /* ISO 965-1 fundamental deviation for tolerance position g, by pitch (µm).
   * These are the standard's own rounded values — the often-quoted -(15+11P)
   * approximation is off by up to 1 µm (e.g. P=4 gives 59, the standard says 60). */
  const ES_G: Record<number, number> = {
    0.35: 19, 0.4: 19, 0.45: 20, 0.5: 20, 0.6: 21, 0.7: 22, 0.75: 22, 0.8: 24,
    1: 26, 1.25: 28, 1.5: 32, 1.75: 34, 2: 38, 2.5: 42, 3: 48, 3.5: 53, 4: 60,
  };

  it("external max = basic - es(g), against the published ISO 965 deviations", () => {
    for (const [d, P, basic, extMax] of METRIC_TABLE) {
      const es = ES_G[P];
      expect(es, `no es(g) for P=${P}`).toBeDefined();
      expect(Math.round((basic - extMax) * 1000), `M${d}x${P}`).toBe(es);
    }
  });

  it("grade 4 tolerance is ~0.63 of grade 6, external and internal", () => {
    for (const [d, P, basic, extMax, ext4gMin, ext6gMin, int4Hmax, int6Hmax] of METRIC_TABLE) {
      const ext6 = extMax - ext6gMin, ext4 = extMax - ext4gMin;
      const int6 = int6Hmax - basic, int4 = int4Hmax - basic;
      expect(ext4 / ext6, `M${d}x${P} ext`).toBeGreaterThan(0.58);
      expect(ext4 / ext6, `M${d}x${P} ext`).toBeLessThan(0.68);
      expect(int4 / int6, `M${d}x${P} int`).toBeGreaterThan(0.58);
      expect(int4 / int6, `M${d}x${P} int`).toBeLessThan(0.68);
    }
  });

  it("internal grade-6 tolerance is ~1.32x the external grade-6 tolerance", () => {
    for (const [d, P, basic, extMax, , ext6gMin, , int6Hmax] of METRIC_TABLE) {
      const ratio = (int6Hmax - basic) / (extMax - ext6gMin);
      expect(ratio, `M${d}x${P}`).toBeGreaterThan(1.25);
      expect(ratio, `M${d}x${P}`).toBeLessThan(1.40);
    }
  });

  it("every listed coarse pitch appears in the table", () => {
    for (const [dStr, P] of Object.entries(COARSE_PITCH)) {
      const d = Number(dStr);
      expect(METRIC_TABLE.some((r) => r[0] === d && r[1] === P), `M${d} coarse`).toBe(true);
    }
  });
});

describe("designation parsing", () => {
  it("parses McMaster inch formats", () => {
    expect(parseThreadSize('1/4"-28')).toMatchObject({ system: "unified", size: 0.25, pitch: 28 });
    expect(parseThreadSize('1/2"-13')).toMatchObject({ system: "unified", size: 0.5, pitch: 13 });
    expect(parseThreadSize("#10-32")).toMatchObject({ system: "unified", size: 0.190, pitch: 32 });
    expect(parseThreadSize("#0-80")).toMatchObject({ system: "unified", size: 0.060, pitch: 80 });
    expect(parseThreadSize('1-1/4"-7')).toMatchObject({ system: "unified", size: 1.25, pitch: 7 });
  });

  it("parses metric formats, defaulting to the coarse pitch", () => {
    expect(parseThreadSize("M6 x 1")).toMatchObject({ system: "metric", size: 6, pitch: 1 });
    expect(parseThreadSize("M8x1.25")).toMatchObject({ system: "metric", size: 8, pitch: 1.25 });
    expect(parseThreadSize("M10")).toMatchObject({ system: "metric", size: 10, pitch: 1.5 });
    expect(parseThreadSize("M12 × 1.25")).toMatchObject({ system: "metric", size: 12, pitch: 1.25 });
  });

  it("returns null on junk rather than guessing", () => {
    expect(parseThreadSize("")).toBeNull();
    expect(parseThreadSize("Fully Threaded")).toBeNull();
    expect(parseThreadSize("Right Hand")).toBeNull();
  });
});

describe("lookup returns the published limits", () => {
  it("1/4-28 UNF: the live regression SKU (91253A312 is class 3A)", () => {
    const r = lookupThread('1/4"-28', "3A")!;
    expect(r.max).toBe(0.2268);
    expect(r.min).toBe(0.2243);
    expect(r.role).toBe("external");
    expect(r.units).toBe("in");
    const r2A = lookupThread('1/4"-28', "2A")!;
    expect(r2A.max).toBe(0.2258);
    expect(r2A.min).toBe(0.2225);
  });

  it("1/4-20 UNC 2B internal: min is basic, max is the 2B limit", () => {
    const r = lookupUnified(0.25, 20, "2B")!;
    expect(r.min).toBe(0.2175);
    expect(r.max).toBe(0.2224);
    expect(r.role).toBe("internal");
  });

  it("M6x1 6g and 6H", () => {
    const g = lookupMetric(6, 1, "6g")!;
    expect(g.max).toBe(5.324);
    expect(g.min).toBe(5.212);
    const h = lookupMetric(6, 1, "6H")!;
    expect(h.min).toBe(5.350);
    expect(h.max).toBe(5.500);
  });

  it("6h (rolled/position h) is derived from the 6g tolerance width", () => {
    const r = lookupMetric(6, 1, "6h")!;
    expect(r.max).toBe(5.350);          // no allowance
    expect(r.min).toBe(5.238);          // 5.350 - 0.112
  });

  it("unknown size or unsupported class returns null, never a guess", () => {
    expect(lookupThread('1/4"-13', "2A")).toBeNull();     // not a real combination
    expect(lookupThread("M6 x 1", "2A")).toBeNull();      // inch class on a metric thread
    expect(lookupThread('1/4"-28', "6g")).toBeNull();     // metric class on an inch thread
    expect(lookupThread("M99 x 4", "6g")).toBeNull();
  });

  it("class support + defaults", () => {
    expect(isSupportedClass("3A")).toBe(true);
    expect(isSupportedClass("1A")).toBe(false);   // not shipped yet
    expect(defaultClass("unified", "external")).toBe("2A");
    expect(defaultClass("metric", "internal")).toBe("6H");
  });
});

/* ── Major Ø (external) and minor Ø (internal) — session 35 ─────────────────────────────────────
 * Values come from ASME B1.13M tables, confirmed against DIN 13 on 31 fine-pitch rows. The check
 * that stands in for a fourth source: major Td and minor TD1 are functions of the PITCH alone. */
describe("metric major / minor diameter", () => {
  it("M6x1: 6g major 5.974 / 5.794; 6H minor 4.917 / 5.153; 6h major 6.000 / 5.820", () => {
    expect(metricControlledDiameter("M6 x 1", "6g")).toMatchObject({ kind: "major", max: 5.974, min: 5.794 });
    expect(metricControlledDiameter("M6 x 1", "6H")).toMatchObject({ kind: "minor", min: 4.917, max: 5.153 });
    expect(metricControlledDiameter("M6 x 1", "6h")).toMatchObject({ max: 6, min: 5.82 });
  });
  it("M10x1.25 (DIN 13 extract): 6g major 9.972 / 9.760", () => {
    expect(metricControlledDiameter("M10 x 1.25", "6g")).toMatchObject({ max: 9.972, min: 9.76 });
  });
  it("4H, inch and untabulated threads return null (pitch only)", () => {
    expect(metricControlledDiameter("M6 x 1", "4H")).toBeNull();
    expect(metricControlledDiameter('1/4"-28', "3A")).toBeNull();
    expect(metricControlledDiameter("M100 x 2", "6g")).toBeNull();
  });
  it("Td (major) and TD1 (minor) depend on the pitch alone", () => {
    const td = new Map<number, Set<number>>(), td1 = new Map<number, Set<number>>();
    for (const [d, P] of METRIC_TABLE) {
      const g = metricControlledDiameter(`M${d} x ${P}`, "6g")!, H = metricControlledDiameter(`M${d} x ${P}`, "6H")!;
      const a = Math.round((g.max - g.min) * 1000), b = Math.round((H.max - H.min) * 1000);
      (td.get(P) ?? td.set(P, new Set()).get(P)!).add(a);
      (td1.get(P) ?? td1.set(P, new Set()).get(P)!).add(b);
      // internal minor min = D - 1.082532 P, within a rounding step
      expect(Math.abs(H.min - (d - 1.082532 * P)), `M${d}x${P}`).toBeLessThan(0.0011);
    }
    for (const [P, s] of td) expect(s.size, `Td at P=${P}`).toBe(1);
    for (const [P, s] of td1) expect(s.size, `TD1 at P=${P}`).toBe(1);
  });
});

/* Session 43 — unified external major Ø (ASME B1.1 formula, confirmed against Engineers Edge). */
import { unifiedControlledDiameter } from "../src/engines/thread";
describe("unified 2A/3A major Ø", () => {
  it("1/4-20 2A = 0.2408–0.2489; 3A = 0.2419–0.2500", () => {
    expect(unifiedControlledDiameter('1/4"-20', "2A")).toMatchObject({ kind: "major", basic: 0.25, max: 0.2489, min: 0.2408 });
    expect(unifiedControlledDiameter('1/4"-20', "3A")).toMatchObject({ max: 0.25, min: 0.2419 });
  });
  it("#10-32 2A = 0.1831–0.1891 (formula = Engineers Edge)", () => {
    expect(unifiedControlledDiameter("10-32", "2A")).toMatchObject({ max: 0.1891, min: 0.1831 });
  });
  it("internal classes, unconfirmed sizes and the bad EE row stay pitch-only", () => {
    expect(unifiedControlledDiameter('1/4"-20', "2B")).toBeNull();
    expect(unifiedControlledDiameter('1/4"-32', "2A")).toBeNull();     // UNEF — not in Engineers Edge
    expect(unifiedControlledDiameter('9/16"-12', "3A")).toBeNull();    // EE's pitch Ø disagrees with UN_TABLE
  });
});
