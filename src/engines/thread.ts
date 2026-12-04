/* Thread pitch-diameter tolerances — the ~100k-SKU gap.
 *
 * McMaster cites a thread class ("Unified Standard Class 3A", "6g") and omits the numeric
 * pitch-diameter limits. Pitch diameter IS the dimension the class actually controls, so it
 * is the number to surface.
 *
 * DATA PROVENANCE (values are facts; layouts are not copied):
 *  - Unified (ASME B1.1) pitch diameters, classes 2A/3A/2B/3B, #0-80 through 1-1/2-18:
 *    cross-checked between TWO independent published tables that agree on all 75 rows —
 *    Osborn Products "Standard Inch Pitch Diameters" and Swanson Gage "Unified Pitch
 *    Diameters" (Tables I & II).
 *  - Metric (ISO 965) pitch diameters, 4g/6g external and 4H/6H internal, M1.6–M39:
 *    Swanson Gage Tables IV & V. Independently corroborated by the ISO 965 construction
 *    rules: basic d2 = d − 0.649519·P and fundamental deviation es(g) = −(15 + 11·P) µm
 *    reproduce every row (checked in tests/thread.test.ts).
 *
 * NOT included yet (deliberately — no unverified numbers):
 *  - major/minor diameter limits, 1A/1B classes, UNJ/UNR variants, position e/f,
 *    head & socket dimensional tolerances (ASME B18.3 / B18.2).
 */

export type ThreadSystem = "unified" | "metric";

export interface ThreadLimits {
  designation: string;    // "1/4\"-28 UNF"
  cls: string;            // "3A"
  system: ThreadSystem;
  units: "in" | "mm";
  role: "external" | "internal";
  basic: number;          // basic pitch diameter
  max: number;
  min: number;
  tol: number;
  source: string;
}

/* ---- Unified (ASME B1.1) -------------------------------------------------
 * [label, D(basic major, in), tpi, series, basicPD, 2Bmax, 3Bmax, 3Amax, 3Amin, 2Amax, 2Amin]
 * Internal minimum pitch diameter = basic for both 2B and 3B. */
type UnRow = [string, number, number, string, number, number, number, number, number, number, number];

