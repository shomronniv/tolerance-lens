/* content.ts — entry point. Shows the launcher only on product pages; SPA-aware. */
import { isProductPage } from "./detection/detect";
import { buildLauncher, buildPanel, removeUI, resetMode } from "./ui/panel";
import { partFromPath, type PageSnapshot } from "./report";

if (!(window as unknown as { __mtolInit?: boolean }).__mtolInit) {
  (window as unknown as { __mtolInit?: boolean }).__mtolInit = true;

  function refresh(): void {
    if (!document.body) return;
    if (isProductPage()) buildLauncher();
    else removeUI();
  }

  let lastHref = location.href;
  function watch(): void {
    if (location.href !== lastHref) {
      lastHref = location.href;
      resetMode();
      removeUI();
      setTimeout(refresh, 600);
    }
  }

  try {
    chrome.runtime.onMessage.addListener((msg: { type?: string }, _sender, sendResponse) => {
      if (msg && msg.type === "MTOL_OPEN" && isProductPage()) buildPanel();
      // "Report this page": the page as the tester sees it, panel included (src/report.ts).
      if (msg && msg.type === "MTOL_SNAPSHOT") {
        const snap: PageSnapshot = {
          part: partFromPath(location.pathname),
          url: location.href,
          html: document.documentElement.outerHTML,
        };
        sendResponse(snap);
      }
    });
  } catch { /* not in extension context */ }

  function init(): void { refresh(); setInterval(watch, 700); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
}
