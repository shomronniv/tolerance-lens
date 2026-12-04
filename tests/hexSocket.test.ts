/*
 * hexSocket.ts — invariants over the socket tables (session 40). The values themselves were diffed
 * mechanically against two sources each (SOURCING_HEADS.md §8); these guard transcription shapes.
 */
import { describe, it, expect } from "vitest";
import { metricSocket, b183Socket, b183HeadSocket, parseDriveSize, SOCKET_TABLES } from "../src/engines/hexSocket";
import { INCH_TABLE, TABLE as ISO_4762 } from "../src/engines/socketcap";
import { HEAD_TABLES } from "../src/engines/screwHeads";

describe("every socket band sits above its nominal — the socket is cut oversize for the key", () => {
  it("metric s", () => {
    for (const t of [SOCKET_TABLES.ISO_7380_1_S, SOCKET_TABLES.ISO_10642_S]) {
      for (const [k, [nom, max, min]] of Object.entries(t)) {
        expect(min, k).toBeGreaterThanOrEqual(nom);
        expect(max, k).toBeGreaterThan(min);
      }
    }
  });
  it("inch J, and it grows with key size", () => {
    let last = 0;
    for (const [k, [max, min]] of Object.entries(SOCKET_TABLES.B18_3_SOCKET_J)) {
      expect(Math.abs(min - parseFloat(k)), k).toBeLessThan(0.00006);
      expect(max, k).toBeGreaterThan(min);
      expect(min, k).toBeGreaterThan(last);
      last = min;
    }
  });
});

describe("cross-checks against tables sourced independently", () => {
  it("ISO 7380-1 and ISO 10642 print ISO 4762:2004's limits for the same s (observed, not borrowed)", () => {
    const byS = new Map<number, [number, number]>();
    for (const r of Object.values(ISO_4762)) byS.set(r[8], [r[9], r[10]]);
    for (const t of [SOCKET_TABLES.ISO_7380_1_S, SOCKET_TABLES.ISO_10642_S]) {
      for (const [k, [nom, max, min]] of Object.entries(t)) {
        if (nom === 2) continue;   // ISO 4762's s 2 is the revision-sensitive M2.5 row
        expect(byS.get(nom), k).toEqual([max, min]);
      }
    }
  });
  it("every socket head cap key size (socketcap.ts J) has B18.3 socket limits", () => {
    for (const [k, r] of Object.entries(INCH_TABLE)) expect(b183Socket(r[6]), k).not.toBeNull();
  });
  it("every button and flat key map entry is a head the head table carries, and resolves to limits", () => {
    for (const [head, map, table] of [
      ["button", SOCKET_TABLES.B18_3_BUTTON_KEY, HEAD_TABLES["b183-button"]],
      ["flat", SOCKET_TABLES.B18_3_FLAT_KEY, HEAD_TABLES["b183-flat"]],
    ] as const) {
      for (const k of Object.keys(table)) expect(map[k], head + " " + k).toBeDefined();
      for (const k of Object.keys(map)) expect(b183HeadSocket(head, k), head + " " + k).not.toBeNull();
    }
  });
});

describe("lookups", () => {
  it("5/32 resolves from 3- or 4-dp nominals", () => {
    expect(b183Socket(0.156)).toMatchObject({ nominal: 0.1562, min: 0.1562, max: 0.1587, symbol: "J" });
    expect(b183Socket(5 / 32)?.nominal).toBe(0.1562);
  });
  it("no nearest-size fallback", () => {
    expect(b183Socket(0.17)).toBeNull();
    expect(b183Socket(0.028)).toBeNull();          // amesweb-only — not encoded
    expect(metricSocket("DIN 7991", "M3")).toBeNull();   // single-sourced — withheld
    expect(metricSocket("ISO 7380-1", "M20")).toBeNull();
  });
  it("ISO 10642 M14 takes the 10 mm key, not ISO 4762's 12", () => {
    expect(metricSocket("ISO 10642", "M14")).toMatchObject({ nominal: 10, min: 10.025, max: 10.175 });
  });
  it("parseDriveSize reads McMaster's Drive Size in the table's unit only", () => {
    expect(parseDriveSize('5/32"', "in")).toBeCloseTo(0.15625, 6);
    expect(parseDriveSize("1 1/4\"", "in")).toBe(1.25);
    expect(parseDriveSize("2 mm", "mm")).toBe(2);
    expect(parseDriveSize("2.5 mm", "mm")).toBe(2.5);
    expect(parseDriveSize("2 mm", "in")).toBeNull();
    expect(parseDriveSize("No. 2", "in")).toBeNull();   // a Phillips bit, not a hex key
  });
});