export const UN_TABLE: UnRow[] = [
  ["#0", 0.060, 80, "UNF", 0.0519, 0.0542, 0.0536, 0.0519, 0.0506, 0.0514, 0.0496],
  ["#1", 0.073, 64, "UNC", 0.0629, 0.0655, 0.0648, 0.0629, 0.0614, 0.0623, 0.0603],
  ["#1", 0.073, 72, "UNF", 0.0640, 0.0665, 0.0659, 0.0640, 0.0626, 0.0634, 0.0615],
  ["#2", 0.086, 56, "UNC", 0.0744, 0.0772, 0.0765, 0.0744, 0.0728, 0.0738, 0.0717],
  ["#2", 0.086, 64, "UNF", 0.0759, 0.0786, 0.0779, 0.0759, 0.0744, 0.0753, 0.0733],
  ["#3", 0.099, 48, "UNC", 0.0855, 0.0885, 0.0877, 0.0855, 0.0838, 0.0848, 0.0825],
  ["#3", 0.099, 56, "UNF", 0.0874, 0.0902, 0.0895, 0.0874, 0.0858, 0.0867, 0.0845],
  ["#4", 0.112, 40, "UNC", 0.0958, 0.0991, 0.0982, 0.0958, 0.0939, 0.0950, 0.0925],
  ["#4", 0.112, 48, "UNF", 0.0985, 0.1016, 0.1008, 0.0985, 0.0967, 0.0978, 0.0954],
  ["#5", 0.125, 40, "UNC", 0.1088, 0.1121, 0.1113, 0.1088, 0.1069, 0.1080, 0.1054],
  ["#5", 0.125, 44, "UNF", 0.1102, 0.1134, 0.1126, 0.1102, 0.1083, 0.1095, 0.1070],
  ["#6", 0.138, 32, "UNC", 0.1177, 0.1214, 0.1204, 0.1177, 0.1156, 0.1169, 0.1141],
  ["#6", 0.138, 40, "UNF", 0.1218, 0.1252, 0.1243, 0.1218, 0.1198, 0.1210, 0.1184],
  ["#8", 0.164, 32, "UNC", 0.1437, 0.1475, 0.1465, 0.1437, 0.1415, 0.1428, 0.1399],
  ["#8", 0.164, 36, "UNF", 0.1460, 0.1496, 0.1487, 0.1460, 0.1439, 0.1452, 0.1424],
  ["#10", 0.190, 24, "UNC", 0.1629, 0.1672, 0.1661, 0.1629, 0.1604, 0.1619, 0.1586],
  ["#10", 0.190, 32, "UNF", 0.1697, 0.1736, 0.1726, 0.1697, 0.1674, 0.1688, 0.1658],
  ["#12", 0.216, 24, "UNC", 0.1889, 0.1933, 0.1922, 0.1889, 0.1863, 0.1879, 0.1845],
  ["#12", 0.216, 28, "UNF", 0.1928, 0.1970, 0.1959, 0.1928, 0.1904, 0.1918, 0.1886],
  ["#12", 0.216, 32, "UNEF", 0.1957, 0.1998, 0.1988, 0.1957, 0.1933, 0.1948, 0.1917],
  ["1/4", 0.250, 20, "UNC", 0.2175, 0.2224, 0.2211, 0.2175, 0.2147, 0.2164, 0.2127],
  ["1/4", 0.250, 28, "UNF", 0.2268, 0.2311, 0.2300, 0.2268, 0.2243, 0.2258, 0.2225],
  ["1/4", 0.250, 32, "UNEF", 0.2297, 0.2339, 0.2328, 0.2297, 0.2273, 0.2287, 0.2255],
  ["5/16", 0.3125, 18, "UNC", 0.2764, 0.2817, 0.2803, 0.2764, 0.2734, 0.2752, 0.2712],
  ["5/16", 0.3125, 24, "UNF", 0.2854, 0.2902, 0.2890, 0.2854, 0.2827, 0.2843, 0.2806],
  ["5/16", 0.3125, 32, "UNEF", 0.2922, 0.2964, 0.2953, 0.2922, 0.2898, 0.2912, 0.2880],
  ["3/8", 0.375, 16, "UNC", 0.3344, 0.3401, 0.3387, 0.3344, 0.3311, 0.3331, 0.3287],
  ["3/8", 0.375, 24, "UNF", 0.3479, 0.3528, 0.3516, 0.3479, 0.3450, 0.3468, 0.3430],
  ["3/8", 0.375, 32, "UNEF", 0.3547, 0.3591, 0.3580, 0.3547, 0.3522, 0.3537, 0.3503],
  ["7/16", 0.4375, 14, "UNC", 0.3911, 0.3972, 0.3957, 0.3911, 0.3876, 0.3897, 0.3850],
  ["7/16", 0.4375, 20, "UNF", 0.4050, 0.4104, 0.4091, 0.4050, 0.4019, 0.4037, 0.3995],
  ["7/16", 0.4375, 28, "UNEF", 0.4143, 0.4189, 0.4178, 0.4143, 0.4116, 0.4132, 0.4096],
  ["1/2", 0.500, 12, "UN", 0.4459, 0.4529, 0.4511, 0.4459, 0.4419, 0.4443, 0.4389],
  ["1/2", 0.500, 13, "UNC", 0.4500, 0.4565, 0.4548, 0.4500, 0.4463, 0.4485, 0.4435],
  ["1/2", 0.500, 20, "UNF", 0.4675, 0.4731, 0.4717, 0.4675, 0.4643, 0.4662, 0.4619],
  ["1/2", 0.500, 28, "UNEF", 0.4768, 0.4816, 0.4804, 0.4768, 0.4740, 0.4757, 0.4720],
  ["9/16", 0.5625, 12, "UNC", 0.5084, 0.5152, 0.5135, 0.5084, 0.5045, 0.5068, 0.5016],
  ["9/16", 0.5625, 18, "UNF", 0.5264, 0.5323, 0.5308, 0.5264, 0.5230, 0.5250, 0.5205],
  ["9/16", 0.5625, 24, "UNEF", 0.5354, 0.5405, 0.5392, 0.5354, 0.5325, 0.5342, 0.5303],
  ["5/8", 0.625, 11, "UNC", 0.5660, 0.5732, 0.5714, 0.5660, 0.5619, 0.5644, 0.5589],
  ["5/8", 0.625, 18, "UNF", 0.5889, 0.5949, 0.5934, 0.5889, 0.5854, 0.5875, 0.5828],
  ["5/8", 0.625, 24, "UNEF", 0.5979, 0.6031, 0.6018, 0.5979, 0.5949, 0.5967, 0.5927],
  ["11/16", 0.6875, 24, "UNEF", 0.6604, 0.6656, 0.6643, 0.6604, 0.6574, 0.6592, 0.6552],
  ["3/4", 0.750, 10, "UNC", 0.6850, 0.6927, 0.6907, 0.6850, 0.6806, 0.6832, 0.6773],
  ["3/4", 0.750, 16, "UNF", 0.7094, 0.7159, 0.7143, 0.7094, 0.7056, 0.7079, 0.7029],
  ["3/4", 0.750, 20, "UNEF", 0.7175, 0.7232, 0.7218, 0.7175, 0.7142, 0.7162, 0.7118],
  ["13/16", 0.8125, 20, "UNEF", 0.7800, 0.7857, 0.7843, 0.7800, 0.7767, 0.7787, 0.7743],
  ["7/8", 0.875, 9, "UNC", 0.8028, 0.8110, 0.8089, 0.8028, 0.7981, 0.8009, 0.7946],
  ["7/8", 0.875, 14, "UNF", 0.8286, 0.8356, 0.8339, 0.8286, 0.8245, 0.8270, 0.8216],
  ["7/8", 0.875, 20, "UNEF", 0.8425, 0.8482, 0.8468, 0.8425, 0.8392, 0.8412, 0.8368],
  ["15/16", 0.9375, 20, "UNEF", 0.9050, 0.9109, 0.9094, 0.9050, 0.9016, 0.9036, 0.8991],
  ["1", 1.000, 8, "UNC", 0.9188, 0.9276, 0.9254, 0.9188, 0.9137, 0.9168, 0.9100],
  ["1", 1.000, 12, "UNF", 0.9459, 0.9535, 0.9516, 0.9459, 0.9415, 0.9441, 0.9382],
  ["1", 1.000, 14, "UNS", 0.9536, 0.9609, 0.9590, 0.9536, 0.9494, 0.9519, 0.9463],
  ["1", 1.000, 20, "UNEF", 0.9675, 0.9734, 0.9719, 0.9675, 0.9641, 0.9661, 0.9616],
  ["1-1/16", 1.0625, 12, "UN", 1.0084, 1.0158, 1.0139, 1.0084, 1.0042, 1.0067, 1.0010],
  ["1-1/16", 1.0625, 18, "UNEF", 1.0264, 1.0326, 1.0310, 1.0264, 1.0228, 1.0250, 1.0203],
  ["1-1/8", 1.125, 7, "UNC", 1.0322, 1.0416, 1.0393, 1.0322, 1.0268, 1.0300, 1.0228],
  ["1-1/8", 1.125, 12, "UNF", 1.0709, 1.0787, 1.0768, 1.0709, 1.0664, 1.0691, 1.0631],
  ["1-1/8", 1.125, 18, "UNEF", 1.0889, 1.0951, 1.0935, 1.0889, 1.0853, 1.0875, 1.0828],
  ["1-3/16", 1.1875, 12, "UN", 1.1334, 1.1409, 1.1390, 1.1334, 1.1291, 1.1317, 1.1259],
  ["1-3/16", 1.1875, 18, "UNEF", 1.1514, 1.1577, 1.1561, 1.1514, 1.1478, 1.1499, 1.1450],
  ["1-1/4", 1.250, 7, "UNC", 1.1572, 1.1668, 1.1644, 1.1572, 1.1517, 1.1550, 1.1476],
  ["1-1/4", 1.250, 12, "UNF", 1.1959, 1.2039, 1.2019, 1.1959, 1.1913, 1.1941, 1.1879],
  ["1-1/4", 1.250, 18, "UNEF", 1.2139, 1.2202, 1.2186, 1.2139, 1.2103, 1.2124, 1.2075],
  ["1-5/16", 1.3125, 12, "UN", 1.2584, 1.2659, 1.2640, 1.2584, 1.2541, 1.2567, 1.2509],
  ["1-5/16", 1.3125, 18, "UNEF", 1.2764, 1.2827, 1.2811, 1.2764, 1.2728, 1.2749, 1.2700],
  ["1-3/8", 1.375, 6, "UNC", 1.2667, 1.2771, 1.2745, 1.2667, 1.2607, 1.2643, 1.2563],
  ["1-3/8", 1.375, 12, "UNF", 1.3209, 1.3291, 1.3270, 1.3209, 1.3162, 1.3190, 1.3127],
  ["1-3/8", 1.375, 18, "UNEF", 1.3389, 1.3452, 1.3436, 1.3389, 1.3353, 1.3374, 1.3325],
  ["1-7/16", 1.4375, 12, "UN", 1.3834, 1.3910, 1.3891, 1.3834, 1.3790, 1.3816, 1.3757],
  ["1-7/16", 1.4375, 18, "UNEF", 1.4014, 1.4079, 1.4062, 1.4014, 1.3977, 1.3999, 1.3949],
  ["1-1/2", 1.500, 6, "UNC", 1.3917, 1.4022, 1.3996, 1.3917, 1.3856, 1.3893, 1.3812],
  ["1-1/2", 1.500, 12, "UNF", 1.4459, 1.4542, 1.4522, 1.4459, 1.4411, 1.4440, 1.4376],
  ["1-1/2", 1.500, 18, "UNEF", 1.4639, 1.4704, 1.4687, 1.4639, 1.4602, 1.4624, 1.4574],
];

