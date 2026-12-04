// Core shared types for the tolerance engines + detection/UI layers.
export type Units = "mm" | "in";

export type PartType =
  | "iso286"          // dowel pins / shafts (ISO 286 fits)
  | "spring-slotted"  // ISO 8752 / DIN 1481
  | "spring-coiled"   // ISO 8750 / 8748 / 8751
  | "thread"          // screws / nuts / threaded rods (ASME B1.1 / ISO 965) [Phase 2.1]
  | "bearing"         // ABEC / ISO 492 [Phase 2.2]
  | "unknown";

// One toleranced dimension the extension surfaces for a part.
export interface ToleranceResult {
  dimension: string;   // "Diameter", "Free OD (d2)", "Pitch dia", "Head height", ...
  nominalMm: number;
  upperUm: number;     // deviation, µm
  lowerUm: number;
  upperMm: number;     // absolute limit, mm
  lowerMm: number;
  label?: string;      // e.g. "m6 (shaft)"
  source: string;      // standard citation
  caveats?: string[];
}

// What the page parser extracts from a product-detail page.
export interface DetectionResult {
  isProductPage: boolean;
  partType: PartType;
  standardsCited: string[];
  nominalMm: number | null;
  hasShownTolerance: boolean;   // McMaster already prints a numeric tolerance -> out of gap
  threadClass?: string;         // e.g. "3A", "6g"
  dowelClass?: string;          // ISO 286 fit cited on the page, e.g. "m6", "h8"
  units: Units;
  specs: Record<string, string>;
}

/* ---- multi-dimension display (v0.7) -------------------------------------
 * `ToleranceResult` is the ENGINE-facing shape: always mm, always µm deviations.
 * `DimensionSpec` is the DISPLAY-facing shape: carries its own unit and precision, because a
 * screw's head diameter renders in inches to 4dp while a spring pin's free OD renders in mm to
 * 2dp. Keeping them separate stops display concerns leaking into the engines. */
export type Archetype =
  | "socket-head-cap" | "hex-bolt" | "hex-nut" | "flat-head"
  | "button-head" | "pan-head" | "set-screw" | "shoulder-screw"
  | "dowel-pin" | "spring-pin" | "grooved-head-pin" | "pull-out-pin"
  | "retaining-ring-ext" | "retaining-ring-int"
  | "bushing" | "flanged-bushing"
  | "split-washer" | "flat-washer";

export interface DimensionSpec {
  key: string;          // "head-dia" — stable id; also the sketch callout target
  callout: string;      // "A" — letter drawn on the sketch, "" if the part has no sketch yet
  label: string;        // "Head diameter"
  symbol?: string;      // the standard's own symbol, e.g. "d₂" — drives the limit labels
  /* "deg" (session 39): a countersink head angle. It shares a table with length rows, so it never
   * sets the table's unit header — every angle cell carries its own "°" instead (dimensions.ts). */
  unit: "mm" | "in" | "deg";
  dp: number;           // decimals to display
  nominal: number;      // all three in `unit`, not mm
  max: number;
  min: number;
  upperUm: number;      // deviations stay in µm regardless of display unit
  lowerUm: number;
  source: string;
  note?: string;
  /* ⭐ Set to say "this dimension exists, we know its nominal, and we are deliberately NOT giving
   * you limits" — the row renders with em-dashes and a reason instead of numbers.
   *
   * Added 2026-08-04 after Niv looked at a metric socket head cap screw, saw no length anywhere on
   * the drawing or in the table, and asked whether it was broken. It was not — metric length is
   * withheld because ISO 4759-1 isn't confirmed — but that was explained only in prose UNDER the
   * table, which is not where anyone looks for a missing row. A withheld dimension has to be
   * VISIBLE as a dimension, or "deliberately withheld" is indistinguishable from "forgotten". */
  withheld?: string;
  /* The ONE line shown under the table for a withheld row (session 39, Niv: "too much information
   * and explanation below the table, we need to reduce it dramatically … for all"). `withheld` keeps
   * the full reason, which moves into the collapsed "Why?" toggle and the row's tooltip. Omitted ⇒
   * the renderer uses the full reason's first sentence. */
  withheldShort?: string;
  /* ⭐ The OPPOSITE of `withheld`, and the distinction matters on screen: this dimension IS fully
   * sourced, the standard simply tabulates a bare nominal and no limits — so there is no band to
   * show. ASME B18.3's socket size `J` is the case that forced it (a key size, not a machined
   * feature). Optional reason string; the row renders normally, only the two limit cells mute.
   * ⚠ Do NOT reuse `withheld` for this. "not sourced" would be a false statement about a number
   * that came straight out of the standard, and the panel's whole credibility rests on that
   * distinction being exact. */
  nominalOnly?: string;
  /* What the muted limits cell says on a nominal-only row. Defaults to "nominal only"; a head
   * height the standard tabulates as a MAXIMUM ONLY (DIN 7991 k) or as a REFERENCE value (ASME
   * B18.3 / B18.6.3 flat-head H) says that instead — "nominal only" would misdescribe both. */
  singleLabel?: string;
}

export interface PartGeometry {
  archetype: Archetype;
  dimensions: DimensionSpec[];
  threadFit?: DimensionSpec;   // pitch Ø — rendered collapsed, secondary to the physical dims
}

// Every engine implements this so the panel can drive them uniformly.
export interface ToleranceEngine {
  id: string;
  standardLabel: string;
  appliesTo(d: DetectionResult): boolean;
  compute(d: DetectionResult, opts?: Record<string, unknown>): ToleranceResult[];
}
