/* Retaining-ring panel section — DIN 471 (shaft) / DIN 472 (bore), normal type.
 *
 * Kept out of panel.ts on purpose: panel.ts asks `retainingRingSection()` first on an unidentified
 * page and falls back to its own result when this returns null (any page that isn't a ring). A ring
 * that doesn't cite DIN 471/472 (inch ASME B18.27 / MS16624 rings, DIN 6799 E-clips, DIN 983/984 …)
 * gets "Retaining ring — not covered yet" naming what it cites.
 *
 * What it serves (engines/retainingRing.ts has the provenance): ring thickness s, free Ø d3, groove
 * Ø d2 and groove width m. McMaster prints the first three WITH tolerances and the groove width's
 * band on some pages only — so the page is our oracle: a printed band that disagrees with the DIN
 * table is shown AS McMaster's (never contradicted, never a NO SPEC for a number the page states),
 * and printed nominals that don't match the table row (heavy type, a different ring) withhold the
 * whole table. */
import { detectRetainingRing, type RingPage, type RingPrinted } from "../detection/retainingRing";
import {
  lookupRing, isGap, grooveWidth, ringSizes, RING_SOURCE, H13_SOURCE, lookupHeavyRing, HEAVY_SOURCE,
  type Band, type Gap, type RingRow,
} from "../engines/retainingRing";
import { renderDimensions, whyBlock, mmSpec, NO_SPEC } from "./dimensions";
import { renderSketch, calloutLabels } from "./sketch";
import type { Archetype, DimensionSpec } from "../types";

const EPS = 0.0005;
const same = (a: number, b: number) => Math.abs(a - b) < EPS;
const f = (x: number) => String(Math.round(x * 1000) / 1000);

/* Same markup as panel.ts `noSpecResult`, so a ring dead end looks like every other one. */
function noSpec(title: string, reason: string, why = ""): string {
  return '<div class="mtol-result"><div class="big">' + NO_SPEC + title + "</div>" +
    '<div class="sub" style="margin-top:6px">' + reason + "</div>" + whyBlock(why) + "</div>";
}

function withheld(
  key: string, label: string, symbol: string, nominal: number, reason: string, short: string,
): DimensionSpec {
  return {
    key, callout: "", label, symbol, unit: "mm", dp: 2, nominal, max: nominal, min: nominal,
    upperUm: 0, lowerUm: 0, source: "not sourced", withheld: reason, withheldShort: short,
  };
}

/** One toleranced row: the DIN band; the page's own band where it prints a different one; withheld
 *  where our sources disagree. */
function bandRow(
  key: string, label: string, symbol: string, b: Band | Gap, page: RingPrinted,
): DimensionSpec | null {
  if (isGap(b)) {
    const nominal = page.value ?? b.nom;
    if (nominal == null) return null;
    return withheld(key, label, symbol, nominal,
      "Our sources disagree on this tolerance (" + b.gap + " mm), so I won’t pick one." +
      (page.tol ? " McMaster prints its own band for this part." : ""),
      "Sources disagree — withheld.");
  }
  const [nom, max, min] = b;
  if (page.tol) {
    const lo = nom + page.tol[0], hi = nom + page.tol[1];
    /* Session 42 (Niv, on 98455A120): this row used to be withheld — a NO SPEC for the groove width
     * the page prints a few lines up (0 to +0.15 mm vs H13's +0.14). The page is what the part is
     * sold to, so its band is the row, attributed to McMaster; Why? names the DIN figure. */
    if (!same(lo, min) || !same(hi, max)) {
      const spec = mmSpec(key, label, nom, lo, hi, { symbol, source: "McMaster" });
      spec.note = label + ": McMaster prints " + f(lo) + " to " + f(hi) + " mm for this part; the DIN table " +
        "gives " + f(min) + " to " + f(max) + " mm. The row shows McMaster’s band — the page is what this " +
        "part is sold to.";
      return spec;
    }
  }
  return mmSpec(key, label, nom, min, max, { symbol, source: RING_SOURCE });
}

/** Page nominals that don't match the table row — a heavy-type or otherwise different ring. */
function mismatches(p: RingPage, row: RingRow): string[] {
  const out: string[] = [];
  const check = (name: string, page: number | null, table: Band | Gap | number) => {
    const t = typeof table === "number" ? table : isGap(table) ? table.nom : table[0];
    if (page != null && t != null && !same(page, t)) out.push(name + " " + f(page) + " mm (table " + f(t) + ")");
  };
  check("groove Ø", p.groove.value, row.d2);
  check("groove width", p.grooveWidth.value, row.m);
  check("ring free Ø", p.free.value, row.d3);
  check("ring thickness", p.thickness.value, row.s);
  return out;
}

/** The ring section, plus what the panel's Sources block should say for THIS ring. `sources` is
 *  null on every dead end — the panel then shows its full inventory as before. */
export interface RingSection { html: string; sources: string | null }

export function retainingRingSection(): RingSection | null {
  const html = retainingRingResult();
  return html == null ? null : { html, sources: servedSources };
}

