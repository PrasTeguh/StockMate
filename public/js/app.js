import { createCard, createBadge } from "./components.js";
import { startRouter, navigate } from "./router.js";
import { initTheme } from "./theme.js";
import { renderAuthScreen } from "./auth-screen.js";
import { renderInventoryScreen } from "./inventory-screen.js";

initTheme();
const root = document.querySelector("#app");

function render(route) {
  if (!root) return;
  const path = window.location.pathname;
  if (path === "/__review/inventory") {\n    root.replaceChildren(renderInventoryScreen({ householdId: null, itemId: null, navigate, previewMode: true }));\n    return;\n  }\n  if (path === "/login" || path === "/register") {
    root.replaceChildren(renderAuthScreen({ ...route, path }, { navigate }));
    return;
  }
  const inventoryDetailMatch = /^\/inventory\/([^/]+)$/.exec(path);
  if (path === "/inventory" || inventoryDetailMatch) {
    let itemId = null;
    if (inventoryDetailMatch) {
      try { itemId = decodeURIComponent(inventoryDetailMatch[1]); }
      catch { itemId = null; }
      if (!itemId) {
        const invalid = createCard({ title: "Alamat Inventaris Tidak Valid", description: "ID barang pada alamat ini tidak dapat dibaca." });
        root.replaceChildren(invalid);
        return;
      }
    }
    root.replaceChildren(renderInventoryScreen({
      householdId: document.documentElement.dataset.householdId || null,
      itemId,
      navigate
    }));
    return;
  }
  const main = document.createElement("main");
  main.className = "page-placeholder";
  const card = createCard({ title: route.title, description: route.message });
  card.prepend(createBadge("Frontend foundation"));
  const login = document.createElement("a");
  login.className = "ui-button ui-button--primary";
  login.href = "/login";
  login.textContent = "Masuk ke StockMate";
  login.addEventListener("click", (event) => {
    event.preventDefault();
    navigate("/login");
  });
  const inventory = document.createElement("a");
  inventory.className = "ui-button";
  inventory.href = "/inventory";
  inventory.textContent = "Buka Inventaris";
  inventory.addEventListener("click", (event) => {
    event.preventDefault();
    navigate("/inventory");
  });
  card.append(login, inventory);
  main.append(card);
  root.replaceChildren(main);
}

startRouter(render);
if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
