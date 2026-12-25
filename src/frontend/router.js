const routes = new Map([
  ["/", { title: "StockMate", message: "Fondasi aplikasi siap. Layar produk akan diaktifkan sesuai urutan task dan desain Figma." }],
  ["/login", { title: "Login", message: "Antarmuka autentikasi akan diimplementasikan pada task autentikasi." }],
  ["/register", { title: "Registration", message: "Antarmuka registrasi akan diimplementasikan pada task autentikasi." }]
]);

export function resolveRoute(pathname = window.location.pathname) {
  return routes.get(pathname) ?? { title: "Halaman Tidak Ditemukan", message: "Halaman yang diminta tidak tersedia." };
}

export function navigate(path) {
  if (!routes.has(path)) return false;
  window.history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
  return true;
}

export function startRouter(render) {
  window.addEventListener("popstate", () => render(resolveRoute()));
  render(resolveRoute());
}