/* ---- Metric (ISO 965) ----------------------------------------------------
 * [d(mm), P(mm), basicD2, extMax(4g&6g), ext4gMin, ext6gMin, int4HMax, int6HMax]
 * Internal minimum pitch diameter = basic (tolerance position H). */
type MetricRow = [number, number, number, number, number, number, number, number];

export const METRIC_TABLE: MetricRow[] = [
  [1.6, 0.35, 1.373, 1.354, 1.314, 1.291, 1.426, 1.458],
  [1.8, 0.35, 1.573, 1.554, 1.514, 1.491, 1.626, 1.658],
  [2, 0.4, 1.740, 1.721, 1.679, 1.654, 1.796, 1.830],
  [2.2, 0.45, 1.908, 1.888, 1.843, 1.817, 1.968, 2.003],
  [2.5, 0.45, 2.208, 2.188, 2.143, 2.117, 2.268, 2.303],
  [3, 0.5, 2.675, 2.655, 2.607, 2.580, 2.738, 2.775],
  [3.5, 0.6, 3.110, 3.089, 3.036, 3.004, 3.181, 3.222],
  [4, 0.7, 3.545, 3.523, 3.467, 3.433, 3.620, 3.663],
  [4.5, 0.75, 4.013, 3.991, 3.935, 3.901, 4.088, 4.131],
  [5, 0.8, 4.480, 4.456, 4.396, 4.361, 4.560, 4.605],
  [6, 1, 5.350, 5.324, 5.253, 5.212, 5.445, 5.500],
  [7, 1, 6.350, 6.324, 6.253, 6.212, 6.445, 6.500],
  [8, 1.25, 7.188, 7.160, 7.085, 7.042, 7.288, 7.348],
  [8, 1, 7.350, 7.324, 7.253, 7.212, 7.445, 7.500],
  [10, 1.5, 9.026, 8.994, 8.909, 8.862, 9.138, 9.206],
  [10, 1.25, 9.188, 9.160, 9.085, 9.042, 9.288, 9.348],
  [12, 1.75, 10.863, 10.829, 10.734, 10.679, 10.988, 11.063],
  [12, 1.25, 11.188, 11.160, 11.075, 11.028, 11.300, 11.368],
  [14, 2, 12.701, 12.663, 12.563, 12.503, 12.833, 12.913],
  [14, 1.5, 13.026, 12.994, 12.904, 12.854, 13.144, 13.216],
  [16, 2, 14.701, 14.663, 14.563, 14.503, 14.833, 14.913],
  [16, 1.5, 15.026, 14.994, 14.904, 14.854, 15.144, 15.216],
  [18, 2.5, 16.376, 16.334, 16.228, 16.164, 16.516, 16.600],
  [18, 1.5, 17.026, 16.994, 16.904, 16.854, 17.144, 17.216],
  [20, 2.5, 18.376, 18.334, 18.228, 18.164, 18.516, 18.600],
  [20, 1.5, 19.026, 18.994, 18.904, 18.854, 19.144, 19.216],
  [22, 2.5, 20.376, 20.334, 20.228, 20.164, 20.516, 20.600],
  [22, 1.5, 21.026, 20.994, 20.904, 20.854, 21.144, 21.216],
  [24, 3, 22.051, 22.003, 21.878, 21.803, 22.221, 22.316],
  [24, 2, 22.701, 22.663, 22.557, 22.493, 22.841, 22.925],
  [27, 3, 25.051, 25.003, 24.878, 24.803, 25.221, 25.316],
  [27, 2, 25.701, 25.663, 25.557, 25.493, 25.841, 25.925],
  [30, 3.5, 27.727, 27.674, 27.542, 27.462, 27.907, 28.007],
  [30, 2, 28.701, 28.663, 28.557, 28.493, 28.841, 28.925],
  [33, 3.5, 30.727, 30.674, 30.542, 30.462, 30.907, 31.007],
  [33, 2, 31.701, 31.663, 31.557, 31.493, 31.841, 31.925],
  [36, 4, 33.402, 33.342, 33.202, 33.118, 33.592, 33.702],
  [36, 3, 34.051, 34.003, 33.878, 33.803, 34.221, 34.316],
  [39, 4, 36.402, 36.342, 36.202, 36.118, 36.592, 36.702],
  [39, 3, 37.051, 37.003, 36.878, 36.803, 37.221, 37.316],
];