/* Set by the one path that renders the table; every other return leaves it null. */
let servedSources: string | null = null;

/* Session 42: Sources on a ring page was the extension-wide inventory — pins, dowels, ISO 286, every
 * head standard — with DIN 471/472 as entry thirty. This is the ring's own provenance, in the order
 * the table shows it. */
function ringSources(
  std: string, internal: boolean, d1: number, part: string, checked: boolean, fromPage: string[],
): string {
  return "<b>" + std + "</b> normal type (" + (internal ? "DIN 472:2017" : "DIN 471:2011") + "), " +
    f(d1) + " mm " + part + ". Ring thickness s and free Ø d₃: globalfastener, Westfield Fasteners and " +
    "Rotor Clip, used only where all three agree. Groove Ø d₂: Westfield and Rotor Clip, agreeing. " +
    "Groove width m: tolerance class H13, computed from ISO 286-1." +
    (checked ? " The tolerances McMaster prints on this page were checked against the same row." : "") +
    (fromPage.length ? " " + fromPage.join(", ") + ": McMaster’s own band, as printed on this page." : "");
}

/* ⭐ HEAVY TYPE (session 43). Served only when the page's four printed nominals equal the heavy row
 * (see HEAVY_* in the engine: one table source, so the page is the second). s, d3 and d2 keep the
 * band McMaster prints — labelled as McMaster's; the groove width, which McMaster prints bare, gets
 * DIN's H13 band. A page that prints all four bands gets the nothing-to-add block (no echo). */
function heavyResult(p: RingPage, std: "DIN 471" | "DIN 472", internal: boolean, part: string): string {
  const title = "Heavy-type " + std + " ring";
  if (p.d1 == null) {
    return noSpec("Size not found on this page", "I couldn’t read the " + part + " Ø this ring is for, so I won’t guess its row.");
  }
  const h = lookupHeavyRing(std, p.d1);
  if (!h) {
    return noSpec(title + " — " + f(p.d1) + " mm not in our table",
      "This size isn’t in the heavy-type table held here.",
      "The " + std + " heavy-type table covers " + (internal ? "20" : "15") + "–100 mm.");
  }
  const pairs: [string, number | null, number][] = [
    ["groove Ø", p.groove.value, h.d2], ["groove width", p.grooveWidth.value, h.m],
    ["ring free Ø", p.free.value, h.d3], ["ring thickness", p.thickness.value, h.s],
  ];
  const off = pairs.filter(([, v, t]) => v == null || !same(v, t))
    .map(([n, v, t]) => n + " " + (v == null ? "not printed" : f(v) + " mm") + " (table " + f(t) + ")");
  if (off.length) {
    return noSpec("Not the " + std + " heavy-type ring",
      "This ring’s printed sizes don’t match the heavy-type row.",
      "Page vs " + std + " heavy type at " + f(p.d1) + " mm: " + off.join("; ") + ". It may be a maker’s " +
      "own design, so no DIN tolerance is added.");
  }
  const fromPage = (key: string, label: string, symbol: string, x: RingPrinted): DimensionSpec | null =>
    x.value != null && x.tol
      ? mmSpec(key, label, x.value, x.value + x.tol[0], x.value + x.tol[1], { symbol, source: "McMaster" })
      : null;
  const dims: DimensionSpec[] = [];
  const push = (d: DimensionSpec | null) => { if (d) dims.push(d); };
  push(fromPage("free-dia", internal ? "Free outside Ø" : "Free inside Ø", "d₃", p.free));
  push(fromPage("thickness", "Ring thickness", "s", p.thickness));
  push(fromPage("groove-dia", "Groove Ø", "d₂", p.groove));
  const w = fromPage("groove-width", "Groove width", "m", p.grooveWidth);
  if (w) push(w);
  else {
    const [nom, max, min] = grooveWidth(h.m);
    push(mmSpec("groove-width", "Groove width", nom, min, max, { symbol: "m", source: H13_SOURCE }));
  }
  const archetype: Archetype = internal ? "retaining-ring-int" : "retaining-ring-ext";
  const keys = dims.map((d) => d.key);
  const symbols: Record<string, string> = {};
  for (const d of dims) if (d.symbol) symbols[d.key] = d.symbol;
  const labels = calloutLabels(archetype, keys, symbols);
  const useSymbols = keys.every((k) => labels[k] === symbols[k]);
  const lettered = dims.map((d) => {
    const spec = { ...d, callout: labels[d.key]! };
    if (useSymbols) delete (spec as { symbol?: string }).symbol;
    return spec;
  });
  const why = std + " heavy type, " + f(p.d1) + " mm " + part + ". The page’s printed sizes are the heavy-type " +
    "row exactly (" + HEAVY_SOURCE + "). Ring thickness, free Ø and groove Ø are McMaster’s own bands; " +
    "the groove width is H13 (ISO 286-1), the class DIN gives it — McMaster prints it without a tolerance.";
  if (!w) servedSources = "<b>" + std + "</b> heavy type, " + f(p.d1) + " mm " + part + ". Row matched on the page’s " +
    "four printed sizes (fasten.it heavy-type table). Groove width m: tolerance class H13, computed from ISO 286-1. " +
    "Ring thickness, free Ø and groove Ø: McMaster’s own bands, as printed on this page.";
  return '<div class="mtol-result">' + renderSketch(archetype, keys, labels) +
    renderDimensions(lettered, undefined, why) + "</div>";
}

