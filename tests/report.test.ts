// @vitest-environment jsdom
/*
 * "Report this page" (beta). The popup sends; the panel only links to it. These pin the payload
 * the Apps Script receiver (release/report-receiver.gs) expects, and that the link is on the panel.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { partFromPath, buildPayload, sendReport, REPORT_TOKEN, REPORT_ENDPOINT } from "../src/report";
import { resetSpecCache } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage } from "./fixtures/specTable";
import receiver from "../release/report-receiver.gs?raw";
import popup from "../static/popup.html?raw";
import manifest from "../static/manifest.json";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});

const base = {
  part: "92146A007", url: "https://www.mcmaster.com/92146A007/", html: "<html></html>",
  note: "  wrong family  ", email: " a@b.c ", version: "0.9.59", source: "toolbar" as const,
  screenshot: "data:image/jpeg;base64,AAAA",
};

describe("partFromPath", () => {
  it("reads McMaster part numbers", () => {
    expect(partFromPath("/92146A007/")).toBe("92146A007");
    expect(partFromPath("/5972k242")).toBe("5972K242");
  });
  it("is empty off a product page", () => {
    expect(partFromPath("/products/washers/")).toBe("");
    expect(partFromPath("/")).toBe("");
  });
});

describe("report payload", () => {
  it("carries the token the receiver checks, and trims the tester's text", () => {
    const p = buildPayload(base);
    expect(p.token).toBe(REPORT_TOKEN);
    expect(receiver).toContain('const TOKEN = "' + REPORT_TOKEN + '"');
    expect(p.note).toBe("wrong family");
    expect(p.email).toBe("a@b.c");
  });

  it("is posted as text/plain JSON (no CORS preflight)", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"ok":true}', { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await sendReport(buildPayload(base), "https://script.google.com/macros/s/X/exec");
    const [, init] = fetchMock.mock.calls[0]!;
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toMatch(/^text\/plain/);
    expect(JSON.parse(init.body).part).toBe("92146A007");
    vi.unstubAllGlobals();
  });

  it("surfaces the receiver's error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('{"ok":false,"error":"bad token"}')));
    await expect(sendReport(buildPayload(base), "https://x/exec")).rejects.toThrow("bad token");
    vi.unstubAllGlobals();
  });

  it("ships pointing at the deployed Apps Script web app", () => {
    expect(REPORT_ENDPOINT).toMatch(/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/);
  });

  it("refuses to send without an endpoint", async () => {
    await expect(sendReport(buildPayload(base), "")).rejects.toThrow(/isn.t set up/);
  });
});

describe("where the report lives", () => {
  beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); document.body.innerHTML = ""; });

  it("the panel has a Report this page link, on a not-identified page too", () => {
    renderPage("/92146A007/", "18-8 Stainless Steel Split Lock Washer",
      [["Washer Type", "Split"], ["Specifications Met", "ASME B18.21.1"]]);
    resetSpecCache();
    buildPanel();
    expect(document.querySelector("#mtol-panel #mtol-report")?.textContent).toBe("Report this page");
  });

  it("the popup has the report form, and the manifest grants activeTab (no new warnings)", () => {
    expect(popup).toContain('id="report"');
    expect(popup).toContain('id="send"');
    expect(manifest.permissions).toEqual(["activeTab"]);
    expect(manifest.host_permissions).toEqual(["*://*.mcmaster.com/*"]);
    expect(manifest.background.service_worker).toBe("background.js");
  });
});
