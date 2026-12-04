/* ⭐ HEX SOCKET SET SCREWS, INCH — ASME B18.3 (0.9.63, session 43). Engine + provenance:
 * src/engines/setScrew.ts (cup point, length) and src/engines/hexSocket.ts (socket J by key size).
 *
 * McMaster prints `Drive Size`, `Length` and `Tip Type: Cup` bare (`91375A018`, live 2026-11-01). The
 * panel adds the socket J band for the printed key, the length tolerance, and — on a cup tip — the cup
 * point diameter C.
 *
 * ⛔ Served ONLY on an inch set screw page that cites ASME B18.3 with a hex drive. Metric set screws
 * (ISO 4026–4029) aren't sourced: they keep the family headline. */
import type { DimensionSpec } from "../types";
import { getSpecs, detectThreadedFamily, detectThreadClass, specValue } from "../detection/detect";
import { unifiedControlledDiameter } from "../engines/thread";
import { b183Socket, parseDriveSize } from "../engines/hexSocket";
import { setScrewSizeKey, cupPoint, setScrewLengthTol, B183_SET_STANDARD } from "../engines/setScrew";
import { renderGapRows, inchDp } from "./dimensions";
import { renderSketch, calloutLabels } from "./sketch";

/* `1/8"`, `1 1/2"`, `0.322"` → inches. */
function inchLength(v: string): number | null {
  const t = (v || "").replace(/["″]/g, "").trim();
  let m = /^(\d+)[\s-]+(\d+)\/(\d+)$/.exec(t);
  if (m) return +m[1]! + +m[2]! / +m[3]!;
  m = /^(\d+)\/(\d+)$/.exec(t);
  if (m) return +m[1]! / +m[2]!;
  m = /^(\d*\.?\d+)$/.exec(t);
  return m ? parseFloat(m[1]!) : null;
}

function spec(key: string, label: string, nominal: number, min: number, max: number, dp: number): DimensionSpec {
  return {
    key, callout: "", label, unit: "in", dp, nominal, min, max,
    upperUm: Math.round((max - nominal) * 25400), lowerUm: Math.round((min - nominal) * 25400),
    source: B183_SET_STANDARD,
  };
}

let servedSources: string | null = null;

/** The set-screw table, or "" when this isn't an inch hex-socket set screw citing B18.3. */
export function setScrewSection(): string {
  servedSources = null;
  if (detectThreadedFamily() !== "Set screw") return "";
  const s = getSpecs();
  if (!/ASME\s?B18\.3(?![\d.])/i.test(s["Specifications Met"] || "")) return "";
  if (!/inch/i.test(s["System of Measurement"] || "")) return "";
  const drive = parseDriveSize(specValue("Drive Size"), "in");
  const socket = drive != null ? b183Socket(drive) : null;
  const key = setScrewSizeKey(specValue("Thread Size"));
  const cup = /^cup$/i.test((s["Tip Type"] || "").trim()) && key ? cupPoint(key) : null;
  const len = inchLength(specValue("Length"));
  const tol = len != null ? setScrewLengthTol(len) : null;

  /* Thread major Ø: the same B1.1 limits as "Thread fit — advanced", and only where those are served. */
  const major = unifiedControlledDiameter(specValue("Thread Size"), detectThreadClass() ?? "");

  const dims: DimensionSpec[] = [];
  if (major) {
    dims.push({
      ...spec("major-dia", "Thread major Ø", major.basic, major.min, major.max, 4),
      source: major.source,
    });
  }
  if (socket) dims.push(spec("socket-size", "Hex socket", socket.nominal, socket.min, socket.max, 4));
  if (cup) dims.push(spec("cup-dia", "Cup point Ø", (cup.max + cup.min) / 2, cup.min, cup.max, 3));
  if (len != null) {
    dims.push(tol != null
      /* inchDp, not a fixed 3: 3/16" at 3 places read 0.188 with limits 0.177–0.198 (true 0.1775–0.1975). */
      ? spec("length", "Length", len, len - tol, len + tol, inchDp(len, len - tol, len + tol))
      : {
        ...spec("length", "Length", len, len, len, 3), source: "not sourced",
        withheld: "Only one source gives ASME B18.3's length tolerance for set screws over 6 in. (±0.06 in.), so it isn't shown.",
        withheldShort: "Over 6 in. — single-sourced, withheld.",
      });
  }
  if (!dims.some((d) => !d.withheld)) return "";

  /* ASME's own letters as callouts — D thread major Ø, J socket, C cup point, L length — one map for drawing and table. */
  const symbols: Record<string, string> = { "major-dia": "D", "socket-size": "J", "cup-dia": "C", "length": "L" };
  const keys = dims.map((d) => d.key);
  const L = calloutLabels("set-screw", keys, symbols);
  const lettered = dims.map((d) => ({ ...d, callout: L[d.key]! }));
  const why = "ASME B18.3 hexagon socket set screw" + (key ? ", " + key : "") + ". " +
    (major ? "Thread major Ø D: ASME B1.1, class " + detectThreadClass() + ". " : "") + "Socket J is B18.3's limit for the " +
    "printed key size, made oversize so a nominal key always enters. " +
    (cup ? "Cup point C: torqbolt, AFT Fasteners and fasten.it, agreeing. " : "") +
    "Length tolerance: ±0.01 in. to 5/8 in. long, ±0.02 to 2 in., ±0.03 to 6 in. (AFT Fasteners and torqbolt).";
  servedSources = "<b>ASME B18.3</b> hexagon socket set screws" + (key ? ", " + key : "") + ". " + (major ? "Thread major Ø: " + major.source + ". " : "") + "Socket J by key size " +
    "(amesweb and torqbolt). Cup point Ø: torqbolt, AFT Fasteners and fasten.it, used only where all agree. " +
    "Length tolerance: AFT Fasteners and torqbolt.";
  /* The drawing follows the page's own length and Ø: see the set-screw block in sketch.ts. */
  const majorIn = inchLength(specValue("Screw Size Decimal Equivalent")) ?? major?.basic ?? null;
  const proportions = majorIn ? {
    majorIn,
    ...(len != null ? { lengthOverDia: len / majorIn } : {}),
    ...(cup ? { cupOverDia: (cup.max + cup.min) / 2 / majorIn } : {}),
    ...(socket ? { socketOverDia: socket.nominal / majorIn } : {}),
  } : {};
  return '<div class="mtol-section-title">Tolerances — not on the page</div>' +
    renderSketch("set-screw", keys, L, { setScrew: proportions }) + renderGapRows(lettered, why);
}

/** Sources line for the page when the set-screw table rendered (read after `setScrewSection()`). */
export function setScrewSources(): string | null { return servedSources; }
