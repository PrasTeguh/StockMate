import { createCard, createBadge } from "./components.js";
import { startRouter, navigate } from "./router.js";
import { initTheme } from "./theme.js";
import { renderAuthScreen } from "./auth-screen.js";

initTheme();
const root = document.querySelector("#app");

function render(route) {
  if (!root) return;
  const path = window.location.pathname;
  if (path === "/login" || path === "/register") {
    root.replaceChildren(renderAuthScreen({ ...route, path }, { navigate }));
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
  card.append(login);
  main.append(card);
  root.replaceChildren(main);
}

startRouter(render);
if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
