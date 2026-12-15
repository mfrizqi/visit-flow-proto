# Visit Flow — Prototype Manajemen Kunjungan

Prototype aplikasi web untuk tim lapangan mencatat dan memantau kunjungan ke entitas **B2G** dan **B2B** dengan frontend Vue 3 + Tailwind CSS dan backend Node.js + Express.

## Keputusan Teknis & Tech Stack
- **Vue 3 (Composition API) + TypeScript:** Memudahkan pengelolaan state filter gabungan, form input, dan validasi UI dengan tipe data yang jelas (`types.ts`) sehingga risiko salah tipe payload/state lebih kecil.
- **Vite:** Dev server & bundling cepat dengan HMR instan serta dukungan plugin `@vitejs/plugin-vue`.
- **Tailwind CSS:** Mempercepat styling layout card bersih/profesional, form, tabel responsif, dan token warna/tipografi tanpa menulis banyak CSS manual.
- **Node.js + Express + `cors`:** Ringan dan cepat untuk menyusun REST API (`/api/auth/login`, `/api/sales`, `/api/entities`, `/api/activities`), middleware auth/guard, serta menangani request dari origin frontend lokal.
- **Penyimpanan In-Memory (`server/store.js` + `server/seed.js`):** Dipilih agar prototype bisa langsung dijalankan dan diuji tanpa setup database server eksternal, dengan trade-off data reset saat proses server restart.
- **Node Test Runner (`node:test` + `node:assert/strict`):** Memungkinkan pengujian endpoint, filter, validasi, hak akses role, dan alur entitas berjalan native tanpa dependensi test framework tambahan.

## Akun Demo (Wajib Login)
- **Sales / Field Ops:** `rina.sales@visitflow.local` / `VisitFlow#2026` (role: `sales`, hanya bisa mengelola kunjungan milik akunnya sendiri dan tidak bisa memanipulasi `salesName` / `ownerId` via URL/body)
- **Supervisor:** `budi.lead@visitflow.local` / `LeadFlow#2026` (role: `supervisor`, dapat memantau seluruh aktivitas tim)

> Catatan keamanan: seluruh endpoint `/api/entities` dan `/api/activities` dilindungi autentikasi token/session di server. Route frontend dijaga di UI, namun validasi otorisasi & scope data ditegakkan di backend sehingga manipulasi parameter URL atau ID tidak melanggar hak akses.

## Cara Menjalankan

### 1. Backend & Test
```bash
cd server
npm install
npm test
npm run dev
```
Backend berjalan di `http://localhost:4000`.

### 2. Frontend
```bash
cd client
npm install
npm run dev
```
Frontend berjalan di `http://localhost:5173`.

## Keputusan Teknis & Tech Stack
- **Frontend:** Vue 3 (Composition API + TypeScript) + Vite + Tailwind CSS + GSAP. Dipilih karena reaktivitas state filter dan form yang rapi, utility styling cepat dengan surface card bersih/profesional, serta GSAP stagger/transition yang halus dengan dukungan `prefers-reduced-motion`.
- **Tipografi:** `Bricolage Grotesque` (heading), `IBM Plex Sans` (body/form), dan `IBM Plex Mono` (kode ID, tanggal, status).
- **Backend:** Node.js + Express + penyimpanan terstruktur di memori (`server/store.js`) yang di-seed otomatis dari `server/seed.js`. Dipilih agar cepat dijalankan tanpa instalasi database server eksternal.

## Batasan yang Diketahui
- Data tersimpan di memori proses Node.js (`server/store.js`); restart server akan mengembalikan data ke seed awal.
- Token sesi disimpan di memori proses backend untuk kebutuhan prototype lokal; untuk produksi perlu database persisten (misalnya PostgreSQL/SQLite) dan rotasi/penyimpanan token yang lebih ketat.

## Transparansi Penggunaan AI
- **Estimasi penggunaan AI:** ~65% untuk scaffolding struktur proyek, drafting endpoint/filter/test, dan perapihan UI/README; ~35% peninjauan alur bisnis, aturan keamanan endpoint, dan penyesuaian requirement.
- **Fungsi/bagian yang dibantu AI:** `server/store.js`, `server/index.js`, `server/api.test.js`, `client/src/App.vue`, `client/src/api.ts`, `client/src/style.css`, dan `README.md`.