/* ---- Metric MAJOR (external) and MINOR (internal) diameter — session 35 ------------------------
 * The two diameters the tolerance class actually controls besides pitch Ø: an external thread's
 * major Ø (limits d_max / d_min) and an internal thread's minor Ø (D1_min / D1_max).
 * [d, P, majorMax(6g), majorMin(6g), minorMin(6H), minorMax(6H)]
 *
 * PROVENANCE — same rows as METRIC_TABLE above (M1.6–M39, coarse + the fine pitches it holds):
 *  1. ASME B1.13M-1995 limiting dimensions (M profile), engineersedge.com/hardware/
 *     metric-external-thread-sizes*.htm and metric-internal-thread-sizes*.htm — all rows parsed from
 *     the HTML, not retyped.
 *  2. amesweb.info/Screws/metric-thread-chart.aspx (same ancestry as 1; 54 rows diffed, 0 differences).
 *  3. ⭐ DIN 13 fine-thread extract (Berger Tools, assets.berger-tools.co.uk/pdfs/metric_iso-fine_threads.pdf)
 *     read with tools/pdfLayout.mjs — an INDEPENDENT standard-derived sheet: 31 fine-pitch rows,
 *     6g major and 6H minor, 0 differences against 1. Ganter's DIN 13 extract (M3–M5) also agrees.
 *  Structural check (tests/thread.test.ts): major Td and minor TD1 are functions of the PITCH alone —
 *  every row sharing a pitch shares its tolerance — so a misprint shows up as an outlier.
 * ⛔ NOT served: external MINOR Ø and internal MAJOR Ø. ASME B1.13M (flat-form d1) and ISO 965/DIN 13
 *    (d3) tabulate different minor Ø for the same bolt (M8x1: 6.891 vs 6.747), and the internal major
 *    has no upper limit in ISO. Quoting either would be quoting one standard to a buyer of the other.
 * ⛔ 4H / 4H5H internal (grade-4 TD1) and 4g minor-grade variants are not served; 4g shares 6g's major. */
