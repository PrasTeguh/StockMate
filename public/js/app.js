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
  card.prepend(createBadge("Frontend foundation"));
  main.append(card);
  root.replaceChildren(main);
}
startRouter(render);
if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
