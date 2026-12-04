// @vitest-environment jsdom
/* Sketch system (S2).
 *
 * The load-bearing test here is the KEY <-> CALLOUT INVARIANT (PLAN §2.3): every dimension key an
 * archetype declares must have a mark in its SVG, and every mark must correspond to a declared key.
 * Without it a newly sourced dimension renders in the table with a callout letter that points at
 * nothing on the drawing — or the drawing labels a dimension the table never shows. Both read as
 * the extension being wrong about the part.
 */
import { describe, it, expect, beforeEach } from "vitest";
import {
  renderSketch, calloutLetters, calloutLabels, wireSketch, CANONICAL_KEYS, SKETCHED_ARCHETYPES,
} from "../src/ui/sketch";
import { renderDimensions, mmSpec } from "../src/ui/dimensions";
import type { Archetype } from "../src/types";

function mount(html: string): HTMLElement {
  document.body.innerHTML = '<div id="r">' + html + "</div>";
  return document.getElementById("r")!;
}
function markKeys(svg: string): string[] {
  return Array.from(mount(svg).querySelectorAll(".mtol-sk-mark"))
    .map((n) => n.getAttribute("data-dim-key")!);
}

describe("key <-> callout invariant", () => {
  for (const a of SKETCHED_ARCHETYPES) {
    const keys = CANONICAL_KEYS[a]!;

    it(a + ": every declared key draws a mark", () => {
      expect(markKeys(renderSketch(a, keys)).sort()).toEqual([...keys].sort());
    });

    it(a + ": every mark is a declared key", () => {
      for (const k of markKeys(renderSketch(a, keys))) expect(keys).toContain(k);
    });

    it(a + ": each mark's letter matches the one the table would print", () => {
      const letters = calloutLetters(a, keys);
      const root = mount(renderSketch(a, keys));
      for (const k of keys) {
        const g = root.querySelector('.mtol-sk-mark[data-dim-key="' + k + '"]')!;
        expect(g.querySelector(".mtol-sk-letter")!.textContent).toBe(letters[k]);
      }
    });
  }
});

describe("calloutLetters", () => {
  it("assigns A, B in the archetype's canonical order, not the caller's", () => {
    // Reversed input must still put diameter first — the panel builds specs in engine order,
    // which is not necessarily drawing order.
    expect(calloutLetters("dowel-pin", ["length", "diameter"]))
      .toEqual({ diameter: "A", length: "B" });
  });

  it("gives a lone dimension the letter A, not the letter it holds in the full set", () => {
    expect(calloutLetters("dowel-pin", ["length"])).toEqual({ length: "A" });
  });

  it("still letters a key the sketch doesn't know, so the row is never dropped", () => {
    const L = calloutLetters("dowel-pin", ["diameter", "point-height"]);
    expect(L["diameter"]).toBe("A");
    expect(L["point-height"]).toBe("B");
  });
});

describe("renderSketch", () => {
  it("draws only the callouts whose keys are present", () => {
    // Length isn't wired for every family yet; the sketch must degrade to Ø only.
    expect(markKeys(renderSketch("dowel-pin", ["diameter"]))).toEqual(["diameter"]);
  });

  it("returns nothing for an archetype with no sketch yet", () => {
    expect(renderSketch("set-screw" as Archetype, ["head-dia"])).toBe("");
  });

  it("returns nothing when no key is drawable, rather than an empty frame", () => {
    expect(renderSketch("dowel-pin", ["point-height"])).toBe("");
  });

  it("tells screen readers the drawing is not to scale", () => {
    expect(renderSketch("dowel-pin", ["diameter"])).toContain("not to scale");
  });
});

describe("row <-> callout highlighting", () => {
  let root: HTMLElement;
  beforeEach(() => {
    const dims = [
      mmSpec("diameter", "Diameter", 6, 5.998, 6.006, { source: "ISO 286-1", callout: "A" }),
      mmSpec("length", "Length", 30, 29.8, 30.2, { source: "test", callout: "B" }),
    ];
    root = mount(renderSketch("dowel-pin", ["diameter", "length"]) + renderDimensions(dims));
    wireSketch(root);
  });

  const row = (k: string) => root.querySelector('tr[data-dim-key="' + k + '"]')!;
  const mark = (k: string) => root.querySelector('.mtol-sk-mark[data-dim-key="' + k + '"]')!;
  const fire = (el: Element, type: string) => el.dispatchEvent(new Event(type));
  const lit = (el: Element) => el.classList.contains("mtol-dim-active");

  it("hovering a row lights up its callout", () => {
    fire(row("length"), "mouseenter");
    expect(lit(mark("length"))).toBe(true);
    expect(lit(mark("diameter"))).toBe(false);
  });

  it("hovering a callout lights up its row — the direction that answers “which Ø is this?”", () => {
    fire(mark("diameter"), "mouseenter");
    expect(lit(row("diameter"))).toBe(true);
  });

  it("clears the highlight on mouseleave", () => {
    fire(row("length"), "mouseenter");
    fire(row("length"), "mouseleave");
    expect(lit(mark("length"))).toBe(false);
  });
});

/* ────────────────────────────────────────────────────────────────────────────────────────────
 * Callouts as the STANDARD's symbols (Niv's call, 2026-08-04), and the geometry it forced.
 * ──────────────────────────────────────────────────────────────────────────────────────────── */