type MetricDiaRow = [number, number, number, number, number, number];
const METRIC_DIA: MetricDiaRow[] = [
  [1.6, 0.35, 1.581, 1.496, 1.221, 1.321],
  [1.8, 0.35, 1.781, 1.696, 1.421, 1.521],
  [2, 0.4, 1.981, 1.886, 1.567, 1.679],
  [2.2, 0.45, 2.180, 2.080, 1.713, 1.838],
  [2.5, 0.45, 2.480, 2.380, 2.013, 2.138],
  [3, 0.5, 2.980, 2.874, 2.459, 2.599],
  [3.5, 0.6, 3.479, 3.354, 2.850, 3.010],
  [4, 0.7, 3.978, 3.838, 3.242, 3.422],
  [4.5, 0.75, 4.478, 4.338, 3.688, 3.878],
  [5, 0.8, 4.976, 4.826, 4.134, 4.334],
  [6, 1, 5.974, 5.794, 4.917, 5.153],
  [7, 1, 6.974, 6.794, 5.917, 6.153],
  [8, 1.25, 7.972, 7.760, 6.647, 6.912],
  [8, 1, 7.974, 7.794, 6.917, 7.153],
  [10, 1.5, 9.968, 9.732, 8.376, 8.676],
  [10, 1.25, 9.972, 9.760, 8.647, 8.912],
  [12, 1.75, 11.966, 11.701, 10.106, 10.441],
  [12, 1.25, 11.972, 11.760, 10.647, 10.912],
  [14, 2, 13.962, 13.682, 11.835, 12.210],
  [14, 1.5, 13.968, 13.732, 12.376, 12.676],
  [16, 2, 15.962, 15.682, 13.835, 14.210],
  [16, 1.5, 15.968, 15.732, 14.376, 14.676],
  [18, 2.5, 17.958, 17.623, 15.294, 15.744],
  [18, 1.5, 17.968, 17.732, 16.376, 16.676],
  [20, 2.5, 19.958, 19.623, 17.294, 17.744],
  [20, 1.5, 19.968, 19.732, 18.376, 18.676],
  [22, 2.5, 21.958, 21.623, 19.294, 19.744],
  [22, 1.5, 21.968, 21.732, 20.376, 20.676],
  [24, 3, 23.952, 23.577, 20.752, 21.252],
  [24, 2, 23.962, 23.682, 21.835, 22.210],
  [27, 3, 26.952, 26.577, 23.752, 24.252],
  [27, 2, 26.962, 26.682, 24.835, 25.210],
  [30, 3.5, 29.947, 29.522, 26.211, 26.771],
  [30, 2, 29.962, 29.682, 27.835, 28.210],
  [33, 3.5, 32.968, 32.543, 29.211, 29.771],
  [33, 2, 32.962, 32.682, 30.835, 31.210],
  [36, 4, 35.940, 35.465, 31.670, 32.270],
  [36, 3, 35.952, 35.577, 32.752, 33.252],
  [39, 4, 38.940, 38.465, 34.670, 35.270],
  [39, 3, 38.952, 38.577, 35.752, 36.252],
];

