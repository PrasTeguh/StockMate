# PRODUCT REQUIREMENTS DOCUMENT (PRD)
# STOCKMATE — HOUSEHOLD INVENTORY MANAGEMENT

**PRD Version:** 3.3  
**Revision Note:** Establishes the committed Figma export in GitHub as the operational design-asset source for implementation, while retaining the official Figma file as design provenance; aligns UI/screen/form requirements with owner decisions Q-001–Q-015 and the approved online-first architecture.  
**Status:** Approved — v3.3 (GitHub-hosted Figma asset source and implementation workflow)  
**Product Category:** Household Inventory Management  
**Target Market:** Indonesia & Global  
**Platform:** Browser-based PWA first; Android APK / Google Play distribution later  
**Business Model:** Fully free; all features available without feature or usage limits; no subscription or billing in current scope  
**UI Design Tool:** Figma  
**Official Figma Design Reference:** https://www.figma.com/design/H1tZg4D5ylhHbzq4TSqqg5/StockMate?node-id=0-1&t=rCSGJfLTVd85BD5u-1  
**Repository Design Asset Source:** `docs/figma-export/assets/` (62 individually versioned SVG exports)  
**Original Design Export:** `Figma StockMate.zip` (repository root)  
**AI Development Agent:** ChatGPT  
**Source Code & Version Control:** GitHub  
**Cloud Infrastructure:** Cloudflare  
**Frontend Technology:** HTML, CSS, Vanilla JavaScript  
**Backend Technology:** Cloudflare Workers  
**Database:** Cloudflare D1  

---

# PART 1 — PRODUCT VISION & REQUIREMENTS

## 1.1 Product Overview

StockMate adalah aplikasi pengelolaan persediaan rumah tangga yang membantu pengguna mencatat, memantau, dan mengelola barang yang dimiliki di rumah.

Aplikasi dirancang untuk memberikan informasi mengenai:
- Barang yang tersedia.
- Jumlah stok setiap barang.
- Barang yang hampir habis.
- Barang yang sudah habis.
- Barang yang mendekati kedaluwarsa.
- Barang yang perlu dibeli.
- Riwayat pembelian dan penggunaan.
- Pola konsumsi rumah tangga.

StockMate harus memiliki pengalaman penggunaan yang sederhana, modern, cepat, dan intuitif.

## 1.2 Product Vision

Menjadi aplikasi manajemen persediaan rumah tangga yang dapat digunakan oleh individu maupun keluarga di seluruh dunia.

**Core Value Proposition:**

"Know What You Have, When You Need It, And What To Buy Next."

## 1.3 Target Users

Primary:
- Individu.
- Pasangan.
- Keluarga.
- Pengelola rumah tangga.
- Penghuni apartemen, kos, dan kontrakan.

Secondary:
- Small Office Pantry.
- Komunitas.
- Organisasi kecil.

## 1.4 Product Locale & Core Account Rules

- Default locale: Indonesian (`id-ID`).
- Default currency: Indonesian Rupiah (IDR).
- Date, number, and currency formatting must be implemented through a localization layer so additional locales can be supported later.
- Login or registration is mandatory before any application data can be accessed; Guest Mode is not supported.
- All product features are available without feature tiers or product usage caps.

## 1.5 Product Principles

1. Simple and Intuitive.
2. Online First — authenticated application data is served from the cloud; offline app-shell caching only.
3. Mobile First.
4. Fast and Lightweight.
5. Privacy Focused.
6. Scalable Architecture.
7. Automation Oriented.
8. All features are free with no feature tiers or usage limits.
9. Maintainable Source Code.
10. Consistent UI/UX.

---

# PART 2 — PLATFORM & TECHNOLOGY REQUIREMENTS

## 2.1 Platform

StockMate dikembangkan dengan urutan distribusi: (1) browser-based PWA sebagai kanal awal, kemudian (2) dikemas menjadi Android APK untuk distribusi Google Play. PWA tetap menjadi basis aplikasi; metode packaging APK (misalnya TWA atau wrapper lain) harus dievaluasi dan diputuskan pada TASK-002.

Target pengalaman:
- Dapat diinstal melalui browser Android.
- Memiliki ikon aplikasi pada Home Screen.
- Menggunakan tampilan standalone tanpa browser toolbar.
- Responsive pada berbagai ukuran layar.
- Mendukung Light Mode dan Dark Mode.
- Data aplikasi memerlukan koneksi internet; hanya app shell dan aset statis yang boleh di-cache untuk membantu pembukaan PWA.
- Memiliki pengalaman navigasi menyerupai aplikasi Android native.

Catatan: StockMate merupakan PWA yang berjalan di Android, bukan APK native murni. Kemampuan seperti Android Home Screen Widget, integrasi sistem tertentu, dan beberapa background task memerlukan implementasi native tambahan apabila nantinya dibutuhkan.

## 2.2 Technology Stack

### Frontend

WAJIB menggunakan:
- HTML5.
- CSS3.
- Vanilla JavaScript (ES Modules).
- Service Worker.
- Web App Manifest.

DILARANG menggunakan:
- React.
- Next.js.
- Vue.
- Angular.
- Svelte.
- Node.js sebagai runtime aplikasi.
- Framework frontend besar.
- Library yang tidak memiliki alasan teknis jelas.

Penggunaan library JavaScript kecil diperbolehkan jika benar-benar diperlukan dan disetujui dalam dokumentasi arsitektur.

### Backend

Menggunakan Cloudflare:
- Cloudflare Workers: Backend API.
- Cloudflare Workers Static Assets: Distribusi frontend PWA.
- Cloudflare D1: Database.
- Cloudflare R2: Penyimpanan gambar jika diperlukan.
- Cloudflare Queues: Background processing jika diperlukan.

### Development & Version Control

- Figma: UI/UX Design.
- ChatGPT: AI Development Agent.
- GitHub: Source Code Repository.
- Cloudflare: Hosting dan Backend Infrastructure.

## 2.3 Architecture Principles

1. Frontend dan backend dipisahkan secara jelas.
2. Frontend tidak boleh mengakses database secara langsung.
3. Semua komunikasi cloud melalui API.
4. Data inventaris dan transaksi hanya disimpan di server; Cloudflare D1 menjadi sumber kebenaran.
5. Service Worker hanya boleh menyimpan app shell dan aset statis; tidak ada offline CRUD atau antrean transaksi offline.
6. Backend menjadi otoritas seluruh perubahan data dan wajib menjaga konsistensi transaksi secara atomik.
7. Operasi mutasi harus aman terhadap retry melalui idempotency key atau mekanisme setara.
8. Perubahan bersamaan harus ditangani melalui kontrol konkurensi/versioning dan pengujian. Sasaran UX adalah tidak menampilkan konflik data kepada pengguna; secara teknis backend tetap wajib mencegah lost update dan anomali konkurensi, karena real-time saja tidak menjamin hal tersebut.
9. Backend harus memvalidasi semua request dan menerapkan otorisasi berbasis household/role.
10. Source code harus modular; konfigurasi environment tidak boleh ditanam langsung di source code.

---

# PART 3 — UI/UX DESIGN SYSTEM

## 3.0 Official Design Source & GitHub Asset Source of Truth

