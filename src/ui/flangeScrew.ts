/* ⭐ METRIC HEX FLANGE SCREWS — ISO 4162 / ASME B18.2.3.4M (0.9.64, session 49).
 * Engine: src/engines/flangeScrew.ts.
 *
 * Served only when the page is metric, says `Fastener Head Type: Flanged, Hex`, cites ISO 4162 or ASME
 * B18.2.3.4M, and prints Width, Height and Flange Diameter equal to the row's s max, k max and dc max.
 * ⚠ McMaster's "Steel Flanged Hex Head Screws" mixes heads under one heading: 94453A336–338 (M8) print
 * 10 / 8.5 / 17 = the table, but 94453A332–335 print 10 / 8.6 / 16.8 and the M6 94453A329 prints a 6.9
 * height over k max 6.8 — those fail the gate and stay unserved. DIN 6921 pages (94036A) never get here.
 * No sketch yet: the hex-bolt drawing has no flange and would misdraw the part (see the sketch memory). */
import type { DimensionSpec } from "../types";
import { getSpecs, specValue, groupedValue, detectLengthMm } from "../detection/detect";
import { parseThreadSize } from "../engines/thread";
import { compute } from "../engines/iso286";
import { ISO_4759_1_LENGTH_STANDARD } from "../engines/screwLength";
import { lookupFlangeHead, citedFlangeStandard } from "../engines/flangeScrew";
/* Called at render time only, so the panel ↔ flangeScrew import cycle is safe. */
import { withheldLength } from "./panel";
import { renderGapRows } from "./dimensions";

function mm(v: string): number | null {
  if (!/\bmm\b/i.test(v || "")) return null;
  const m = (v || "").match(/(\d*\.?\d+)/);
  return m ? parseFloat(m[1]!) : null;
}
const eq = (a: number, b: number) => Math.abs(a - b) < 0.005;
function spec(key: string, label: string, nominal: number, min: number, max: number, source: string): DimensionSpec {
  return {
    key, callout: "", label, unit: "mm", dp: 2, nominal, min, max,
    upperUm: Math.round((max - nominal) * 1000), lowerUm: Math.round((min - nominal) * 1000), source,
  };
}
function oneSided(key: string, label: string, v: number, side: "max" | "min", why: string, source: string): DimensionSpec {
  return { ...spec(key, label, v, v, v, source), nominalOnly: why, singleLabel: side + " only" };
}

let servedSources: string | null = null;

export function flangeScrewSection(): string {
  servedSources = null;
  const s = getSpecs();
  const headType = s["Fastener Head Type"] || "";
  if (!/flange/i.test(headType) || !/hex/i.test(headType)) return "";
  if (/serrat/i.test(headType + " " + document.title)) return "";
  const specMet = s["Specifications Met"] || "";
  const std = citedFlangeStandard(specMet);
  if (!std) return "";
  const p = parseThreadSize(specValue("Thread Size"));
  if (!p || p.system !== "metric") return "";
  /* A page citing BOTH: they differ only at M16 (s min, e min) — serve neither standard there. */
  const both = /ISO\s?4162\b/i.test(specMet) && /ASME\s?B18\.2\.3\.4M\b/i.test(specMet);
  if (both && p.size === 16) return "";
  const row = lookupFlangeHead(std, p.size);
  const w = mm(groupedValue("Head", "Width") || specValue("Width"));
  const h = mm(groupedValue("Head", "Height") || specValue("Height"));
  const fd = mm(specValue("Flange Diameter"));
  if (!row || w == null || h == null || fd == null) return "";
  if (!eq(w, row.sMax) || !eq(h, row.kMax) || !eq(fd, row.dcMax)) return "";   // not this table's head

  const dims: DimensionSpec[] = [
    spec("across-flats", "Width across flats", row.sMax, row.sMin, row.sMax, std),
    oneSided("across-corners", "Width across corners", row.eMin, "min", std + " gives the width across corners as a minimum only.", std),
    oneSided("flange-dia", "Flange Ø", row.dcMax, "max", std + " gives the flange Ø as a maximum only; the page’s Flange Diameter is that maximum.", std),
    oneSided("head-height", "Head height (with flange)", row.kMax, "max", std + " gives the head height as a maximum only; the page’s Height is that maximum.", std),
  ];
  if (std === "ASME B18.2.3.4M") {
    dims.push(oneSided("wrenching-height", "Wrenching height", row.kwMin, "min",
      "ASME B18.2.3.4M gives the wrenching height (the hex above the flange a wrench can grip) as a minimum only. McMaster doesn’t print it.", std));
  }
  const lengthMm = detectLengthMm();
  if (lengthMm != null) {
    if (std === "ISO 4162" && lengthMm >= 10 - 1e-9 && lengthMm <= 160 + 1e-9) {
      try {
        const r = compute(lengthMm, "js15");
        dims.push(spec("length", "Length", lengthMm, r.lower_mm, r.upper_mm, ISO_4759_1_LENGTH_STANDARD));
      } catch { /* no row */ }
    } else {
      const wl = withheldLength(std === "ISO 4162"
        ? "ISO 4162 tabulates lengths from 10 to 160 mm; this screw is outside that range."
        : "I haven’t sourced ASME B18.2.3.4M’s length tolerance yet.", "mm", "Length limits withheld.");
      if (wl) dims.push(wl);
    }
  }
  servedSources = "<b>" + std + "</b> hex flange screw, " + p.label + ". " + (std === "ISO 4162"
    ? "Head: ISO 4162:1990 Table 1 and AFT Fasteners, agreeing on every number shown; length js15 (ISO 4759-1 grade A, which ISO 4162’s own length column equals). "
    : "Head: torqbolt and Machinery’s Handbook (B18.2.3.4M-2001, since withdrawn), agreeing on every number shown. ") +
    "The width, height and flange Ø McMaster prints were checked against the same row.";
  return '<div class="mtol-section-title">Tolerances — not on the page</div>' +
    renderGapRows(dims, std + " hex flange screw, " + p.label + ". McMaster’s width, height and flange Ø are this row’s " +
      "maxima exactly, which is how the page was matched to the table. Body Ø isn’t shown yet.");
}

export function flangeScrewSources(): string | null { return servedSources; }
