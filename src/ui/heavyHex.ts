/* ⭐ HEAVY HEX BOLTS / SCREWS, INCH — ASME B18.2.1 (0.9.63, session 43). Engine: src/engines/heavyHex.ts.
 *
 * `detectHexHeadStyle()` turns every "heavy" page away from the regular hex tables on purpose; this
 * section is where those pages land. Served only when the page says `Hex Head Profile: Heavy`, is inch,
 * cites ASME B18.2.1 and its printed head width equals the heavy table's F. The head height is served
 * when it is the heavy BOLT's or the heavy SCREW's basic (each two sources); any other height is withheld. */
import type { DimensionSpec } from "../types";
import { getSpecs, specValue, groupedValue } from "../detection/detect";
import { parseThreadSize } from "../engines/thread";
import { lookupHeavyHex, B1821_HEAVY, HEAVY_GE_SOURCE } from "../engines/heavyHex";
import { asmeB1821Length } from "../engines/screwLength";
import { detectLengthInch } from "../detection/detect";
/* Called at render time only, so the panel ↔ heavyHex import cycle is safe. */
import { gateBodyDia, withheldLength } from "./panel";
import { renderGapRows } from "./dimensions";
import { renderSketch, calloutLabels } from "./sketch";

function inch(v: string): number | null {
  const t = (v || "").replace(/["″]/g, "").trim();
  let m = /^(\d+)[\s-]+(\d+)\/(\d+)$/.exec(t);
  if (m) return +m[1]! + +m[2]! / +m[3]!;
  m = /^(\d+)\/(\d+)$/.exec(t);
  if (m) return +m[1]! / +m[2]!;
  m = /^(\d*\.?\d+)$/.exec(t);
  return m ? parseFloat(m[1]!) : null;
}
const eq = (a: number, b: number) => Math.abs(a - b) < 0.0006;
function spec(key: string, label: string, symbol: string, nominal: number, min: number, max: number): DimensionSpec {
  return {
    /* dp 4 like the regular hex table, so a Heavy-tagged regular head and a real heavy head read alike. */
    key, callout: "", label, symbol, unit: "in", dp: 4, nominal, min, max,
    upperUm: Math.round((max - nominal) * 25400), lowerUm: Math.round((min - nominal) * 25400), source: B1821_HEAVY,
  };
}

let servedSources: string | null = null;

export function heavyHexSection(): string {
  servedSources = null;
  const s = getSpecs();
  if (!/^heavy$/i.test((s["Hex Head Profile"] || "").trim()) || !/hex/i.test(s["Fastener Head Type"] || "")) return "";
  if (!/ASME\s?B18\.2\.1(?![\d.])/i.test(s["Specifications Met"] || "")) return "";
  const p = parseThreadSize(specValue("Thread Size"));
  if (!p || p.system !== "unified") return "";
  const row = lookupHeavyHex(p.size);
  const w = inch(groupedValue("Head", "Width") || specValue("Width"));
  const h = inch(groupedValue("Head", "Height") || specValue("Height"));
  if (!row || w == null || !eq(w, row.fMax)) return "";   // not the heavy table's head: say nothing new

  let product: "bolt" | "screw" | null = null;
  const dims: DimensionSpec[] = [
    spec("across-flats", "Width across flats", "F", row.fMax, row.fMin, row.fMax),
    /* Session 46 — G is the same for heavy bolt and screw (four tables agree), so it never waits on H. */
    { ...spec("across-corners", "Width across corners", "G", row.gMax, row.gMin, row.gMax), source: HEAVY_GE_SOURCE },
  ];
  if (h != null) {
    if (eq(h, row.boltH)) { product = "bolt"; dims.push(spec("head-height", "Head height", "H", h, row.boltHMin, row.boltHMax)); }
    else if (eq(h, row.screwH)) { product = "screw"; dims.push(spec("head-height", "Head height", "H", h, row.screwHMin, row.screwHMax)); }
    else {
      dims.push({
        ...spec("head-height", "Head height", "H", h, h, h), source: "not sourced",
        withheld: "The printed head height isn't the heavy hex bolt's or screw's basic height, so no limits are shown.",
        withheldShort: "Head height limits withheld.",
      });
    }
  }
  /* E and length differ between heavy BOLT and SCREW (a bolt's body and length may run over nominal, a
   * screw's never), so both wait on the product the head height resolved — and say so when it didn't. */
  const unresolved = "The head height didn't tell a heavy hex bolt from a heavy hex screw, and B18.2.1 gives them different limits here.";
  if (product) {
    dims.push(gateBodyDia({
      ...spec("body-dia", "Body diameter", "E", row.d, row.eMin, product === "bolt" ? row.boltEMax : row.screwEMax),
      source: HEAVY_GE_SOURCE,
    }, "ASME B18.2.1"));
  } else {
    dims.push({
      ...spec("body-dia", "Body diameter", "E", row.d, row.d, row.d), source: "not sourced",
      withheld: unresolved, withheldShort: "Bolt or screw? Body Ø withheld.",
    });
  }
  const lengthIn = detectLengthInch();
  if (lengthIn != null) {
    const r = product ? asmeB1821Length(product === "bolt" ? "hex-bolt" : "hex-cap-screw", row.d, lengthIn) : null;
    if (r) {
      dims.push({ ...spec("length", "Length", "L", r.nominal, r.min, r.max), source: r.standard });
    } else {
      const why = !product ? unresolved
        : "ASME B18.2.1 leaves this cell blank: at 7/8\" and larger it tabulates no length tolerance for " +
          "fasteners 1\" or shorter. I'm not interpolating one from its neighbours.";
      const w = withheldLength(why, "in", "Length limits withheld.");
      if (w) dims.push(w);
    }
  }
  const keys = dims.map((d) => d.key);
  const L = calloutLabels("hex-bolt", keys,
    { "across-flats": "F", "across-corners": "G", "head-height": "H", "body-dia": "E", "length": "L" });
  const lettered = dims.map((d) => {
    const x = { ...d, callout: L[d.key]! };
    delete (x as { symbol?: string }).symbol;
    return x;
  });
  servedSources = "<b>ASME B18.2.1</b> heavy hex, " + p.label + ". Width across flats: torqbolt (heavy hex screws) and " +
    "AFT Fasteners (heavy hex bolts), which agree — B18.2.1 gives both the same head width. " +
    (product === "screw" ? "Screw head height: Boltport and torqbolt (heavy hex screws). "
      : product === "bolt" ? "Bolt head height: AFT and torqbolt. " : "") +
    "Width across corners and body diameter: AFT and Boltport (heavy hex bolts), torqbolt and Boltport (heavy hex screws). " +
    (product === "screw" ? "Length: B18.2.1's screw length table, matched cell for cell by torqbolt's heavy hex screw page. "
      : product === "bolt" ? "Length: B18.2.1's bolt length table, matched cell for cell by AFT's heavy hex bolt page. " : "") +
    "The width McMaster prints was checked against the same row.";
  return '<div class="mtol-section-title">Tolerances — not on the page</div>' +
    renderSketch("hex-bolt", keys, L) +
    renderGapRows(lettered, "ASME B18.2.1 heavy hex " + (product ?? "head") + ", " + p.label + ". The page’s width is the " +
      "heavy table’s F exactly, which is how it was told from a regular hex head" +
      (product ? "; its head height is the heavy " + product + "’s basic, which is how it was told from a heavy " +
        (product === "bolt" ? "screw" : "bolt") : "") + ". Two sources agree on every number.");
}

export function heavyHexSources(): string | null { return servedSources; }