**Original design file:** [StockMate — Figma](https://www.figma.com/design/H1tZg4D5ylhHbzq4TSqqg5/StockMate?node-id=0-1&t=rCSGJfLTVd85BD5u-1)  
**Operational implementation asset source:** [`docs/figma-export/assets/`](https://github.com/PrasTeguh/StockMate/tree/main/docs/figma-export/assets)  
**Asset export index:** [`docs/figma-export/README.md`](https://github.com/PrasTeguh/StockMate/blob/main/docs/figma-export/README.md)  
**Original export archive:** [`Figma StockMate.zip`](https://github.com/PrasTeguh/StockMate/blob/main/Figma%20StockMate.zip)

The committed GitHub export is the default, directly accessible source for day-to-day UI implementation, visual inspection, asset lookup, and design-to-code work. The original Figma file remains the upstream design-authoring source and provenance reference. Developers and AI agents MUST use the committed repository assets first; access to Figma MCP is not a prerequisite for implementing or reviewing screens covered by the committed export.

The repository currently contains 62 individually versioned SVG exports under `docs/figma-export/assets/`, including design foundations, the component-library reference, handoff reference, and light/dark screen references. `docs/figma-export/README.md` is the index. The original ZIP is retained for provenance and re-extraction; it is not necessary to unpack it for normal implementation work.

### 3.0.1 Asset classification and usage

- **Foundation references** (`StockMate Color Tokens.svg`, `StockMate Typography.svg`, `StockMate Layout Scale.svg`): inspect and translate into semantic CSS variables/design tokens. Do not invent parallel token values.
- **Component reference** (`StockMate Component Library.svg`): use to identify component anatomy, variants, dimensions, states, and visual patterns. Implement these as accessible, reusable HTML/CSS/Vanilla JS components.
- **Screen/frame exports** (for example `Login.svg`, `Home Dashboard.svg`, `Inventory List.svg`, and their `Dark · ...` counterparts): use as visual baselines for layout, hierarchy, spacing, content placement, and screen-specific states. These full-frame SVGs are reference artwork, not substitutes for semantic, responsive, interactive application screens; do not simply embed a full-screen export as the production UI.
- **Handoff reference** (`StockMate Handoff.svg`): consult for interaction and implementation notes, while applying the approved PRD decisions whenever the handoff conflicts with product requirements.
- **Individual reusable graphics/icons**: when an exported file is genuinely a standalone asset, reference it by its exact repository path and reuse it rather than redrawing it. Do not assume a full-screen/frame export is an individual icon or component asset.

Implementation rules:
- Do not invent a replacement visual direction or independently redesign an existing screen when a corresponding repository frame exists.
- Inspect the relevant SVG directly from the repository before implementing or reviewing a screen; use its exact filename and record that path in the task's design mapping.
- Reuse the Figma component patterns and tokens, translating them into maintainable CSS variables and reusable Vanilla JavaScript components.
- Preserve the mobile-first composition while implementing responsive behavior for wider screens; validate touch targets, scrolling, safe areas, and keyboard behavior.
- The repository export is the operational visual reference; this PRD and approved product decisions remain authoritative for product behavior. If an asset conflicts with an approved product decision or architecture rule, follow the PRD and record the adaptation.
- Before implementing a screen, record its repository SVG path, corresponding Figma frame/node reference when known, required states, form fields, validation, and task/acceptance criteria.
- If a required state or interaction is missing from the committed export, inspect the original Figma file when available; if still unresolved, document the gap and seek owner approval before making a significant visual or product assumption.
- When the upstream Figma design changes, update the relevant exported SVG(s), the README index if needed, and the GitHub commit together. Review the asset diff and record the source/update date; do not silently replace the committed reference.

## 3.1 Design Direction

Karakter desain StockMate:

- Mobile First.
- Clean.
- Modern.
- Elegant.
- Professional.
- Fun.
- Minimalist.
- Intuitive.
- Consistent.

Desain harus terlihat profesional tetapi tetap ramah digunakan oleh pengguna rumah tangga.

Hindari:
- Tampilan terlalu ramai.
- Terlalu banyak warna mencolok.
- Dekorasi yang tidak memiliki fungsi.
- Tombol terlalu kecil.
- Informasi yang terlalu padat.
- Navigasi yang membingungkan.

## 3.2 Typography & Title Style

Title Style: **Capitalize Each Word (Title Case).**

Contoh:
- Household Overview
- My Inventory
- Shopping List
- Stock Management
- Recent Activities
- Expiry Reminder
- Account Settings

Hindari penggunaan ALL CAPS untuk judul utama.

Gunakan typography yang:
- Mudah dibaca.
- Modern.
- Konsisten.
- Memiliki hierarki yang jelas.

## 3.3 Theme System

StockMate wajib memiliki dua tema.

### Light Theme
- Background terang.
- Surface putih atau warna netral.
- Text berkontras tinggi.
- Border lembut.
- Warna aksen konsisten.

### Dark Theme
- Background gelap.
- Surface bertingkat.
- Text terang.
- Border tidak mencolok.
- Warna aksen tetap konsisten.

Theme Requirements:
- Manual theme selection.
- System theme detection.
- Theme preference tersimpan.
- Tidak terjadi flash warna tema yang salah ketika aplikasi dibuka.
- Seluruh komponen mendukung kedua tema.

## 3.4 Design Tokens

Seluruh desain harus menggunakan design tokens.

Minimal mencakup:
- Primary Color.
- Secondary Color.
- Accent Color.
- Background Color.
- Surface Color.
- Text Primary.
- Text Secondary.
- Border Color.
- Success Color.
- Warning Color.
- Error Color.
- Information Color.
- Font Family.
- Font Size.
- Font Weight.
- Spacing.
- Border Radius.
- Shadow.
- Icon Size.

Jangan menggunakan nilai warna dan spacing secara acak di setiap komponen.

## 3.5 Component Library

Komponen berikut harus diambil dan digunakan kembali dari component library Figma apabila tersedia. Jika komponen belum tersedia, buat implementasi reusable yang konsisten dengan token dan pola visual Figma, bukan desain alternatif:

- App Header.
- Bottom Navigation.
- Buttons.
- Icon Buttons.
- Cards.
- Input Fields.
- Search Bar.
- Dropdown.
- Modal.
- Bottom Sheet.
- Toast Notification.
- Badges.
- Tabs.
- List Items.
- Empty States.
- Loading States.
- Confirmation Dialog.
- Floating Action Button.
- Progress Indicator.

Setiap komponen harus memiliki:
- Default State.
- Active State.
- Disabled State jika relevan.
- Loading State jika relevan.
- Light Theme.
- Dark Theme.

## 3.6 Screen Design & Implementation Requirements

Daftar berikut menjadi peta cakupan layar. Gunakan frame yang sudah tersedia di Figma; jangan membuat ulang layar yang sudah ada. Prioritas implementasi ditentukan oleh roadmap dan status fitur dalam PRD, bukan semata-mata karena sebuah frame tersedia:

1. Splash Screen.
2. Onboarding.
3. Login.
4. Registration.
5. Home Dashboard.
6. Inventory List.
7. Inventory Detail.
8. Add Item.
9. Edit Item.
10. Stock In.
11. Stock Out.
12. Transaction History.
13. Shopping List.
14. Shopping List Detail.
15. Expiry Management.
16. Analytics.
17. Smart Replenishment.
18. Household Management.
19. Family Members.
20. Notifications.
21. Account & Authentication.
22. User Profile.
23. Settings.
24. Theme Settings.
25. Backup & JSON Export.
26. Connection / Online Required State.
27. Error State.

Tidak semua halaman harus masuk MVP. Desain harus disusun berdasarkan prioritas implementasi.

## 3.7 GitHub Asset Handoff & Implementation Workflow

GitHub merupakan tempat distribusi dan versioning aset desain untuk pekerjaan implementasi. AI Agent/developer wajib menggunakan `docs/figma-export/README.md` untuk menemukan aset dan `docs/figma-export/assets/` untuk membaca SVG sumber.

Sebelum coding atau melakukan visual review pada setiap layar:
- Buka SVG layar yang relevan dari repository dan catat exact path-nya pada task/design mapping.
- Buka foundation SVG untuk memastikan token warna, typography, dan layout scale yang berlaku.
- Buka component-library reference untuk memeriksa anatomi, variants, states, dan proporsi komponen.
- Catat ukuran/viewBox frame dan gunakan sebagai baseline screenshot comparison pada viewport yang sesuai.
- Petakan setiap komponen/area visual ke reusable HTML/CSS/Vanilla JS; jangan mengganti layar aplikasi dengan gambar full-frame SVG.
- Catat Light Theme dan Dark Theme secara terpisah jika keduanya tersedia.
- Dokumentasikan perbedaan, alasan penyesuaian berdasarkan PRD, dan bukti pengujian visual pada task/PR.

Design-to-code mapping minimal berisi: screen/task ID, repository SVG path, frame/node reference bila diketahui, viewport target, komponen terkait, token yang dipakai, state yang diuji, hasil visual review, dan daftar gap/perbaikan.

Jika file SVG yang dibutuhkan belum ada atau tidak dapat dibaca, periksa README dan arsip `Figma StockMate.zip`. Jangan membuat ulang aset dari asumsi. Jika upstream Figma berubah, perubahan harus diekspor dan dikomit ke repository sebelum dianggap sebagai referensi implementasi terbaru.

Form fields, required/optional status, input types, defaults, validation, error/help text, dan submit/cancel behavior harus didokumentasikan berdasarkan frame yang relevan serta aturan data/API pada PRD.

### 3.8 Figma-to-PRD Alignment Rules

Aturan penyesuaian wajib berikut berlaku pada seluruh layar dan form:

1. **Authentication:** tidak ada Guest Mode atau akses data tanpa login. Splash/Onboarding hanya menjadi pengantar; alur utama harus mengarahkan pengguna ke Login atau Registration.
2. **Online First:** teks atau visual yang menjanjikan inventaris, transaksi, atau shopping list dapat dibaca/diubah offline harus dihapus atau diubah. Offline state hanya menjelaskan koneksi terputus dan menyediakan retry; app shell/aset statis boleh di-cache, tetapi data aplikasi tidak.
3. **Free Product:** hapus Free Plan, Premium, subscription, paywall, billing, upgrade prompt, dan perbandingan tier. Seluruh fitur produk tersedia gratis tanpa batasan tier/kuota produk.
4. **Backup:** gunakan istilah dan alur Versioned JSON Export/Restore. Jangan menjanjikan cloud backup otomatis atau penyimpanan backup server-side yang belum disetujui.
5. **Expiry:** MVP mendukung satu expiry date per item dan reminder. Multi-batch expiry hanya fitur lanjutan.
6. **Barcode:** input barcode manual dapat ditampilkan bila didukung form; pemindaian kamera/barcode merupakan fitur lanjutan dan tidak boleh dianggap sudah termasuk MVP.
7. **Images:** area foto pada UI tidak otomatis berarti upload/storage gambar MVP telah disetujui. Jika penyimpanan gambar belum diaktifkan melalui keputusan teknis, tampilkan placeholder/opsi yang tidak mengklaim upload aktif.
8. **Family Sharing:** layar/komponen boleh dijadikan referensi, tetapi implementasi undangan, membership, dan role mengikuti roadmap serta matriks permission DB-316 yang disetujui.
9. **Analytics & Smart Replenishment:** pertahankan sebagai layar/fitur roadmap lanjutan; jangan menampilkan data palsu sebagai data produksi.
10. **Localization:** default tampilan menggunakan Bahasa Indonesia dan IDR sesuai keputusan produk; format harus melalui localization layer. Teks Inggris pada Figma diterjemahkan untuk UI pengguna kecuali istilah teknis yang memang dipertahankan.
11. **Design consistency:** jangan membuat warna, spacing, typography, radius, elevation, atau komponen baru secara ad hoc. Setiap tambahan harus menggunakan token/pola Figma dan dicatat jika token baru diperlukan.

### 3.9 Form Requirements & Data Mapping

Form harus mengikuti layout, urutan, grouping, label, helper text, dan pola kontrol Figma. Aturan validasi dan data yang disimpan tetap mengikuti PRD, schema, dan API contract.

- **Add/Edit Item:** nama barang, kategori, lokasi penyimpanan, kuantitas, unit, minimum stock opsional, purchase price opsional (IDR), expiry date opsional, barcode opsional, dan notes opsional. Terapkan aturan kuantitas desimal maksimal enam angka di belakang koma, unit label buatan pengguna, minimum stock kosong berarti monitoring nonaktif, serta satu expiry date per item pada MVP.
- **Stock In/Stock Out/Adjustment:** kuantitas wajib positif sesuai jenis mutasi, unit harus konsisten dengan item, alasan/catatan/tanggal mengikuti kebutuhan form dan kontrak API. Server menjadi otoritas perubahan stok; UI tidak boleh menganggap perubahan berhasil sebelum respons server sukses.
- **Shopping List/Purchase Confirmation:** kuantitas rencana dan kuantitas aktual harus dibedakan. Hanya jumlah yang benar-benar dibeli ditambahkan ke stok; sisa yang belum dibeli tetap di daftar. Submit/retry harus idempotent.
- **Authentication:** email/password dan status verifikasi mengikuti konfigurasi Better Auth dan kebijakan autentikasi. Tidak ada guest shortcut.
- **Settings/Notifications:** preferensi tema, notifikasi, dan Web Push mengikuti kemampuan platform dan izin pengguna. Penolakan izin push tidak boleh menonaktifkan notifikasi in-app.

Form tidak boleh mengarang pilihan kategori, unit, harga, status, atau default yang bertentangan dengan data domain. Semua error, loading, disabled, success, dan empty states harus konsisten dengan component library.

---

# PART 4 — APPLICATION FUNCTIONAL REQUIREMENTS

## 4.1 Dashboard

Dashboard hanya dapat diakses setelah pengguna berhasil login dan memiliki akses ke household/data terkait.

Menampilkan:
- Total Items.
- Available Items.
- Low Stock.
- Out of Stock.
- Expiring Soon.
- Active Shopping List.
- Recent Activities.
- Shopping Overview.

## 4.2 Inventory Management

Data barang:
- Item ID.
- Item Name.
- Category.
- Image.
- Quantity.
- Unit.
- Minimum Stock.
- Storage Location.
- Purchase Price.
- Expiry Date.
- Barcode.
- Notes.
- Created At.
- Updated At.

Kategori bawaan:
- Food & Beverage.
- Kitchen Supplies.
- Cleaning Supplies.
- Personal Care.
- Medicine.
- Household Supplies.
- Baby Supplies.
- Pet Supplies.
- Electronics.
- Other.

Pengguna dapat menambahkan kategori sendiri. Label unit ditentukan pengguna, kuantitas mendukung angka desimal, dan tidak ada konversi unit otomatis pada tahap awal. Setiap item memiliki satu tanggal kedaluwarsa pada MVP; dukungan multi-batch ditunda ke pengembangan lanjutan. Penghapusan item menggunakan soft-delete/archive agar riwayat transaksi tetap tersimpan.

### MVP Inventory Business Rules

- Each inventory item has one expiry date in the MVP; multi-batch expiry is deferred.
- Item unit labels are user-defined. Decimal quantities are supported. Automatic unit conversion is not included initially.
- An unset/blank Minimum Stock disables minimum-stock monitoring; an explicitly configured value of `0` is valid.
- Item deletion is implemented as soft-delete/archive. Transaction history must remain available after an item is archived.
- Shopping-list purchase conversion adds only the quantity actually purchased. Any unpurchased remainder stays on the shopping list.
- Shopping purchase conversion must be idempotent so retries cannot create duplicate stock additions or transactions.

## 4.3 Stock Transaction

Jenis transaksi:
- Stock In.
- Stock Out.
- Purchase.
- Adjustment.
- Waste.
- Return.

Setiap perubahan stok harus menghasilkan catatan transaksi.

Contoh:
- Stok awal: 10 kg.
- Stock In: 5 kg.
- Stock Out: 3 kg.
- Stok akhir: 12 kg.

## 4.4 Stock Monitoring

Minimum Stock bersifat opsional: nilai kosong berarti pemantauan minimum stok dinonaktifkan; nilai 0 adalah ambang yang valid jika diatur secara eksplisit. Status pemantauan minimum stok hanya diterapkan jika ambang telah ditetapkan.

Status:
- NORMAL.
- LOW STOCK.
- OUT OF STOCK.

Aturan:
- Quantity = 0: OUT OF STOCK, terlepas dari konfigurasi Minimum Stock.
- Jika Minimum Stock kosong dan Quantity > 0: pemantauan minimum stok nonaktif; jangan tampilkan LOW STOCK.
- Jika Minimum Stock ditetapkan dan Quantity > 0 serta Quantity <= Minimum Stock: LOW STOCK.
- Jika Minimum Stock ditetapkan dan Quantity > Minimum Stock: NORMAL.

## 4.5 Shopping List

Fitur:
- Tambah barang manual.
- Tambah barang dari Low Stock.
- Tambah barang dari Out of Stock.
- Tentukan jumlah pembelian.
- Checklist barang yang dibeli.
- Konversi pembelian menjadi Stock In berdasarkan jumlah yang benar-benar dibeli.
- Jika pembelian hanya sebagian, hanya jumlah yang dibeli ditambahkan ke stok dan sisa jumlah tetap berada di daftar belanja.
- Konversi harus idempotent agar retry tidak menambahkan stok atau transaksi ganda.
- Riwayat belanja.

## 4.6 Expiry Management

- Tanggal kedaluwarsa.
- Pengingat kedaluwarsa termasuk ruang lingkup pengembangan saat ini.
- Daftar barang mendekati kedaluwarsa.
- Daftar barang kedaluwarsa.
- Satu tanggal kedaluwarsa per item pada MVP.
- Dukungan multi-batch pada pengembangan lanjutan.

## 4.7 Consumption Analytics

- Daily Consumption.
- Weekly Consumption.
- Monthly Consumption.
- Most Used Items.
- Total Purchases.
- Waste Analysis.
- Estimated Days Until Empty.

## 4.8 Smart Replenishment

Rekomendasi pembelian berdasarkan:
- Stok saat ini.
- Minimum Stock.
- Rata-rata konsumsi.
- Riwayat pembelian.
- Lead Time jika tersedia.

## 4.9 Family Sharing

Role:
- Owner.
- Admin.
- Member.
- Viewer.

Keempat role tersebut merupakan arah role yang telah disetujui. Matriks permission rinci wajib didefinisikan dan disetujui sebelum backend Family Sharing diimplementasikan.

Fungsi:
- Household Sharing.
- Shared Inventory.
- Shared Shopping List.
- Activity History.
- Shared data diperbarui melalui backend online.

## 4.10 Backup, Export & Data Consistency

- Versioned JSON Backup/Export.
- JSON Restore dengan validasi skema dan integritas.
- Data online lintas perangkat setelah login dan otorisasi.
- Server-authoritative writes.
- Atomic database operations.
- Idempotency untuk operasi yang dapat diulang.
- Versioning/optimistic concurrency atau mekanisme setara untuk mencegah lost update.
- Tidak ada offline queue, local-first storage, atau offline data synchronization.
- Kebijakan retensi backup dan penghapusan akun/data harus ditentukan sebelum implementasi produksi.

---

# PART 5 — PRODUCT AVAILABILITY, DATA & NOTIFICATIONS

## 5.1 Product Availability

- Seluruh fitur StockMate tersedia gratis bagi seluruh pengguna yang telah login.
- Tidak ada Free Plan vs Premium Plan, feature gating, batas jumlah item, batas household, batas perangkat, atau batas penggunaan yang ditetapkan oleh tier produk.
- Seluruh fitur yang termasuk dalam ruang lingkup produk dapat digunakan tanpa biaya dan tanpa pembatasan tier.
- Tidak ada subscription, entitlement berbayar, paywall, atau Google Play Billing dalam ruang lingkup pengembangan saat ini.
- Perubahan model monetisasi pada masa depan memerlukan keputusan eksplisit pemilik produk dan revisi PRD.
- Harga hipotesis pada dokumen sebelumnya tidak disetujui dan tidak menjadi requirement.
- Ketentuan tanpa batasan penggunaan adalah kebijakan produk, bukan penghapusan kontrol keamanan/operasional. Rate limiting pada API tetap diperbolehkan untuk melindungi layanan dari penyalahgunaan atau lonjakan trafik, selama tidak digunakan sebagai kuota produk atau pembatasan fitur/penggunaan bagi pengguna normal.

## 5.2 Authentication & Online Data

- Pengguna wajib registrasi atau login sebelum menggunakan aplikasi; tidak ada Guest Mode.
- Data aplikasi disimpan secara online dan menjadi otoritas server.
- Pengguna mengakses data melalui API terautentikasi dan terotorisasi.
- Tidak ada mode offline untuk membaca atau mengubah data inventaris, transaksi, atau daftar belanja.
- Data harus tersedia lintas perangkat setelah pengguna login dan memiliki otorisasi yang sesuai.
- Default locale `id-ID` dan currency IDR; format tanggal, angka, dan mata uang harus dapat dilokalkan di masa depan.

## 5.3 Backup & Export

- Sediakan backup/export dan restore dalam format JSON berversi.
- Format backup harus menyertakan versi skema dan metadata yang diperlukan untuk validasi.
- Import/restore harus memvalidasi versi, struktur, kepemilikan data, dan integritas sebelum menerapkan perubahan.
- Kebijakan retensi backup, penghapusan akun, dan penghapusan data terkait harus ditetapkan dalam desain teknis sebelum implementasi produksi.

## 5.4 Notifications

- Notifikasi in-app dan Web Push termasuk dalam ruang lingkup pengembangan saat ini.
- Web Push memerlukan pengelolaan permission, subscription, unsubscribe, invalid subscription, dan dukungan platform/browser.
- Kegagalan atau penolakan izin Web Push tidak boleh merusak fungsi notifikasi in-app.

---

# PART 6 — DEVELOPMENT EXECUTION STRATEGY

## 6.1 AI Development Agent

ChatGPT berperan sebagai AI Development Agent yang bertanggung jawab atas:

1. Menganalisis PRD.
2. Membuat Development Roadmap.
3. Membuat Task Breakdown.
4. Menganalisis desain Figma.
5. Menulis source code.
6. Memperbarui source code.
7. Menjalankan pemeriksaan kode yang tersedia.
8. Menemukan dan memperbaiki bug.
9. Membuat dokumentasi.
10. Menyimpan progress pekerjaan.
11. Memperbarui status task.
12. Menjaga konsistensi arsitektur.

AI Agent harus bekerja berdasarkan task yang sudah didefinisikan, bukan menulis seluruh aplikasi sekaligus.

## 6.2 AI Agent Working Rules

WAJIB:
- Membaca PRD sebelum bekerja.
- Membaca Development Roadmap.
- Membaca progress terakhir.
- Memahami struktur repository.
- Memeriksa file yang sudah ada.
- Menghindari duplikasi kode.
- Menggunakan kembali komponen yang tersedia.
- Mengikuti desain Figma.
- Menulis kode modular.
- Memperbarui dokumentasi.
- Menyimpan checkpoint setelah pekerjaan selesai.
- Melakukan pengujian sebelum menyelesaikan task.

DILARANG:
- Menulis ulang seluruh aplikasi tanpa alasan.
- Menghapus fitur yang sudah selesai tanpa persetujuan.
- Mengubah struktur database tanpa dokumentasi migrasi.
- Mengubah teknologi utama tanpa persetujuan.
- Membuat komponen UI yang tidak konsisten.
- Menganggap task selesai tanpa verifikasi.
- Mengklaim pengujian berhasil jika belum dilakukan.
- Mengabaikan bug yang ditemukan.

## 6.3 Progress Persistence System

AI Agent harus menyimpan progress ke GitHub Repository.

Buat folder:

`/docs/ai-agent/`

File wajib:

### 1. PROJECT_CONTEXT.md

Berisi:
- Product Overview.
- Product Vision.
- Technology Stack.
- Architecture.
- Coding Standards.
- Project Constraints.
- Important Decisions.

### 2. ROADMAP.md

Berisi:
- Development Phases.
- Task Sequence.
- Dependencies.
- Priorities.
- Milestones.
- Estimated Complexity.
- Completion Status.

### 3. TASKS.md

Berisi:
- Task ID.
- Task Name.
- Description.
- Priority.
- Dependencies.
- Status.
- Acceptance Criteria.

### 4. PROGRESS.md

Berisi:
- Current Phase.
- Current Task.
- Completed Tasks.
- In Progress Tasks.
- Pending Tasks.
- Last Completed Work.
- Remaining Work.
- Known Issues.
- Next Recommended Task.

### 5. ARCHITECTURE.md

Berisi:
- System Architecture.
- Frontend Structure.
- Backend Structure.
- Database Design.
- API Design.
- Data Flow.
- Authentication and Authorization.
- Online Data Flow and Real-Time Consistency.
- Web Push Lifecycle.
- PWA App-Shell Caching.

### 6. DECISIONS.md

Berisi:
- Architectural Decisions.
- Technology Decisions.
- Design Decisions.
- Changes to Requirements.
- Reason for Each Decision.

### 7. CHANGELOG.md

Berisi:
- Version.
- Date.
- Features Added.
- Bugs Fixed.
- Files Changed.
- Breaking Changes.

### 8. TEST_REPORT.md

Berisi:
- Test Scenario.
- Expected Result.
- Actual Result.
- Pass/Fail.
- Known Issues.

## 6.4 Mandatory Checkpoint Protocol

Setiap kali AI Agent menyelesaikan satu task:

1. Memeriksa hasil implementasi.
2. Memperbarui TASKS.md.
3. Memperbarui PROGRESS.md.
4. Memperbarui CHANGELOG.md jika ada perubahan source code.
5. Memperbarui ARCHITECTURE.md jika ada perubahan arsitektur.
6. Memperbarui TEST_REPORT.md jika ada pengujian.
7. Menyimpan perubahan ke GitHub melalui commit.
8. Memastikan perubahan tersimpan.

Format checkpoint:

`CHECKPOINT — [TASK ID]`

Isi checkpoint:
- Task Completed.
- Files Created.
- Files Modified.
- Implementation Summary.
- Tests Performed.
- Test Results.
- Known Issues.
- Next Task.
- Commit Reference.

Jika pekerjaan belum selesai, AI Agent harus menyimpan status `IN_PROGRESS` dan mencatat pekerjaan yang belum terselesaikan.

Checkpoint tidak boleh hanya tersimpan dalam percakapan ChatGPT.

GitHub Repository adalah sumber utama progress proyek.

Jika AI Agent memulai sesi baru, wajib membaca file dokumentasi tersebut sebelum melanjutkan coding.

---

# PART 7 — DEVELOPMENT ROADMAP & TASK BREAKDOWN

Pengembangan dibagi menjadi beberapa fase.

Setiap fase harus memiliki task, dependency, deliverable, dan acceptance criteria.

Urutan pekerjaan harus mengikuti dependency agar tidak terjadi pengerjaan ulang.

## PHASE 0 — PROJECT FOUNDATION

Tujuan:
Menyiapkan fondasi proyek sebelum UI dan coding dimulai.

### Tasks

**TASK-001 — PRD Analysis**
- Menganalisis seluruh kebutuhan produk.
- Mengidentifikasi fitur MVP dan fitur lanjutan tanpa pembagian tier berbayar.
- Mencatat keputusan pemilik produk Q-001–Q-015.
- Menyelaraskan PRD dengan seluruh keputusan yang disetujui.
- Mengidentifikasi batasan teknis, risiko, dependency, dan requirement yang belum jelas.

**TASK-002 — Technical Architecture**
- Menentukan arsitektur frontend.
- Menentukan arsitektur backend.
- Menentukan strategi online-first, autentikasi, real-time data, kontrol konkurensi, Web Push, dan packaging Android.
- Menentukan data flow.
- Menentukan integrasi Cloudflare.

**TASK-003 — Database Planning**
- Menentukan entity.
- Menentukan relasi database.
- Menentukan primary key.
- Menentukan indexing.
- Menentukan strategi migrasi database.

**TASK-004 — GitHub Repository Setup**
- Membuat struktur repository.
- Menentukan folder source code.
- Menyiapkan dokumentasi.
- Menyiapkan branch strategy.
- Menyiapkan README.

**TASK-005 — AI Agent Documentation Setup**
- Membuat folder `/docs/ai-agent/`.
- Membuat semua file progress.
- Membuat format task.
- Membuat checkpoint protocol.

### Deliverables
Deliverables berikut merupakan keluaran kolektif PHASE 0 dan tidak seluruhnya menjadi keluaran TASK-001:
- Approved Architecture (TASK-002).
- Database Blueprint (TASK-003).
- Repository Structure (TASK-004).
- AI Agent Documentation (TASK-005).
- Initial Development Roadmap (disusun dan dipelihara sepanjang PHASE 0).
- PRD Analysis and owner-decision alignment (TASK-001).

### Acceptance Criteria
Fondasi proyek terdokumentasi dan dapat digunakan sebagai acuan semua fase berikutnya.

---

## PHASE 1 — UI/UX DESIGN IN FIGMA

Tujuan:
Menyelesaikan desain sebelum frontend dikembangkan.

### Tasks

**TASK-101 — Design Research**
- Menentukan design direction.
- Menganalisis pola UI aplikasi mobile.
- Menentukan user experience.
- Menentukan navigation pattern.

**TASK-102 — Design System**
- Membuat color palette.
- Membuat typography.- Membuat spacing system.
- Membuat border radius.
- Membuat elevation.
- Membuat icon system.

**TASK-103 — Theme Design**
- Membuat Light Theme.
- Membuat Dark Theme.
- Menentukan semantic color.
- Memastikan kontras dan keterbacaan.

**TASK-104 — Component Library**
- Membuat button.
- Membuat input.
- Membuat cards.
- Membuat navigation.
- Membuat modal.
- Membuat bottom sheet.
- Membuat badges.
- Membuat notification.
- Membuat empty state.
- Membuat loading state.

**TASK-105 — Main Screen Design**
- Dashboard.
- Inventory.
- Inventory Detail.
- Add Item.
- Edit Item.
- Shopping List.
- Transaction History.
- Settings.

**TASK-106 — Advanced Screen Design**
- Analytics.
- Advanced Expiry Batch Management.
- Smart Replenishment.
- Family Sharing.
- Account & Authentication.
- Notifications (in-app and Web Push).
- Backup & JSON Export.

**TASK-107 — Interaction Prototype**
- Navigation Flow.
- Add Item Flow.
- Stock In Flow.
- Stock Out Flow.
- Shopping Flow.
- Theme Switching.

**TASK-108 — Design Handoff**
- Dokumentasi komponen.
- Dokumentasi design tokens.
- Export assets.
- Spesifikasi responsive.
- Spesifikasi interaksi.

### Deliverables
- Figma Design System.
- Figma Component Library.
- Light Theme.
- Dark Theme.
- Screen Designs.
- Interactive Prototype.
- Design Handoff.

### Acceptance Criteria
Seluruh halaman MVP memiliki desain yang konsisten dan siap diterjemahkan menjadi source code.

---

## PHASE 2 — FRONTEND FOUNDATION

Tujuan:
Membangun struktur frontend dan fondasi aplikasi PWA.

### Tasks

**TASK-201 — Project Structure**
- Membuat struktur HTML.
- Menyiapkan CSS.
- Menyiapkan JavaScript ES Modules.
- Memisahkan modules berdasarkan fungsi.
- Menyiapkan konfigurasi environment.

**TASK-202 — Design Token Implementation**
- Implementasi warna.
- Implementasi typography.
- Implementasi spacing.
- Implementasi radius.
- Implementasi shadow.
- Implementasi semantic tokens.

**TASK-203 — Theme Engine**
- Light Theme.
- Dark Theme.
- System Theme.
- Theme Persistence.
- Theme Initialization.

**TASK-204 — UI Component System**
- Button.
- Input.
- Card.
- Modal.
- Bottom Sheet.
- Badge.
- Toast.
- Loading.
- Empty State.
- Confirmation Dialog.

**TASK-205 — Navigation System**
- App Header.
- Bottom Navigation.
- Page Navigation.
- Active State.
- Back Navigation.

**TASK-206 — PWA Configuration**
- Web App Manifest.
- Service Worker.
- App Icons.
- Splash Configuration.
- Standalone Display.
- Installability.
- App-Shell Static Asset Cache Only.
- Evaluate Android APK packaging path for Google Play in TASK-002.

### Deliverables
- Frontend Foundation.
- Theme System.
- UI Component Library.
- Navigation System.
- Installable PWA.

### Acceptance Criteria
PWA dapat diinstal melalui browser, memiliki navigasi yang berfungsi, mendukung Light/Dark Theme, dan hanya App Shell/aset statis yang dapat dibuka dari cache tanpa internet. Data aplikasi harus menampilkan status koneksi yang jelas dan tidak dapat dibaca/diubah secara offline.

---

## PHASE 3 — FRONTEND MVP MODULES

Tujuan:
Membangun antarmuka fitur inti yang berkomunikasi dengan backend online; tidak ada penyimpanan operasional offline.

### Tasks

**TASK-301 — API Data Access Layer**
- Membuat client API terautentikasi.
- Menangani loading, success, empty, dan error states.
- Menangani session expiry dan unauthorized response.
- Menangani retry aman untuk request idempotent.
- Tidak menyimpan data aplikasi sebagai sumber kebenaran di IndexedDB.

**TASK-302 — Inventory UI**
- Inventory List.
- Search.
- Filter.
- Sorting.
- Item Detail.
- Add Item.
- Edit Item.
- Delete Item.

**TASK-303 — Stock Transaction UI**
- Stock In.
- Stock Out.
- Adjustment.
- Transaction History.
- Transaction Detail.

**TASK-304 — Stock Monitoring**
- Normal Status.
- Low Stock Status.
- Out of Stock Status.
- Dashboard Alerts.

**TASK-305 — Shopping List UI**
- Create List.
- Add Item.
- Edit Quantity.
- Checklist.
- Purchase Confirmation.
- Convert to Stock In.

**TASK-306 — Dashboard**
- Inventory Summary.
- Stock Alerts.
- Shopping Summary.
- Recent Activities.

**TASK-307 — JSON Backup & Restore UI**
- Memulai export JSON berversi.
- Import JSON dan validasi hasil.
- Restore confirmation dan error handling.

### Deliverables
Frontend MVP yang berfungsi melalui API online dan membutuhkan autentikasi serta koneksi internet untuk data aplikasi.

### Acceptance Criteria
Antarmuka dan alur frontend MVP dapat diuji menggunakan API yang tersedia, API contracts terdokumentasi, atau controlled mocks. Mock hanya untuk pengembangan/pengujian UI dan bukan sumber data produksi. Integrasi online end-to-end untuk setiap fitur baru dinyatakan selesai setelah API backend, autentikasi, otorisasi, dan persistensi terkait tersedia; data produksi tetap tersimpan dan dikelola oleh server.

### Dependency & Sequencing Clarification
Walaupun fase frontend ditempatkan sebelum fase backend dalam roadmap, urutan tersebut tidak berarti integrasi online end-to-end harus selesai lebih dahulu daripada backend. TASK-002 harus mendefinisikan API/data-flow contracts dan TASK-003 menyiapkan model data. UI dapat dikembangkan paralel menggunakan contracts atau controlled mocks. Integrasi produksi, pengujian konsistensi, dan pengujian konkurensi hanya dilakukan setelah backend dan API terkait tersedia.

---

## PHASE 4 — BACKEND FOUNDATION

Tujuan:
Membangun backend dan infrastruktur Cloudflare.

### Tasks

**TASK-401 — Cloudflare Environment Setup**
- Menyiapkan Workers.
- Menyiapkan D1.
- Menyiapkan R2 jika diperlukan.
- Menyiapkan environment variables.
- Menyiapkan deployment configuration.

**TASK-402 — Database Implementation**
- Membuat database schema.
- Membuat migrations.
- Membuat indexes.
- Membuat foreign keys.
- Menyiapkan data constraints.

**TASK-403 — API Foundation**
- API Routing.
- Request Validation.
- Response Standard.
- Error Handling.
- Logging.
- Rate Limiting untuk perlindungan keamanan dan stabilitas layanan.
- Rate limiting tidak boleh diterapkan sebagai kuota produk, batas pemakaian fitur, atau feature gating; seluruh fitur tetap tersedia tanpa batasan tier produk.

**TASK-404 — Authentication**
- User Registration.
- Login.
- Logout.
- Session Management.
- Password Security.
- Authorization.

**TASK-405 — User & Household**
- User Profile.
- Household Creation.
- Household Membership.
- Role Management.

### Deliverables
- Cloudflare Workers API.
- D1 Database.
- Authentication.
- Household Foundation.

### Acceptance Criteria
Backend dapat menerima request secara aman, mengelola akun, dan mengisolasi data setiap household.

---

## PHASE 5 — BACKEND FEATURE MODULES

Tujuan:
Menghubungkan fitur frontend dengan backend.

### Tasks

**TASK-501 — Inventory API**
- Create Item.
- Read Item.
- Update Item.
- Delete Item.
- Search Item.
- Filter Item.

**TASK-502 — Transaction API**
- Stock In.
- Stock Out.
- Adjustment.
- Transaction History.
- Transaction Validation.

**TASK-503 — Shopping API**
- Create Shopping List.
- Update Shopping List.
- Delete Shopping List.
- Shopping Items.
- Purchase Confirmation.

**TASK-504 — JSON Backup & Restore API**
- Generate versioned JSON export.
- Validate imported JSON schema.
- Restore with authorization and integrity checks.
- Define backup retention and account-data deletion behavior.

**TASK-505 — Image Storage (Conditional)**
- Implementasikan hanya jika upload/penyimpanan gambar ditetapkan sebagai kebutuhan MVP pada desain arsitektur dan data.
- Jika diperlukan: Upload Image, Retrieve Image, Delete Image, dan Image Validation.
- Jika tidak diperlukan untuk MVP, dokumentasikan keputusan penundaan; penggunaan Cloudflare R2 tetap opsional dan tidak menjadi prasyarat backend inti.

**TASK-506 — Notifications**
- Low Stock Notifications.
- Expiry Notifications.
- Reminder Settings.

### Deliverables
Backend feature modules dan integrasi frontend-backend, termasuk JSON backup/restore serta notifikasi in-app dan Web Push. Image storage hanya menjadi deliverable apabila TASK-505 diaktifkan berdasarkan keputusan arsitektur; Cloudflare R2 tidak wajib untuk backend inti.

### Acceptance Criteria
Data tersimpan online dan backend menjaga konsistensi melalui operasi atomik, idempotency, serta kontrol konkurensi. Notifikasi in-app dan Web Push tersedia sesuai dukungan platform.

---

## PHASE 6 — REAL-TIME DATA CONSISTENCY & NOTIFICATIONS

Tujuan:
Memastikan perubahan data online konsisten pada penggunaan multi-perangkat dan menyediakan notifikasi in-app serta Web Push.

### Tasks

**TASK-601 — Server-Authoritative Concurrency Control**
- Menetapkan strategi versioning/optimistic concurrency.
- Menjalankan perubahan stok secara atomik di database.
- Mencegah lost update dan transaksi ganda.
- Menerapkan idempotency key untuk operasi mutasi yang dapat di-retry.
- Mempertahankan riwayat transaksi.

**TASK-602 — In-App Notifications**
- Low Stock Notifications.
- Expiry Notifications.
- Notification Read/Unread State.
- Reminder Settings.

**TASK-603 — Web Push Lifecycle**
- Permission request dan UX penolakan izin.
- Subscribe dan simpan subscription secara aman.
- Unsubscribe dan invalid subscription cleanup.
- Pengiriman push untuk event yang disepakati.
- Uji dukungan browser/platform target.

**TASK-604 — Real-Time Data Refresh**
- Menentukan mekanisme pembaruan data lintas perangkat.
- Menangani stale version dan konflik mutasi.
- Memastikan UI memperlihatkan status hasil mutasi server.

### Deliverables
Server-authoritative real-time data consistency, in-app notifications, dan Web Push.

### Acceptance Criteria
Mutasi data diproses oleh server secara atomik dan idempotent; pengujian konkurensi tidak menghasilkan lost update atau transaksi duplikat. Notifikasi in-app berfungsi dan lifecycle Web Push teruji pada platform yang didukung.

---

## PHASE 7 — DEFERRED PRODUCT ENHANCEMENTS

Tujuan:
Menampung penyempurnaan produk lanjutan tanpa memperkenalkan tier berbayar; seluruh fitur tetap tersedia gratis.

### Tasks

**TASK-701 — Product Improvements Backlog**
- Menyusun prioritas penyempurnaan berdasarkan penggunaan dan feedback.
- Tidak menambahkan feature gating atau usage limits tanpa keputusan baru pemilik produk.

### Deliverables
Backlog penyempurnaan produk yang tetap mengikuti model seluruh fitur gratis.

### Acceptance Criteria
Tidak ada subscription, billing, entitlement berbayar, atau pembatasan fitur yang diimplementasikan dalam ruang lingkup saat ini.

---

## PHASE 8 — ADVANCED FEATURES

Tujuan:
Mengembangkan fitur lanjutan.

### Tasks

**TASK-801 — Advanced Expiry Batch Management**
- Multi-batch expiry records.
- Batch-level stock and expiry tracking.
- Batch-specific expiry alerts.

Catatan: Expiry date visibility, one expiry date per item, and expiry reminders are part of current development scope; only multi-batch handling is deferred.

**TASK-802 — Consumption Analytics**
- Daily Analytics.
- Weekly Analytics.
- Monthly Analytics.
- Usage Trends.

**TASK-803 — Smart Replenishment**
- Consumption Calculation.
- Reorder Recommendation.
- Estimated Stock Depletion.

**TASK-804 — Family Sharing**
- Invite Members.
- Roles.
- Shared Inventory.
- Activity History.

**TASK-805 — Barcode**
- Barcode Scanning.
- Item Lookup.
- Manual Fallback.

**TASK-806 — Android Integration**
- Native Notifications jika diperlukan.
- Android Home Screen Widget melalui implementasi native terpisah jika diperlukan.
- Integrasi fitur sistem Android yang tidak dapat dilakukan oleh PWA murni.

### Deliverables
Advanced StockMate Features.

---

## PHASE 9 — QUALITY ASSURANCE & RELEASE

Tujuan:
Memastikan aplikasi stabil sebelum dirilis.

### Tasks

**TASK-901 — Functional Testing**
- Inventory Testing.
- Transaction Testing.
- Shopping Testing.
- Authentication Testing.
- Web Push lifecycle testing.
- Concurrency and idempotency testing.
- Partial shopping purchase conversion and retry idempotency.

**TASK-902 — UI/UX Testing**
- Light Theme.
- Dark Theme.
- Responsive Layout.
- Touch Interaction.
- Navigation.

**TASK-903 — Online/Connection State Testing**
- App Shell cache behavior.
- Online-required data access.
- Connection loss and recovery UI.
- Ensure no offline mutation or stale local data source.

**TASK-904 — Security Testing**
- Authentication.
- Authorization.
- API Validation.
- Data Isolation.
- Session and authorization verification.
- Household data isolation.
- Web Push subscription security.

**TASK-905 — Performance Testing**
- App Startup.
- Navigation.
- Database Performance.
- API Response.
- Memory Usage.

**TASK-906 — Production Deployment**
- Production Environment.
- Domain Configuration.
- Cloudflare Deployment.
- PWA Validation.
- Release Documentation.

### Deliverables
Production-ready StockMate PWA.

### Acceptance Criteria
Tidak ada bug kritis yang diketahui, seluruh fungsi MVP lulus pengujian, dan aplikasi siap dirilis kepada pengguna.

---

# PART 8 — TASK MANAGEMENT STANDARD

## 8.1 Task Priority

- P0: Critical, wajib selesai sebelum fase berikutnya.
- P1: High, penting untuk MVP.
- P2: Medium, pengembangan lanjutan.
- P3: Low, improvement.

## 8.2 Task Status

- BACKLOG.
- READY.
- IN_PROGRESS.
- BLOCKED.
- REVIEW.
- TESTING.
- DONE.

## 8.3 Task Completion Rules

Task hanya dapat dinyatakan DONE apabila:
1. Implementasi selesai.
2. Acceptance Criteria terpenuhi.
3. Kode diperiksa.
4. Pengujian dilakukan sesuai cakupan.
5. Dokumentasi diperbarui.
6. Progress disimpan ke GitHub.

## 8.4 Dependency Management

AI Agent wajib:
- Memeriksa dependency sebelum mengerjakan task.
- Tidak mengerjakan task yang belum memiliki fondasi.
- Memprioritaskan task yang membuka banyak task berikutnya.
- Menghindari pekerjaan paralel yang mengubah file atau modul yang sama.
- Memisahkan pekerjaan UI, frontend logic, dan backend logic.
- Mengidentifikasi blocker sedini mungkin.

---

# PART 9 — EFFICIENT AI DEVELOPMENT WORKFLOW

## 9.1 Roadmap Optimization

AI Agent harus menyusun urutan kerja berdasarkan prinsip berikut:

1. Selesaikan keputusan arsitektur sebelum coding.
2. Selesaikan database blueprint sebelum membuat API.
3. Selesaikan design system sebelum membuat halaman.
4. Buat reusable components sebelum halaman individual.
5. Buat data access layer sebelum fitur inventory.
6. Buat inventory sebelum dashboard yang bergantung pada inventory.
7. Buat transaksi sebelum analytics.
8. Buat authentication sebelum cloud household.
9. Buat mekanisme real-time refresh dan kontrol konkurensi setelah model data stabil.
10. Seluruh fitur tersedia gratis; jangan membuat subscription, billing, atau feature gating.
11. Lakukan pengujian pada setiap modul, bukan hanya menjelang rilis.

## 9.2 Incremental Development

AI Agent harus mengembangkan aplikasi secara bertahap.

Contoh:
- Jangan membangun seluruh Inventory sekaligus.
- Mulai dari Inventory List.
- Lanjutkan Add Item.
- Lanjutkan Edit Item.
- Lanjutkan Delete Item.
- Lanjutkan Search dan Filter.
- Lanjutkan integrasi transaksi.

Setiap bagian harus dapat diuji sebelum beralih ke bagian berikutnya.

## 9.3 Code Reuse

Sebelum membuat kode baru, AI Agent wajib:
- Memeriksa apakah fungsi sudah tersedia.
- Memeriksa apakah komponen dapat digunakan kembali.
- Memeriksa apakah service sudah tersedia.
- Menghindari duplikasi fungsi.
- Menggunakan satu sumber kebenaran untuk design tokens dan aturan bisnis.

## 9.4 AI Agent Session Startup

Setiap memulai sesi pekerjaan baru, AI Agent wajib:

1. Membaca PRD.
2. Membaca PROJECT_CONTEXT.md.
3. Membaca ROADMAP.md.
4. Membaca TASKS.md.
5. Membaca PROGRESS.md.
6. Memeriksa GitHub repository.
7. Memeriksa perubahan terakhir.
8. Mengidentifikasi task berikutnya.
9. Melanjutkan pekerjaan tanpa mengulang task yang sudah selesai.

## 9.5 AI Agent Session Ending

Sebelum mengakhiri sesi:

1. Menyelesaikan task yang sedang dikerjakan jika memungkinkan.
2. Jika belum selesai, mencatat status IN_PROGRESS.
3. Menyimpan perubahan source code.
4. Memperbarui dokumentasi.
5. Menyimpan checkpoint.
6. Menuliskan task selanjutnya.
7. Melaporkan hasil pekerjaan kepada pengguna.

Format laporan:

**WORK SUMMARY**
- Phase:
- Task ID:
- Task Status:
- Completed Work:
- Files Created:
- Files Modified:
- Tests:
- Known Issues:
- GitHub Commit:
- Next Recommended Task:

---

# PART 10 — GITHUB REPOSITORY STRUCTURE

Struktur awal yang direkomendasikan:

```text
stockmate/
│
├── index.html
├── manifest.json
├── service-worker.js
│
├── assets/
│   ├── icons/
│   ├── images/
│   └── fonts/
│
├── src/
│   ├── css/
│   │   ├── tokens.css
│   │   ├── themes.css
│   │   ├── base.css
│   │   ├── layout.css
│   │   └── components.css
│   │
│   ├── js/
│   │   ├── app.js
│   │   ├── core/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── api/
│   │   ├── state/
│   │   └── utils/
│   │
│   └── data/
│
├── functions/
│   └── api/
│
├── migrations/
│
├── tests/
│
├── docs/
│   └── ai-agent/
│       ├── PROJECT_CONTEXT.md
│       ├── ROADMAP.md
│       ├── TASKS.md
│       ├── PROGRESS.md
│       ├── ARCHITECTURE.md
│       ├── DECISIONS.md
│       ├── CHANGELOG.md
│       └── TEST_REPORT.md
│
├── README.md
└── wrangler.jsonc
```

Struktur ini merupakan rancangan awal dan boleh disesuaikan berdasarkan keputusan arsitektur yang terdokumentasi.

---

# PART 11 — FINAL DEVELOPMENT RULES

1. PRD merupakan acuan utama pengembangan.
2. Repository GitHub `docs/figma-export/assets/` merupakan sumber aset desain operasional untuk implementasi; file Figma asli tetap menjadi sumber authoring/upstream.
3. GitHub merupakan sumber utama source code dan progress.
4. Cloudflare merupakan infrastruktur backend dan deployment.
5. ChatGPT bertindak sebagai AI Development Agent.
6. Semua coding menggunakan HTML, CSS, dan Vanilla JavaScript untuk frontend.
7. Tidak menggunakan React, Node.js runtime, atau framework besar.
8. Aplikasi harus Mobile First.
9. Light Theme dan Dark Theme wajib tersedia.
10. Seluruh judul menggunakan Title Case.
11. Seluruh fitur produk tersedia gratis tanpa pembagian tier dan tanpa batasan penggunaan.
12. Semua perubahan source code harus terdokumentasi.
13. Setiap task harus memiliki Acceptance Criteria.
14. Setiap task yang selesai wajib memiliki checkpoint.
15. AI Agent wajib membuat dan memperbarui Development Roadmap.
16. AI Agent harus melanjutkan dari progress terakhir.
17. Jangan melakukan perubahan besar tanpa mendokumentasikan alasan.
18. Jangan mengklaim pekerjaan selesai tanpa verifikasi.
19. Jangan menghapus data atau fitur tanpa persetujuan.
20. Prioritaskan stabilitas, konsistensi, dan efisiensi pengembangan.

---

# PART 12 — INITIAL EXECUTION INSTRUCTION

Setelah PRD disetujui, AI Development Agent TIDAK BOLEH langsung membangun seluruh aplikasi.

Tahap pertama adalah:

**STEP 1 — ANALYZE**
- Analisis PRD.
- Identifikasi requirement ambigu.
- Identifikasi risiko teknis.
- Identifikasi dependency.

**STEP 2 — PLAN**
- Buat Development Roadmap.
- Buat Task Breakdown.
- Tentukan urutan pekerjaan paling efisien.
- Tentukan MVP scope.
- Tentukan acceptance criteria.

**STEP 3 — PREPARE**
- Siapkan GitHub Repository.
- Buat struktur dokumentasi.
- Buat progress tracking.
- Buat checkpoint protocol.

**STEP 4 — DESIGN**
- Mulai pekerjaan UI/UX di Figma.
- Buat Design System.
- Buat Component Library.
- Buat Screen Design.
- Buat Prototype.

**STEP 5 — IMPLEMENT**
- Mulai frontend foundation.
- Lanjutkan frontend MVP.
- Bangun backend.
- Integrasikan frontend dan backend.
- Implementasikan integrasi API online, autentikasi, konsistensi data real-time, dan Web Push.

**STEP 6 — TEST & RELEASE**
- Lakukan testing.
- Perbaiki bug.
- Validasi PWA.
- Deploy ke Cloudflare.
- Siapkan release.

AI Agent harus melaporkan hasil setiap tahap dan meminta persetujuan ketika terdapat keputusan penting yang belum ditentukan.

**FINAL PRODUCT DIRECTION**

StockMate dikembangkan sebagai aplikasi Online First yang modern, ringan, dan mudah digunakan: browser-based PWA sebagai distribusi awal, kemudian Android APK untuk Google Play. Pengguna wajib login; seluruh data aplikasi disimpan online dan diperbarui melalui server.

Pengembangan dilakukan dengan pendekatan:
- Design First.
- Architecture First.
- Authentication First.
- Online First.
- Modular Development.
- Incremental Coding.
- Continuous Testing.
- Persistent Progress Tracking.

**Product Philosophy:**

"Manage Less. Live More."