describe("symbol callouts", () => {
  const KEYS = ["head-dia", "head-height", "socket-size", "body-dia", "length"];
  const ISO = { "head-dia": "dk", "head-height": "k", "socket-size": "s", "body-dia": "ds", length: "l" };

  it("uses the standard's symbols when every dimension has one", () => {
    const L = calloutLabels("socket-head-cap", KEYS, ISO);
    expect(L).toEqual(ISO);
  });

  it("falls back to letters if ANY dimension lacks a symbol — no half-symbol drawings", () => {
    const partial = { ...ISO, "socket-size": "" };
    const L = calloutLabels("socket-head-cap", KEYS, partial);
    expect(L["head-dia"]).toBe("A");
    expect(L["length"]).toBe("E");
  });

  it("falls back to letters if two dimensions would share a symbol", () => {
    const clashing = { ...ISO, "body-dia": "dk" };
    expect(calloutLabels("socket-head-cap", KEYS, clashing)["head-dia"]).toBe("A");
  });

  /* 🐞🐞 Found by RENDERING, not by reasoning — THREE TIMES NOW, on three different edges:
   *   v0.7.3  socket-head-cap head-Ø badge (cx=9) overflowed LEFT to x=-3 once `dk` widened it.
   *   v0.7.7  spring-pin diameter badge (cx=199) overflowed RIGHT to 211 once `d₁` widened it.
   *   v0.7.7  spring-pin/dowel-pin length badge (cy=93) overflowed the BOTTOM to 101.5 for ANY
   *           label — clipped for every length callout ever drawn.
   *
   * ⭐ THE ORIGINAL VERSION OF THIS TEST CHECKED ONE ARCHETYPE ON ONE AXIS, which is exactly why
   * the second and third bugs survived it. A guard scoped to the case that motivated it only
   * proves that case — the same lesson as D5's F4b attribution guard. It now sweeps EVERY
   * sketched archetype on BOTH axes, with symbols long enough to widen the pill. */
  const LONG: Record<string, string> = {
    // 3 chars: longer than any symbol shipped today, so the margins keep headroom.
    diameter: "d₁x", length: "l₁x", "free-od": "d₁x",
    "head-dia": "dkx", "head-height": "kx", "socket-size": "sx", "body-dia": "dsx",
    // S5. ⚠ Without these two the hex-bolt marks would fall back to the 2-char "xx" default and
    // get WEAKER headroom coverage than every other archetype — a guard that silently exempts the
    // newest case, which is the exact failure §0a-13 was written about.
    "across-flats": "sxx", "across-corners": "exx",
  };
  for (const a of SKETCHED_ARCHETYPES) {
    const keys = CANONICAL_KEYS[a]!;
    it(a + ": every badge stays inside the viewBox on BOTH axes", () => {
      const labels: Record<string, string> = {};
      for (const k of keys) labels[k] = LONG[k] ?? "xx";
      const svg = mount(renderSketch(a, [...keys], labels)).querySelector("svg")!;
      const [minX, minY, w, h] = svg.getAttribute("viewBox")!.split(/\s+/).map(Number);
      const badges = Array.from(svg.querySelectorAll("rect.mtol-sk-badge"));
      expect(badges.length).toBe(keys.length);
      for (const b of badges) {
        const x = Number(b.getAttribute("x"));
        const y = Number(b.getAttribute("y"));
        const bw = Number(b.getAttribute("width"));
        const bh = Number(b.getAttribute("height"));
        expect(x).toBeGreaterThanOrEqual(minX!);
        expect(y).toBeGreaterThanOrEqual(minY!);
        expect(x + bw).toBeLessThanOrEqual(minX! + w!);
        expect(y + bh).toBeLessThanOrEqual(minY! + h!);
      }
    });
  }

  it("a one-character symbol keeps the original circular footprint", () => {
    const svg = mount(renderSketch("socket-head-cap", ["head-height"], { "head-height": "k" }))
      .querySelector("svg")!;
    const b = svg.querySelector("rect.mtol-sk-badge")!;
    expect(Number(b.getAttribute("width"))).toBe(17);
    expect(Number(b.getAttribute("height"))).toBe(17);
  });
});

/* Session 42: the ring face was a plain C with two dots outside it. DIN 471 / DIN 472 draw the lugs
 * on the side that does NOT seat in the groove — IN on a bore ring, OUT on a shaft ring — and that is
 * what tells the two apart at a glance. The lug holes sit in the lugs, so their position pins it. */
describe("retaining ring face: lugs point the right way", () => {
  // Holes are sub-paths "M(cx-r),cy a2.6,…" punched through the ring body (evenodd).
  const holes = (a: Archetype) => {
    const d = mount(renderSketch(a, ["free-dia"], { "free-dia": "d₃" }))
      .querySelector("path.mtol-sk-body")!.getAttribute("d")!;
    return Array.from(d.matchAll(/M([\d.]+),([\d.]+) a2\.6/g))
      .map((m) => ({ x: Number(m[1]) + 2.6, y: Number(m[2]) }));
  };

  it("bore ring (DIN 472): both lug holes inside the ring's round outside (R 33 at 48,52)", () => {
    const h = holes("retaining-ring-int");
    expect(h).toHaveLength(2);
    for (const { x, y } of h) expect(Math.hypot(x - 48, y - 52)).toBeLessThan(33 - 2.6);
  });

  it("shaft ring (DIN 471): both lug holes outside the ring's round inside (r 24 at 48,50)", () => {
    const h = holes("retaining-ring-ext");
    expect(h).toHaveLength(2);
    for (const { x, y } of h) expect(Math.hypot(x - 48, y - 50)).toBeGreaterThan(24 + 2.6);
  });
});
