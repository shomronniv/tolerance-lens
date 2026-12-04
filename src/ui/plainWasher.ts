/* ⭐ FLAT WASHERS — ASME B18.21.1 Type B, narrow / regular / wide (0.9.63, session 43).
 * Engine + provenance: src/engines/asmePlainWasher.ts.
 *
 * McMaster prints `ID` and `OD` as the table's basic sizes, bare, and `Thickness` as a range that is
 * already the standard's min–max. So the panel adds the ID and OD bands; thickness is McMaster's row.
 *
 * ⛔ Served ONLY when the page cites ASME B18.21.1, is a flat washer, names its series (`ASME
 * Designation` narrow / regular / wide) and its printed ID / OD equal the row's basic sizes. Type A
 * (USS / SAE) is single-sourced and returns null — the generic "Washer — not covered yet". */
import type { DimensionSpec } from "../types";
import { getSpecs, productName } from "../detection/detect";
import { lockWasherSizeKey } from "../engines/asmeLockWasher";
import { lookupPlainWasher, plainSeries, ASME_B18_21_1_PLAIN, type PlainWasherDims } from "../engines/asmePlainWasher";
import { renderDimensions, whyBlock, NO_SPEC } from "./dimensions";
import { renderSketch, calloutLabels } from "./sketch";

const STD = ASME_B18_21_1_PLAIN;
const SERIES = { n: "narrow", r: "regular", w: "wide" } as const;

function noSpec(title: string, reason: string, why = ""): string {
  return '<div class="mtol-result"><div class="big">' + NO_SPEC + title + "</div>" +
    '<div class="sub" style="margin-top:6px">' + reason + "</div>" + whyBlock(why) + "</div>";
}
const inch = (v: string | undefined): number | null => {
  const m = /^\s*(\d*\.\d+|\d+)\s*["″]/.exec(v || "");
  return m ? parseFloat(m[1]!) : null;
};
/* `0.036" to 0.045"` */
function range(v: string | undefined): [number, number] | null {
  const m = /(\d*\.\d+)\s*["″]?\s*to\s*(\d*\.\d+)/i.exec(v || "");
  return m ? [parseFloat(m[1]!), parseFloat(m[2]!)] : null;
}
function spec(key: string, label: string, symbol: string, nominal: number, min: number, max: number, source: string): DimensionSpec {
  return {
    key, callout: "", label, symbol, unit: "in", dp: 3, nominal, min, max,
    upperUm: Math.round((max - nominal) * 25400), lowerUm: Math.round((min - nominal) * 25400), source,
  };
}

let servedSources: string | null = null;

function served(d: PlainWasherDims, series: keyof typeof SERIES, t: [number, number] | null): string {
  const size = d.key.split("|")[0]!;
  const dims: DimensionSpec[] = [spec("id", "Inside Ø", "A", d.idBasic, d.idMin, d.idMax, STD)];
  dims.push(d.odMin == null
    ? {
      ...spec("od", "Outside Ø", "B", d.odBasic, d.odBasic, d.odBasic, "not sourced"),
      withheld: "Our two Type B sources (AMES, CDE Fasteners) disagree on this size's outside Ø minimum, so no band is shown.",
      withheldShort: "Sources disagree — withheld.",
    }
    : spec("od", "Outside Ø", "B", d.odBasic, d.odMin, d.odMax, STD));
  dims.push(t
    ? spec("thickness", "Thickness", "C", (t[0] + t[1]) / 2, t[0], t[1], "McMaster")
    : spec("thickness", "Thickness", "C", (d.tMin + d.tMax) / 2, d.tMin, d.tMax, STD));
  const keys = dims.map((x) => x.key);
  const symbols: Record<string, string> = {};
  for (const x of dims) if (x.symbol) symbols[x.key] = x.symbol;
  const labels = calloutLabels("flat-washer", keys, symbols);
  const useSymbols = keys.every((k) => labels[k] === symbols[k]);
  const lettered = dims.map((x) => {
    const s = { ...x, callout: labels[x.key]! };
    if (useSymbols) delete (s as { symbol?: string }).symbol;
    return s;
  });
  const why = STD + " plain washer, " + SERIES[series] + " series, " + size + ". McMaster’s ID and OD are this " +
    "row’s basic sizes; the bands are the standard’s tolerances on them." +
    (t ? " The thickness range is McMaster’s own and is the standard’s C min–max." : "") +
    " Sources: AMES and CDE Fasteners (2009 edition), agreeing on every cell shown.";
  servedSources = "<b>" + STD + "</b> plain washer, " + SERIES[series] + " series, " + size + ". " +
    "Inside and outside Ø: AMES and CDE Fasteners, used only where both list the size and agree. " +
    "The ID, OD and thickness McMaster prints were checked against the same row.";
  return '<div class="mtol-result">' +
    '<div class="mtol-section-title">Flat washer tolerances — not on the page</div>' +
    renderSketch("flat-washer", keys, labels) + renderDimensions(lettered, undefined, why) + "</div>";
}

function result(): string | null {
  servedSources = null;
  const s = getSpecs();
  const flat = /^flat$/i.test((s["Washer Type"] || "").trim()) || /\bflat washers?\b/i.test(productName());
  if (!flat) return null;
  if (!/ASME\s?B18\.21\.1(?![\d.])/i.test(s["Specifications Met"] || "")) return null;
  const series = plainSeries(s["ASME Designation"] || "");
  if (!series) return null;     // Type A (USS / SAE) or unnamed: not held
  const key = lockWasherSizeKey(s["For Screw Size"] || s["Screw Size"] || "");
  const row = key ? lookupPlainWasher(key, series) : null;
  if (!row) {
    return noSpec("Flat washer — size not in our table", "This size isn’t one our sources agree on.",
      "The " + STD + " " + SERIES[series] + " table here covers No. 0 to 1 1/8\" where AMES and CDE Fasteners both list it.");
  }
  const id = inch(s["ID"]), od = inch(s["OD"]);
  const t = range(s["Thickness"]);
  const eq = (a: number | null, b: number) => a != null && Math.abs(a - b) < 0.0005;
  const tOk = !t || (eq(t[0], row.tMin) && eq(t[1], row.tMax));
  if (!eq(id, row.idBasic) || !eq(od, row.odBasic) || !tOk) {
    return noSpec("Not the " + STD + " " + SERIES[series] + " washer",
      "This washer’s printed sizes don’t match the " + SERIES[series] + "-series row.",
      "Page vs table: ID " + (id ?? "?") + " vs " + row.idBasic + ", OD " + (od ?? "?") + " vs " + row.odBasic +
      (t ? ", thickness " + t[0] + "–" + t[1] + " vs " + row.tMin + "–" + row.tMax : "") +
      ". It may be another series or a maker’s own washer, so no tolerance is added.");
  }
  return served(row, series, t);
}

/** The panel's answer for a Type B flat washer page, or null when it isn't one we can speak to. */
export function plainWasherSection(): { html: string; sources: string | null } | null {
  const html = result();
  return html == null ? null : { html, sources: servedSources };
}
