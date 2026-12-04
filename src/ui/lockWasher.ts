/* ⭐ SPLIT LOCK WASHERS — ASME B18.21.1 Table 1, regular series (0.9.63, session 43). The first family
 * built from MISSING_STANDARDS.md, and the one a tester asked for (tester, `92146A007`, 2026-10-18).
 * Engine + provenance: src/engines/asmeLockWasher.ts, SOURCING_WASHERS.md.
 *
 * McMaster prints `ID`, `OD`, `Thickness` as bare numbers that are really Table 1's A max, B max and
 * T min. So the panel adds A min and W min, and labels the other two as the limits they are.
 *
 * ⛔ Served ONLY when the page cites ASME B18.21.1, is a split washer, inch, and its printed ID / OD /
 * Thickness equal one regular row — high-collar and extra-duty washers share the standard, not the
 * table. Anything else returns null (the generic "Washer — not covered yet") or a named NO SPEC. */
import type { DimensionSpec } from "../types";
import { getSpecs, productName } from "../detection/detect";
import {
  lookupLockWasher, lockWasherSizeKey, lockWasherMatchesPage, LOCK_WASHER_SIZES,
  ASME_B18_21_1_STANDARD, type LockWasherDims,
} from "../engines/asmeLockWasher";
import { renderDimensions, whyBlock, NO_SPEC } from "./dimensions";
import { renderSketch, calloutLabels } from "./sketch";

const STD = ASME_B18_21_1_STANDARD;

function noSpec(title: string, reason: string, why = ""): string {
  return '<div class="mtol-result"><div class="big">' + NO_SPEC + title + "</div>" +
    '<div class="sub" style="margin-top:6px">' + reason + "</div>" + whyBlock(why) + "</div>";
}

/* `0.148"` → 0.148. Decimal inches only: McMaster prints washer ID/OD/Thickness as decimals. */
function inch(v: string | undefined): number | null {
  const m = /^\s*(\d*\.\d+|\d+)\s*["″]/.exec(v || "");
  return m ? parseFloat(m[1]!) : null;
}

function band(key: string, label: string, symbol: string, nominal: number, min: number, max: number): DimensionSpec {
  return {
    key, callout: "", label, symbol, unit: "in", dp: 3, nominal, min, max,
    upperUm: Math.round((max - nominal) * 25400), lowerUm: Math.round((min - nominal) * 25400),
    source: STD,
  };
}

/* A one-sided limit: the standard states it and no other side — "max only" / "min only". */
function oneSided(key: string, label: string, symbol: string, v: number, side: "max" | "min", why: string): DimensionSpec {
  return { ...band(key, label, symbol, v, v, v), nominalOnly: why, singleLabel: side + " only" };
}

function served(d: LockWasherDims): string {
  const dims = [
    band("id", "Inside Ø", "A", d.aMax, d.aMin, d.aMax),
    oneSided("od", "Outside Ø", "B", d.bMax, "max",
      STD + " gives the outside Ø as a maximum only; the page’s OD is that maximum."),
    oneSided("thickness", "Section thickness, mean", "T", d.tMin, "min",
      STD + " gives the mean section thickness (tᵢ + tₒ)/2 as a minimum only; the page’s Thickness is that minimum."),
    oneSided("width", "Section width", "W", d.wMin, "min",
      STD + " gives the section width as a minimum only. McMaster doesn’t print it."),
  ];
  const why = STD + " Table 1, regular helical spring-lock washer, " + d.size + ". McMaster’s ID, OD and " +
    "Thickness are this row’s inside Ø maximum, outside Ø maximum and mean section thickness minimum, " +
    "exactly — which is how the page was matched to the regular series rather than high-collar or " +
    "extra-duty. Sources: AMES (2009 edition), AFT Fasteners (1999) and Conquest, agreeing on every " +
    "cell. The same table covers carbon, alloy and stainless washers; only the hardness differs.";
  /* The standard's letters (A B T W) are the callouts, one map for drawing and table — as on rings. */
  const keys = dims.map((x) => x.key);
  const symbols: Record<string, string> = {};
  for (const x of dims) if (x.symbol) symbols[x.key] = x.symbol;
  const labels = calloutLabels("split-washer", keys, symbols);
  const useSymbols = keys.every((k) => labels[k] === symbols[k]);
  const lettered = dims.map((x) => {
    const spec = { ...x, callout: labels[x.key]! };
    if (useSymbols) delete (spec as { symbol?: string }).symbol;
    return spec;
  });
  return '<div class="mtol-result">' +
    '<div class="mtol-section-title">Split lock washer tolerances — not on the page</div>' +
    renderSketch("split-washer", keys, labels) +
    renderDimensions(lettered, undefined, why).replace('<details class="mtol-why-more">',
      '<div class="sub">The page’s ID, OD and thickness are limits: ID max, OD max, thickness min.</div>' +
      '<details class="mtol-why-more">') +
    "</div>";
}

let servedSources: string | null = null;

function result(): string | null {
  servedSources = null;
  const s = getSpecs();
  const split = /split/i.test(s["Washer Type"] || "") || /\bsplit lock washers?\b/i.test(productName());
  if (!split) return null;
  if (!/ASME\s?B18\.21\.1(?![\d.])/i.test(s["Specifications Met"] || "")) return null;
  if (/metric/i.test(s["System of Measurement"] || "")) return null;
  const key = lockWasherSizeKey(s["For Screw Size"] || "");
  const row = key ? lookupLockWasher(key) : null;
  if (!row) {
    return noSpec("Split lock washer — size not in our table",
      "This size isn’t one our sources agree on.",
      "The " + STD + " regular table here covers " + LOCK_WASHER_SIZES[0] + " to " +
      LOCK_WASHER_SIZES[LOCK_WASHER_SIZES.length - 1] + "\", and only sizes at least two independent " +
      "sources list with the same numbers.");
  }
  const id = inch(s["ID"]), od = inch(s["OD"]), t = inch(s["Thickness"]);
  if (id == null || od == null || t == null || !lockWasherMatchesPage(row, id, od, t)) {
    return noSpec("Not the regular " + STD + " washer",
      "This washer’s printed sizes don’t match the regular-series row.",
      "Page vs " + STD + " regular, " + row.size + ": ID " + (id ?? "?") + " vs " + row.aMax + " max, OD " +
      (od ?? "?") + " vs " + row.bMax + " max, thickness " + (t ?? "?") + " vs " + row.tMin + " min. " +
      "High-collar and extra-duty washers are separate tables in the same standard, so the regular " +
      "tolerances aren’t shown.");
  }
  servedSources = "<b>" + STD + "</b> Table 1, regular helical spring-lock washers, " + row.size + ". " +
    "Inside Ø, outside Ø, mean section thickness and section width: AMES (2009 edition), AFT Fasteners " +
    "(1999) and Conquest, used only where at least two list the size and all agree. The ID, OD and " +
    "thickness McMaster prints were checked against the same row.";
  return served(row);
}

/** The panel's answer for a split lock washer page, or null when it isn't one we can speak to. */
export function lockWasherSection(): { html: string; sources: string | null } | null {
  const html = result();
  return html == null ? null : { html, sources: servedSources };
}
