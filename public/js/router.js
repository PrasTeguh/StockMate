const routes = new Map([
  ["/", { title: "StockMate", message: "Fondasi aplikasi siap. Layar produk akan diaktifkan sesuai urutan task dan desain Figma." }],
  ["/login", { title: "Login", message: "Masuk ke akun StockMate." }],
  ["/register", { title: "Registration", message: "Buat akun StockMate." }],
  ["/inventory", { title: "Inventaris Saya", message: "Kelola barang rumah tangga." }]
]);
export function resolveRoute(pathname = window.location.pathname) {
  if (routes.has(pathname)) return routes.get(pathname);
  if (/^\\/inventory\\/[^/]+$/.test(pathname)) return { title: "Detail Barang", message: "Detail inventaris." };
  return { title: "Halaman Tidak Ditemukan", message: "Halaman yang diminta tidak tersedia." };
}
export function navigate(path) {
  if (!routes.has(path) && !/^\\/inventory\\/[^/]+$/.test(path)) return false;
  window.history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
  return true;
}
export function startRouter(render) {
  window.addEventListener("popstate", () => render(resolveRoute()));
  render(resolveRoute());
}
