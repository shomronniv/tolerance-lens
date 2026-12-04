import { defineConfig } from "vitest/config";
/* ⚠ testTimeout raised from the 5 s default 2026-08-31. The category sweeps (`undersizedCategory`,
 * `listingTotals`) legitimately run ~5 s each — they render 181×2 SKUs / parse the large captures —
 * and under full-suite parallel load they were tipping just over 5 s and timing out. Nothing is
 * slow in a way worth fixing; the default was simply too tight for these two. */
export default defineConfig({ test: { globals: true, environment: "node", testTimeout: 20000 } });
