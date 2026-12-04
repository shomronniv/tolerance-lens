/* Sleeve-bearing spec tables, read live in the Browser pane (session 40 side session, 2026-10-21).
 * Rows are VERBATIM from McMaster's product-detail spec table — label and value exactly as printed,
 * same order, compliance rows included. ⛔ Don't tidy them: a fixture that drifts from the page
 * proves nothing (the 98108A210 lesson in MEMORY.md). */
import type { SpecRow } from "./specTable";

/** 6679K12 — Dry-Running Metal-Reinforced PTFE Sleeve Bearing, with Steel Shell, Bronze-Backed,
 *  for 8 mm Shaft Diameter, 10 mm Long. Cites NO standard; prints its OD band and length band. */
export const BUSH_6679K12_TITLE = "Dry-Running Metal-Reinforced PTFE Sleeve Bearing";
export const BUSH_6679K12: SpecRow[] = [
  ["Lubrication", "Not Required"],
  ["Performance", "Dry Running, Ultra Low Friction, High Load, High Temperature, Low Temperature"],
  ["Backing Material", "Bronze"],
  ["Construction", "Reinforced"],
  ["Material", "PTFE"],
  ["Shell Material", "Steel"],
  ["For Shaft Diameter", "8 mm"],
  ["For Housing ID", "10 mm"],
  ["Length", "10 mm"],
  ["Length Tolerance", "-0.25 mm to 0.25 mm"],
  ["Dynamic Radial Load Capacity @ Speed", "620 lb. @ 120 rpm"],
  ["Temperature Range", "-320° F to 530° F"],
  ["Bearing Type", "Plain"],
  ["For Load Direction", "Radial"],
  ["For Shaft Type", "Round"],
  ["ID", "8 mm"],
  ["ID Minimum Tolerance", "Not Rated"],
  ["ID Maximum Tolerance", "Not Rated"],
  ["OD", "10.025 mm"],
  ["OD Tolerance", "0 mm to 0.03 mm"],
  ["P Max", "36,000 psi"],
  ["Plain Bearing Type", "Sleeve"],
  ["PV Max", "50,000"],
  ["Shaft Mount Type", "Slip Fit"],
  ["System of Measurement", "Metric"],
  ["V Max", "390 sfpm"],
  ["Country of Origin", "Germany"],
  ["DFARS Compliance", "Specialty Metals COTS-Exempt"],
  ["Export Control Classification Number (ECCN)", "EAR99"],
  ["REACH Compliance", "REACH (EC 1907/2006) (06/25/2025, 250 SVHC) Compliant"],
  ["RoHS Compliance", "RoHS 3 (2015/863/EU) Compliant"],
  ["Schedule B Number", "848330.8090"],
  ["U.S.–Mexico–Canada Agreement (USMCA) Qualifying", "No"],
];
