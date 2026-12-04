/* Shoulder screw section (0.9.60, a tester on `90278A334`). Engine + sourcing:
 * src/engines/shoulderScrew.ts, SOURCING_SHOULDER.md.
 *
 * Two outputs, kept apart so panel.ts changes stay one line each:
 *   shoulderScrewSection() — the served table, or "" (then panel.ts's family headline runs);
 *   shoulderGapLine()      — the ONE visible line that headline shows on a shoulder screw we don't
 *                            serve, saying which kind of nothing it is (cited but the printed
 *                            dims aren't the standard's row · size not tabulated; "" if none cited).
 * ⛔ Shoulder Ø is never a row here: McMaster prints its own shoulder tolerance on every shoulder
 * screw, and a row echoing it is the "panel that only repeats the page" Niv ruled out. */
import type { DimensionSpec } from "../types";
import { specValue, groupedValue, detectThreadedFamily } from "../detection/detect";
import { renderDimensions } from "./dimensions";
import {
  matchB183, matchIso7379, b183ThreadLengthMinus, B183_SHOULDER_LENGTH_PM, type PrintedShoulder,
  SHOULDER_B183_STANDARD as B183, ISO7379_STANDARD as ISO,
} from "../engines/shoulderScrew";

/** 1/4" · 1 1/4" · 1-1/4" · 0.19" → inches; null on a mm value or nothing. */
function inchVal(v: string): number | null {
  if (!v || /\bmm\b/i.test(v)) return null;
  let m = v.match(/(\d+)\s*[-\s]\s*(\d+)\s*\/\s*(\d+)/);
  if (m) return parseInt(m[1]!, 10) + parseInt(m[2]!, 10) / parseInt(m[3]!, 10);
  m = v.match(/(\d+)\s*\/\s*(\d+)/);
  if (m) return parseInt(m[1]!, 10) / parseInt(m[2]!, 10);
  m = v.match(/(\d*\.?\d+)/);
  return m ? parseFloat(m[1]!) : null;
}
function mmVal(v: string): number | null {
  if (!v || !/\bmm\b/i.test(v)) return null;
  const m = v.match(/(\d*\.?\d+)/);
  return m ? parseFloat(m[1]!) : null;
}

function isShoulderScrew(): boolean { return detectThreadedFamily() === "Shoulder screw"; }

type Std = "b183" | "iso7379" | null;
/* `B18.3` but not `B18.3.3M` (a different, metric document) — the negative lookahead. */
function citedStandard(metric: boolean): Std {
  const spec = specValue("Specifications Met");
  if (!metric && /ASME\s?B18\.3(?![.\d])/i.test(spec)) return "b183";
  if (metric && /ISO\s?7379\b/i.test(spec)) return "iso7379";
  return null;
}

function printed(metric: boolean): PrintedShoulder {
  const val = metric ? mmVal : inchVal;
  return {
    shoulderDia: val(specValue("Shoulder Diameter")),
    thread: specValue("Thread Size"),
    headDia: val(groupedValue("Head", "Diameter") || specValue("Head Diameter")),
    headHeight: val(groupedValue("Head", "Height") || specValue("Head Height")),
    threadLength: val(specValue("Thread Length")),
  };
}

function spec(key: string, label: string, sym: string, unit: "mm" | "in", dp: number,
  nominal: number, min: number, max: number, source: string): DimensionSpec {
  const k = unit === "in" ? 25400 : 1000;
  return {
    key, callout: "", label, symbol: sym, unit, dp, nominal, max, min,
    upperUm: Math.round((max - nominal) * k), lowerUm: Math.round((min - nominal) * k), source,
  };
}
function maxOnly(s: DimensionSpec, why: string): DimensionSpec {
  return { ...s, min: s.max, nominal: s.max, upperUm: 0, lowerUm: 0, nominalOnly: why, singleLabel: "max only" };
}

