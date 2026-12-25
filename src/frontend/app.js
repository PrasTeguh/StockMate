import { createCard, createBadge } from "./components.js";
import { startRouter } from "./router.js";
import { applyTheme, getPreferredTheme } from "./theme.js";

applyTheme(getPreferredTheme());

const root = document.querySelector("#app");
function render(route) {
  if (!root) return;
  const main = document.createElement("main");
  main.className = "page-placeholder";
  const card = createCard({ title: route.title, description: route.message });
  const status = createBadge("Frontend foundation");
  card.prepend(status);
  main.append(card);
  root.replaceChildren(main);
}

startRouter(render);

if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {
    // PWA installation remains available when Service Worker registration is unsupported.
  }));
}