function retainingRingResult(): string | null {
  servedSources = null;
  const p = detectRetainingRing();
  if (!p) return null;
  if (!p.standard) {
    /* Inch (ASME B18.27, MS16624/16625), E-clips, lugged rings …: name the family and what the page
     * cites, and say which rings ARE covered — never borrow a DIN row for them. */
    return noSpec("Retaining ring — not covered yet",
      (p.cited ? "This ring cites <b>" + p.cited + "</b>; only" : "Only") + " DIN 471 / DIN 472 rings are covered.",
      "Its tolerances aren’t in this extension yet, so there is nothing I can quote for it. Inch rings " +
      "and other ring styles follow different tables from DIN 471 / 472.");
  }
  const std = p.standard;
  const internal = std === "DIN 472";
  const part = internal ? "bore" : "shaft";
  if (p.kind !== (internal ? "internal" : "external")) {
    return noSpec("Ring type doesn’t match " + std,
      "The page cites <b>" + std + "</b> (a " + part + " ring) for a " + (p.kind ?? "unnamed") +
      " ring, so I can’t tell which table applies.");
  }
  if (p.heavy) return heavyResult(p, std, internal, part);
  if (p.style && !/tapered/i.test(p.style)) {
    return noSpec(p.style + " retaining ring — not covered yet",
      "Only the standard tapered-section " + std + " ring is included.");
  }
  if (p.d1 == null) {
    return noSpec("Size not found on this page",
      "I couldn’t read the " + part + " Ø this ring is for, so I won’t guess its row.");
  }
  const row = lookupRing(std, p.d1);
  if (!row) {
    const sizes = ringSizes(std);
    return noSpec(std + " " + f(p.d1) + " mm — not in our table",
      "This size isn’t one our sources agree on.",
      "The " + std + " table here covers " + sizes[0] + "–" + sizes[sizes.length - 1] + " mm, and only " +
      "sizes at least two independent sources list with the same numbers. A size one source lists, " +
      "or one outside that range, is left out rather than guessed.");
  }
  const off = mismatches(p, row);
  if (off.length) {
    return noSpec("Not the " + std + " normal-type ring",
      "This ring’s printed sizes don’t match the normal-type row.",
      "Page vs " + std + " normal type at " + f(p.d1) + " mm: " + off.join("; ") + ". It may be the heavy " +
      "type or a maker’s own design, so the normal-type tolerances aren’t shown.");
  }

  const dims: DimensionSpec[] = [];
  const push = (d: DimensionSpec | null) => { if (d) dims.push(d); };
  push(bandRow("free-dia", internal ? "Free outside Ø" : "Free inside Ø", "d₃", row.d3, p.free));
  push(bandRow("thickness", "Ring thickness", "s", row.s, p.thickness));
  push(bandRow("groove-dia", "Groove Ø", "d₂", row.d2, p.groove));
  const width = bandRow("groove-width", "Groove width", "m", grooveWidth(row.m), p.grooveWidth);
  if (width && !width.withheld && width.source !== "McMaster") width.source = H13_SOURCE;
  push(width);

  /* Same single-source-of-truth lettering as the spring pins: the standard's symbols as callouts,
   * one map for the drawing and the table. */
  const archetype: Archetype = internal ? "retaining-ring-int" : "retaining-ring-ext";
  const keys = dims.map((d) => d.key);
  const symbols: Record<string, string> = {};
  for (const d of dims) if (d.symbol) symbols[d.key] = d.symbol;
  const labels = calloutLabels(archetype, keys, symbols);
  const useSymbols = keys.every((k) => labels[k] === symbols[k]);
  const lettered = dims.map((d) => {
    const spec = { ...d, callout: labels[d.key]! };
    if (useSymbols) delete (spec as { symbol?: string }).symbol;
    return spec;
  });

  const checked = [p.free, p.thickness, p.groove, p.grooveWidth].filter((x) => x.tol).length;
  const fromPage = dims.filter((d) => d.source === "McMaster");
  const why = std + " normal type, " + f(p.d1) + " mm " + part + ". Ring and groove limits: " + RING_SOURCE +
    " (groove Ø from Westfield and Rotor Clip). DIN’s groove width is H13 (ISO 286-1)" +
    (p.grooveWidth.tol ? "." : " — McMaster prints it without a tolerance.") +
    (checked ? " The tolerances McMaster prints were checked against the same table." : "") +
    " A 2026 edition of " + std + " is announced; these are the 2011 / 2017 tables." +
    fromPage.map((d) => " " + d.note).join("");
  servedSources = ringSources(std, internal, p.d1, part, checked > 0, fromPage.map((d) => d.label));
  return '<div class="mtol-result">' + renderSketch(archetype, keys, labels) +
    renderDimensions(lettered, undefined, why) + "</div>";
}
