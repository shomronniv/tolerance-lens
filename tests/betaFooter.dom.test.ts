// @vitest-environment jsdom
/*
 * ROADMAP R1 (release/CODE_CHANGES.md item 4): the BETA line is on EVERY panel state.
 *
 * The line lives in the panel shell, outside `#mtol-out`, so it survives whatever a state writes
 * there. These tests pin that by opening one page per state — including the withheld and "not
 * covered" ones, which are exactly where a tester most needs the reminder.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, DOWEL_98105A077 } from "./fixtures/specTable";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});

const BETA = "BETA · Verify critical tolerances against the standard before use.";

beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); document.body.innerHTML = ""; });

function open(path: string, title: string, rows: Parameters<typeof renderPage>[2]): string {
  renderPage(path, title, rows);
  resetSpecCache();
  buildPanel();
  return document.getElementById("mtol-out")!.innerHTML;
}

function footer(): string {
  const els = document.querySelectorAll("#mtol-panel .mtol-beta");
  expect(els.length, "exactly one BETA line in the panel").toBe(1);
  return els[0]?.textContent ?? "";
}

describe("BETA footer on every panel state", () => {
  it("computed numbers (ISO 286 dowel)", () => {
    const out = open("/97395A455/", "Precision Dowel Pin, 6 mm",
      [["Diameter", "6 mm"], ["Specifications Met", "ISO 2338"], ["Pin Type", "Dowel"]]);
    expect(out).toContain("Max Ø");
    expect(footer()).toBe(BETA);
  });

  it("a withheld row (slotted ISO 8752 length)", () => {
    const out = open("/98089A420/", "Slotted Spring Pin, 3 mm",
      [["Diameter", "3 mm"], ["Specifications Met", "ISO 8752"], ["Pin Type", "Spring Pin"],
       ["Shaft Type", "Slotted"], ["Length", "20 mm"]]);
    expect(out).toContain("mtol-dim-withheld");
    expect(footer()).toBe(BETA);
  });

  it("nothing to add", () => {
    const out = open("/98105A077/", "Undersized Steel Dowel Pin", DOWEL_98105A077);
    expect(out).toContain("mtol-nothing");
    expect(footer()).toBe(BETA);
  });

  it("size not found", () => {
    const out = open("/97395A455/", "Precision Dowel Pin",
      [["Specifications Met", "ISO 2338"], ["Pin Type", "Dowel"]]);
    expect(out).toMatch(/Size not found on this page/);
    expect(footer()).toBe(BETA);
  });

  it("not covered (unidentified part)", () => {
    const out = open("/12345A6/", "Some Random Bracket Thing",
      [["Material", "Steel"], ["Length", "50 mm"]]);
    expect(out).toContain("not identified");
    expect(footer()).toBe(BETA);
  });

  it("not covered (inch spring pin citing ASME B18.8.4, no data held)", () => {
    const out = open("/92373A219/", "Slotted Spring Pin, 5/32\" Diameter",
      [["Pin Type", "Spring"], ["Shaft Type", "Slotted"], ["Diameter", '5/32"'],
       ["Specifications Met", "ASME B18.8.4"], ["System of Measurement", "Inch"]]);
    expect(out).toContain("mtol-nospec");
    expect(footer()).toBe(BETA);
  });

  it("sits outside the result area, so no state can overwrite it", () => {
    open("/12345A6/", "Some Random Bracket Thing", [["Material", "Steel"]]);
    expect(document.querySelector("#mtol-out .mtol-beta")).toBeNull();
    expect(document.querySelector("#mtol-body > .mtol-beta")).not.toBeNull();
  });
});