export interface ThreadDiameter {
  kind: "major" | "minor";
  label: string;          // "Major Ø (external)" / "Minor Ø (internal, D1)"
  symbol: string;
  basic: number;
  max: number;
  min: number;
  source: string;
}

const DIA_SOURCE = "ISO 965 / ASME B1.13M (major Ø of external, minor Ø of internal threads)";

/** Controlled diameter for a metric thread class, or null if untabulated / not served. */
export function metricControlledDiameter(raw: string, cls: string): ThreadDiameter | null {
  const p = parseThreadSize(raw);
  if (!p || p.system !== "metric") return null;
  const row = METRIC_DIA.find((r) => near(r[0], p.size, 0.001) && near(r[1], p.pitch, 0.001));
  if (!row) return null;
  const [d, , majMax, majMin, minMin, minMax] = row;
  const r3 = (x: number) => Math.round(x * 1000) / 1000;
  if (cls === "6g" || cls === "4g") {
    return { kind: "major", label: "Major diameter", symbol: "d", basic: d, max: majMax, min: majMin, source: DIA_SOURCE };
  }
  if (cls === "6h") {
    return { kind: "major", label: "Major diameter", symbol: "d", basic: d, max: d, min: r3(d - (majMax - majMin)), source: DIA_SOURCE };
  }
  if (cls === "6H") {
    return { kind: "minor", label: "Minor diameter", symbol: "D1", basic: minMin, max: minMax, min: minMin, source: DIA_SOURCE };
  }
  return null;
}

/** ISO 261 coarse pitch, used when a metric designation omits the pitch ("M6"). */
export const COARSE_PITCH: Record<number, number> = {
  1.6: 0.35, 1.8: 0.35, 2: 0.4, 2.2: 0.45, 2.5: 0.45, 3: 0.5, 3.5: 0.6, 4: 0.7, 4.5: 0.75,
  5: 0.8, 6: 1, 7: 1, 8: 1.25, 10: 1.5, 12: 1.75, 14: 2, 16: 2, 18: 2.5, 20: 2.5, 22: 2.5,
  24: 3, 27: 3, 30: 3.5, 33: 3.5, 36: 4, 39: 4,
};

const UN_SOURCE = "ASME B1.1 (Unified inch screw threads) — pitch diameter limits";
const METRIC_SOURCE = "ISO 965 (ISO general purpose metric threads) — pitch diameter limits";

/* ---- designation parsing ------------------------------------------------- */

export interface ParsedThread {
  system: ThreadSystem;
  /** inch: basic major diameter in inches. metric: nominal d in mm. */
  size: number;
  /** inch: threads per inch. metric: pitch in mm. */
  pitch: number;
  label: string;
}

const NUMBER_SIZES: Record<string, number> = {
  "0": 0.060, "1": 0.073, "2": 0.086, "3": 0.099, "4": 0.112, "5": 0.125,
  "6": 0.138, "8": 0.164, "10": 0.190, "12": 0.216,
};

function fractionToNumber(s: string): number | null {
  const mixed = s.match(/^(\d+)[\s-]+(\d+)\s*\/\s*(\d+)$/);
  if (mixed) return parseInt(mixed[1]!, 10) + parseInt(mixed[2]!, 10) / parseInt(mixed[3]!, 10);
  const frac = s.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (frac) return parseInt(frac[1]!, 10) / parseInt(frac[2]!, 10);
  const dec = s.match(/^\d*\.?\d+$/);
  if (dec) return parseFloat(s);
  return null;
}