function isMetricPage(): boolean { return /^M\d/i.test((specValue("Thread Size") || "").trim()); }

/** The served section, or "" when this isn't a shoulder screw we can serve. */
export function shoulderScrewSection(): string {
  if (!isShoulderScrew()) return "";
  const metric = isMetricPage();
  const std = citedStandard(metric);
  if (!std) return "";
  const p = printed(metric);
  const dims: DimensionSpec[] = [];
  let line = "";
  const why: string[] = [];
  if (std === "b183") {
    const { row } = matchB183(p);
    if (!row) return "";
    dims.push(spec("head-dia", "Head diameter", "A", "in", 3, row.aMax, row.aMin, row.aMax, B183));
    dims.push(spec("head-height", "Head height", "H", "in", 3, row.hMax, row.hMin, row.hMax, B183));
    const tl = b183ThreadLengthMinus(row.d);
    dims.push(spec("thread-length", "Thread length", "E", "in", 3, row.e, row.e - tl, row.e, B183));
    const lenNom = inchVal(specValue("Shoulder Length"));
    if (lenNom != null && !specValue("Shoulder Length Tolerance")) {
      dims.push(spec("length", "Shoulder length", "L", "in", 3, lenNom,
        lenNom - B183_SHOULDER_LENGTH_PM, lenNom + B183_SHOULDER_LENGTH_PM, B183));
    }
    line = "ASME B18.3, " + row.size + "\" row — matched on the page’s printed head and thread length.";
    why.push("ASME B18.3 gives thread length E as a basic size with a minus-only tolerance " +
      "(−0.020\" up to a 3/8\" shoulder, −0.030\" above) and the shoulder length as ±0.005\".",
      "Shoulder Ø isn’t repeated here: McMaster prints its own tolerance for it on the page.");
  } else {
    const { row } = matchIso7379(p);
    if (!row) return "";
    dims.push(maxOnly(spec("head-dia", "Head diameter", "dk", "mm", 2, row.dkMax, row.dkMax, row.dkMax, ISO),
      "ISO 7379’s minimum head Ø is in only one of my sources, so only the maximum is shown."));
    dims.push(spec("head-height", "Head height", "k", "mm", 2, row.kMax, row.kMin, row.kMax, ISO));
    dims.push(maxOnly(spec("thread-length", "Thread length", "b", "mm", 2, row.bMax, row.bMax, row.bMax, ISO),
      "ISO 7379’s minimum thread length is in only one of my sources, so only the maximum is shown."));
    line = "ISO 7379, " + row.thread + " row — matched on the page’s printed head.";
    why.push("<b>Max only</b> on head Ø and thread length: ISO 7379 gives a minimum for both, but each is " +
      "in only one of my sources, so I show the maximum alone.",
      "Shoulder Ø isn’t repeated here: McMaster prints its own tolerance for it, which is not ISO 7379’s f9 — " +
      "the page’s figure governs this part.");
  }
  return '<div class="mtol-section-title">Shoulder screw tolerances — not on the page</div>' +
    '<div class="sub">' + line + "</div>" +
    renderDimensions(dims, undefined, why.join(" "));
}

/** One visible line for the family headline on a shoulder screw we don't serve; "" otherwise. */
export function shoulderGapLine(): string {
  if (!isShoulderScrew()) return "";
  const metric = isMetricPage();
  const std = citedStandard(metric);
  /* No shoulder-screw standard cited: "" — the headline then says what the page does cite, or the
   * no-standard line (session 43). */
  if (!std) return "";
  const name = std === "b183" ? B183 : ISO;
  const { why } = std === "b183" ? matchB183(printed(metric)) : matchIso7379(printed(metric));
  return why === "dims"
    ? "It cites <b>" + name + "</b>, but its printed head or thread length isn’t that standard’s row — so I’m not quoting it."
    : "It cites <b>" + name + "</b>, but this size isn’t in the table I hold — so I’m not quoting it.";
}
