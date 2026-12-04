/*
 * ROADMAP R6: the popup links testers to the beta feedback form (v0.9.52). Pinned here so the link
 * can't silently disappear or drift from the one in release/STORE_LISTING.md and the tester docs.
 */
import { describe, it, expect } from "vitest";
import popup from "../static/popup.html?raw";

const FORM = "https://forms.gle/iz5iwUuS3wYi1YpR9";

describe("popup feedback link", () => {
  it("links to the published feedback form, in a new tab", () => {
    const a = popup.match(/<a[^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/);
    expect(a, "no link in popup.html").not.toBeNull();
    expect(a![1]).toBe(FORM);
    expect(a![0]).toContain('target="_blank"');
    expect(a![0]).toContain("noopener");
    expect(a![2]).toMatch(/feedback/i);
  });
});