/** Parse McMaster "Thread Size" values: `1/4"-28`, `#10-32`, `M6 x 1`, `M6`, `1-1/4"-7`. */
export function parseThreadSize(raw: string): ParsedThread | null {
  const s = (raw || "").replace(/[”″]/g, '"').trim();
  if (!s) return null;

  // Metric: M6, M6x1, M6 x 1, M6-1
  const m = s.match(/^M\s*(\d+(?:\.\d+)?)\s*(?:[x×*\-\s]\s*(\d+(?:\.\d+)?))?/i);
  if (m) {
    const d = parseFloat(m[1]!);
    const p = m[2] ? parseFloat(m[2]!) : COARSE_PITCH[d];
    if (p == null) return null;
    return { system: "metric", size: d, pitch: p, label: `M${d}×${p}` };
  }

  // Unified: [#]size - tpi. The size group is greedy so the LAST hyphen is the separator —
  // otherwise a mixed fraction like `1-1/4"-7` splits at the wrong place (size 1, tpi 1).
  const u = s.match(/^#?\s*(.+?)\s*"?\s*-\s*(\d{1,3}(?:\.\d+)?)\s*(?:UN[CFEJRS]*)?\s*$/);
  if (!u) return null;
  const sizeTxt = u[1]!.replace(/"/g, "").trim();
  const tpi = parseFloat(u[2]!);
  let D: number | null = null;
  let label: string;
  if (/^#/.test(s) || (NUMBER_SIZES[sizeTxt] != null && !s.includes('"') && !sizeTxt.includes("/"))) {
    D = NUMBER_SIZES[sizeTxt] ?? null;
    label = `#${sizeTxt}-${tpi}`;
  } else {
    D = fractionToNumber(sizeTxt);
    label = `${sizeTxt}"-${tpi}`;
  }
  if (D == null) return null;
  return { system: "unified", size: D, pitch: tpi, label };
}

/* ---- lookup -------------------------------------------------------------- */

function near(a: number, b: number, eps: number): boolean { return Math.abs(a - b) < eps; }

export type UnifiedClass = "2A" | "3A" | "2B" | "3B";
export type MetricClass = "4g" | "6g" | "6h" | "4H" | "6H";

export function isSupportedClass(cls: string): boolean {
  return ["2A", "3A", "2B", "3B", "4g", "6g", "6h", "4H", "6H"].includes(cls);
}

/* ⭐ UNIFIED EXTERNAL MAJOR Ø, 2A / 3A (session 43). ASME B1.1 defines it: max = basic D − allowance
 * (2A; the allowance is basic PD − PD max, read off UN_TABLE above), D for 3A; min = max − 0.060·p^⅔.
 * Served ONLY for the class rows below, where Engineers Edge's "ANSI External Screw Threads" table
 * (engineersedge.com/screw_threads_chart.htm) gives the same major Ø to 0.0001 in. AND the same
 * pitch Ø as UN_TABLE — 83 class rows, 0 differences. Its 9/16-12 3A row has a different pitch Ø and
 * is left out; the extra-fine and UNS sizes it doesn't list stay pitch-only. Internal minor Ø (2B/3B)
 * is not served: its tolerance rule has clamps no second source was found to check. */
const UN_MAJOR_AGREED = new Set(["#0|80|2A", "#0|80|3A", "#10|24|2A", "#10|24|3A", "#10|32|2A", "#10|32|3A", "#1|64|2A", "#1|64|3A", "#1|72|2A", "#1|72|3A", "#2|56|2A", "#2|56|3A", "#2|64|2A", "#2|64|3A", "#3|48|2A", "#3|48|3A", "#3|56|2A", "#3|56|3A", "#4|40|2A", "#4|40|3A", "#4|48|2A", "#4|48|3A", "#5|40|2A", "#5|40|3A", "#5|44|2A", "#5|44|3A", "#6|32|2A", "#6|32|3A", "#6|40|2A", "#6|40|3A", "#8|32|2A", "#8|32|3A", "#8|36|2A", "#8|36|3A", "1-1/2|12|2A", "1-1/2|6|2A", "1-1/4|12|2A", "1-1/4|7|2A", "1-1/8|12|2A", "1-1/8|7|2A", "1-3/8|12|2A", "1-3/8|6|2A", "1/2|13|2A", "1/2|13|3A", "1/2|20|2A", "1/2|20|3A", "1/4|20|2A", "1/4|20|3A", "1/4|28|2A", "1/4|28|3A", "1|12|2A", "1|12|3A", "1|8|2A", "1|8|3A", "3/4|10|2A", "3/4|10|3A", "3/4|16|2A", "3/4|16|3A", "3/8|16|2A", "3/8|16|3A", "3/8|24|2A", "3/8|24|3A", "5/16|18|2A", "5/16|18|3A", "5/16|24|2A", "5/16|24|3A", "5/8|11|2A", "5/8|11|3A", "5/8|18|2A", "5/8|18|3A", "7/16|14|2A", "7/16|14|3A", "7/16|20|2A", "7/16|20|3A", "7/8|14|2A", "7/8|14|3A", "7/8|9|2A", "7/8|9|3A", "9/16|12|2A", "9/16|18|2A", "9/16|18|3A", "9/16|24|2A", "9/16|24|3A"]);
export const UN_MAJOR_SOURCE = "ASME B1.1 (external major Ø, 2A/3A) — formula, checked against Engineers Edge";

export function unifiedControlledDiameter(raw: string, cls: string): ThreadDiameter | null {
  if (cls !== "2A" && cls !== "3A") return null;
  const p = parseThreadSize(raw);
  if (!p || p.system !== "unified") return null;
  const row = UN_TABLE.find((r) => near(r[1], p.size, 0.002) && r[2] === p.pitch);
  if (!row || !UN_MAJOR_AGREED.has(row[0] + "|" + row[2] + "|" + cls)) return null;
  const [, D, tpi, , basicPD, , , , , a2Amax] = row;
  const r4 = (x: number) => Math.round((x + 1e-9) * 1e4) / 1e4;
  const max = cls === "3A" ? D : r4(D - r4(basicPD - a2Amax));
  const min = r4(max - r4(0.060 * Math.pow(1 / tpi, 2 / 3)));
  return { kind: "major", label: "Major diameter", symbol: "d", basic: D, max, min, source: UN_MAJOR_SOURCE };
}

export function lookupUnified(D: number, tpi: number, cls: UnifiedClass): ThreadLimits | null {
  const row = UN_TABLE.find((r) => near(r[1], D, 0.002) && r[2] === tpi);
  if (!row) return null;
  const [label, , , series, basic, b2Bmax, b3Bmax, a3Amax, a3Amin, a2Amax, a2Amin] = row;
  const pick: Record<UnifiedClass, [number, number, "external" | "internal"]> = {
    "2A": [a2Amax, a2Amin, "external"],
    "3A": [a3Amax, a3Amin, "external"],
    "2B": [b2Bmax, basic, "internal"],
    "3B": [b3Bmax, basic, "internal"],
  };
  const [max, min, role] = pick[cls];
  return {
    designation: `${label}-${tpi} ${series}`,
    cls, system: "unified", units: "in", role,
    basic, max, min, tol: Math.round((max - min) * 1e5) / 1e5, source: UN_SOURCE,
  };
}

export function lookupMetric(d: number, P: number, cls: MetricClass): ThreadLimits | null {
  const row = METRIC_TABLE.find((r) => near(r[0], d, 0.001) && near(r[1], P, 0.001));
  if (!row) return null;
  const [, , basic, extMax, ext4gMin, ext6gMin, int4Hmax, int6Hmax] = row;
  let max: number, min: number, role: "external" | "internal";
  if (cls === "4g") { max = extMax; min = ext4gMin; role = "external"; }
  else if (cls === "6g") { max = extMax; min = ext6gMin; role = "external"; }
  else if (cls === "6h") { max = basic; min = Math.round((basic - (extMax - ext6gMin)) * 1000) / 1000; role = "external"; }
  else if (cls === "4H") { max = int4Hmax; min = basic; role = "internal"; }
  else { max = int6Hmax; min = basic; role = "internal"; }
  return {
    designation: `M${d}×${P}`,
    cls, system: "metric", units: "mm", role,
    basic, max, min, tol: Math.round((max - min) * 1000) / 1000, source: METRIC_SOURCE,
  };
}

/** Default class when the page cites none: the dominant commercial fit. */
export function defaultClass(system: ThreadSystem, role: "external" | "internal"): string {
  if (system === "metric") return role === "internal" ? "6H" : "6g";
  return role === "internal" ? "2B" : "2A";
}

/** Main entry: designation string + class -> pitch-diameter limits. */
export function lookupThread(raw: string, cls: string): ThreadLimits | null {
  const p = parseThreadSize(raw);
  if (!p) return null;
  if (p.system === "unified") {
    if (!["2A", "3A", "2B", "3B"].includes(cls)) return null;
    return lookupUnified(p.size, p.pitch, cls as UnifiedClass);
  }
  if (!["4g", "6g", "6h", "4H", "6H"].includes(cls)) return null;
  return lookupMetric(p.size, p.pitch, cls as MetricClass);
}

/** Sizes we hold data for, for "size not in table" messaging. */
export function coverage(system: ThreadSystem): string {
  return system === "unified" ? "#0-80 through 1-1/2-18 (UNC/UNF/UNEF)" : "M1.6 through M39 (coarse + fine)";
}
