# Engineering Rules & Guidelines for AI Assistant

> **Directive**: Baca aturan ini **satu kali** pada awal sesi dan ingat dalam memori kerja. Jangan membaca file ini berulang-ulang tanpa alasan atau meminta pengguna mengulang instruksi yang sudah tercakup di sini. Dokumen ini adalah sumber kebenaran tunggal untuk **struktur kode, TypeScript, komentar, Next.js 16, dan integrasi stack (Supabase + Gemini + MapLibre)** di proyek SINTAS.

---

## 1. Project Structure (Next.js 16 Component-Based & DRY)

Proyek ini menggunakan **Next.js 16 App Router (Fullstack)** dengan arsitektur murni **Component-Based** (**DILARANG** membuat folder `features/`) untuk memaksimalkan prinsip **DRY (Don't Repeat Yourself)** dan penggunaan ulang komponen di seluruh landing page (`/*`) maupun web app (`/sintas/*`):

```text
sintas/
├── md/                           # Dokumentasi produk, desain, dan aturan engineering
│   ├── RULES.md                  # Aturan baku engineering & standar kode (file ini)
│   ├── DESIGN.md                 # Design system, token warna, tipografi, dan animasi
│   ├── SINTAS-MVP.md             # Ringkasan awal konsep MVP SINTAS
│   ├── PRD.md                    # Master PRD (visi, peran, F1–F8, alur bisnis)
│   ├── PRD-MAP.md                # Spesifikasi pengalaman map-based & marker penjual
│   ├── PRD-DATABASE.md           # Skema Supabase PostgreSQL + PostGIS, RLS, Storage
│   ├── PRD-AI-GEMINI.md          # Integrasi Gemini AI multimodal & mesin harga
│   ├── PRD-ARCHITECTURE.md       # Arsitektur Next.js 16, routing /* vs /sintas/*, SSR
│   └── TASK.md                   # Breakdown task per modul (M0–M9) & pelacakan progres
├── proxy.ts                      # Next.js 16 Request Proxy (refresh sesi Supabase & guard /sintas/*)
├── app/                          # Next.js App Router (routing, layout, page, route handlers)
│   ├── layout.tsx                # Root Layout minimal (font, metadata dasar, Toaster)
│   ├── globals.css               # Konfigurasi Tailwind CSS v4 & design tokens
│   ├── loading.tsx               # Global loading UI
│   ├── error.tsx                 # Global error boundary
│   ├── not-found.tsx             # Halaman 404
│   ├── (marketing)/              # Landing page & halaman publik (URL tetap /*)
│   │   ├── layout.tsx            # Chrome marketing (NavbarPill, ScrollProgress, Lenis, Footer)
│   │   ├── page.tsx              # Landing page (/)
│   │   └── peta/                 # Peta publik marker penjual (/peta)
│   ├── (auth)/                   # Halaman autentikasi (/login, /register, /auth/callback)
│   ├── sintas/                   # Web App terautentikasi (wajib login, diproteksi proxy + server)
│   │   ├── layout.tsx            # App Shell (navigasi aplikasi + validasi sesi server)
│   │   ├── page.tsx              # Redirect / dashboard peta utama (/sintas)
│   │   ├── peta/                 # Workspace peta interaktif pembeli (/sintas/peta)
│   │   ├── lot/                  # Posting lot (/sintas/lot/baru) & detail (/sintas/lot/[id])
│   │   ├── lot-saya/             # Manajemen lot & pesanan masuk petani (/sintas/lot-saya)
│   │   ├── pesanan/              # Status pesanan, bayar, terima/tolak (/sintas/pesanan)
│   │   ├── profil/               # Profil akun & titik lokasi penjual (/sintas/profil)
│   │   └── admin/                # Panel admin (/sintas/admin/*)
│   └── api/                      # Route Handlers hanya untuk webhook & integrasi eksternal
│       └── webhooks/payment/     # Verifikasi webhook payment gateway
├── components/                   # Sentral komponen UI reusable (Component-Based & DRY)
│   ├── ui/                       # Primitives atomik (Button, Input, Badge, GradeBadge, Card, Dialog, Chip)
│   ├── common/                   # Komponen gabungan lintas halaman (NavbarPill, Footer, LotCard, EmptyState)
│   ├── map/                      # Komponen peta reusable (HarvestMap, SellerMarker, LotPopup, LocationPicker)
│   ├── forms/                    # Form fields reusable, CameraCapture, ImageUploader, PriceInput
│   ├── feedback/                 # Skeletons, Spinners, ToasterProvider, AlertBanner, DisclaimerBanner
│   └── sections/                 # Section modular khusus landing page
├── actions/                      # Server Actions ('use server') terpusat per domain (auth, lots, grading, orders, admin)
├── hooks/                        # Custom React hooks reusable (useDebounce, useGeolocation, useMapViewport, useLotFilters)
├── lib/                          # Utilitas murni & integrasi layanan
│   ├── supabase/                 # client.ts, server.ts (server-only), admin.ts (server-only), middleware.ts
│   ├── gemini/                   # client.ts, grading.ts, prompts.ts, schemas.ts (semua server-only)
│   ├── validators/               # Skema Zod bersama (Single Source of Truth client & server)
│   ├── pricing.ts                # Kalkulasi deterministik mesin harga
│   ├── geo.ts                    # Utilitas koordinat, bounding box, format jarak
│   ├── format.ts                 # Formatter Rupiah, tanggal, berat, persentase
│   ├── motion.ts                 # Token animasi Motion
│   └── utils.ts                  # Helper murni (cn, type guards)
├── types/                        # Kontrak TypeScript terpusat (common.ts, database.ts, domain.ts, map.ts, gemini.ts, landing.ts)
├── constants/                    # Konstanta domain, enum metadata, konfigurasi rute & peta
└── supabase/                     # Migrasi SQL, PostGIS RPC, RLS policies, dan seed data
    └── migrations/
```

**Aturan penempatan file:**
- Halaman (`page.tsx`) harus tipis: tugasnya hanya mengambil data di server, mengatur layout, dan merangkai komponen dari `components/`.
- Jangan meletakkan komponen reusable di dalam folder `app/`. Komponen yang bisa dipakai lebih dari satu tempat wajib berada di `components/`.
- Jangan menduplikasi logika query atau mutasi di banyak halaman; pusatkan mutasi di `actions/` dan query server reusable di `lib/`.

---

## 2. File Header & Commenting Convention

Terapkan disiplin komentar *high-signal, zero-noise* berikut pada **seluruh** file TypeScript/TSX:

### A. Komentar Awal File (Wajib)
Setiap file `.ts` / `.tsx` **wajib** diawali komentar ringkas di baris paling atas yang menjelaskan **untuk apa file ini dibuat**, sehingga siapa pun langsung paham tanggung jawab file tanpa harus membaca seluruh isinya:

```ts
/**
 * @file Harga Rekomendasi Sayur - Kalkulasi deterministik harga pembeli, harga bersih petani, batas bawah, dan sinyal panen.
 */
```

### B. Komentar di Dalam Kode (Selektif & Tanpa Noise)
- **DILARANG** memberi komentar pada setiap baris kode.
- **DILARANG** memberi komentar pada fungsi, variabel, atau komponen yang tujuannya sudah jelas dari **nama fungsi** maupun **isi kodenya** (*self-explanatory*).
- **HANYA** tulis komentar pada fungsi atau blok kode apabila:
  1. Tujuan fungsi, alasan keputusan bisnis (*why*), atau efek sampingnya tidak langsung terlihat jelas dari nama atau implementasinya.
  2. Terdapat algoritma non-trivial, rumus bisnis khusus, batasan keselamatan (misal aturan penurunan grade AI), penanganan edge-case, atau workaround teknis.
- Komentar harus singkat, menjelaskan **alasan ("mengapa")**, bukan mengulang sintaks ("apa").

### C. Contoh Benar vs Salah

```ts
// SALAH — komentar berulang pada setiap baris dan pada fungsi yang sudah jelas dari namanya
// Mengambil harga terformat ke Rupiah
export function formatRupiah(amount: number): string {
  // Membuat instance formatter IDR
  const formatter = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR" });
  // Mengembalikan hasil format
  return formatter.format(amount);
}

// BENAR — tidak perlu komentar karena nama dan kode sudah jelas
export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

// BENAR — komentar singkat karena menerapkan aturan keselamatan bisnis non-intuitif
// Menurunkan grade satu tingkat bila keyakinan model di bawah ambang 70% untuk mencegah klaim mutu berlebih.
export function resolveEffectiveGrade(rawGrade: Grade, confidencePct: number): Grade {
  if (confidencePct >= MIN_CONFIDENCE_THRESHOLD) {
    return rawGrade;
  }
  return downgradeOneLevel(rawGrade);
}
```

---

## 3. Strict TypeScript Standards

- **Zero `any` Policy**: Dilarang keras memakai tipe `any` (termasuk `as any`, `Record<string, any>`, atau mematikan lint dengan `eslint-disable`). Jika tipe belum pasti, gunakan `unknown` dan lakukan *type narrowing* melalui Type Guards atau validasi **Zod**.
- **Wajib Memanfaatkan Generic Types**:
  - Gunakan generic (`<T>`, `<TData>`, `<TError>`, `<TItem>`, `<TParams extends Record<string, unknown>>`) untuk kontrak respons, fungsi utilitas, custom hooks, dan komponen reusable.
  - Contoh standar di proyek:
    - `ActionResult<TData, TError = ActionError>` (discriminated union hasil Server Actions).
    - `PaginatedResult<TItem>` (hasil daftar berhalaman).
    - `MapMarkerItem<TMeta>` (marker peta generik dengan payload metadata terketik).
    - `SelectOption<TValue extends string = string>` dan komponen generik `DataList<TItem>`.
- **Discriminated Unions untuk State**: Modelkan state asinkron, form, dan proses AI dengan *discriminated union* (misal `AsyncState<TData>` dengan `status: "idle" | "loading" | "success" | "error"`), bukan kombinasi banyak boolean opsional (`isLoading`, `isError`, `data?`).
- **Immutability & Utility Types**:
  - Gunakan `Readonly`, `readonly` pada property/array kontrak, serta `Partial`, `Pick`, `Omit`, `Record`, `Extract`, `Exclude`.
  - Gunakan `as const satisfies Record<...>` untuk tabel lookup agar validasi tipe dan inferensi literal tetap utuh.
- **Tanpa Non-Null Assertion (`!`) & Casting Buta**: Hindari `value!` dan `data as MyType` tanpa validasi runtime pada data eksternal (response API, output Gemini, `FormData`, `searchParams`).
- **Tipe Database Terketik**: Selalu gunakan tipe generated Supabase (`Database` di `types/database.ts`) pada seluruh client Supabase agar nama tabel, kolom, enum, dan RPC tervalidasi pada waktu kompilasi.
- **Explicit Boundary Types**: Fungsi yang diekspor (terutama di `actions/`, `lib/`, dan `hooks/`) wajib mendeklarasikan tipe parameter dan return type secara eksplisit.

---

## 4. DRY Principle & Component-Based Architecture

- **Single Source of Truth**:
  - Definisi grade, warna, label, dan pengali harga hanya didefinisikan **satu kali** di `constants/grades.ts`, lalu dipakai ulang oleh `GradeBadge`, `SellerMarker` di peta, filter, dan mesin harga.
  - Skema validasi **Zod** didefinisikan sekali di `lib/validators/` lalu dipakai bersama oleh form client dan Server Actions.
- **Component-Based Composition**:
  - Bangun halaman dari komponen kecil dengan tanggung jawab tunggal (**Single Responsibility Principle**).
  - Gunakan *composition* (`children`, render props, slot props) dibanding membuat komponen monolitik dengan puluhan prop boolean.
  - Komponen UI di `components/ui/` harus agnostik terhadap bisnis/database (hanya menerima props primitif/generik).
- **Aturan Ekstraksi Kode**:
  - Markup UI dipakai di ≥ 2 tempat atau melebihi ~120 baris dengan sub-tanggung jawab jelas → pecah ke `components/ui/`, `components/common/`, `components/map/`, atau `components/forms/`.
  - State/efek browser berulang (debounce, geolokasi, sinkronisasi filter URL, viewport peta) → ekstrak ke `hooks/`.
  - Logika bisnis murni (rumus harga, penurunan grade, kalkulasi jarak, formatting) → ekstrak ke `lib/` sebagai *pure functions* yang mudah diuji tanpa dependensi React.
  - Nilai konstan, ambang batas, konfigurasi rute, dan pusat koordinat default → simpan di `constants/` (dilarang *magic numbers* tersebar di komponen).

---

## 5. Next.js 16 Fullstack Best Practices (App Router)

Proyek ini berjalan pada **Next.js 16.4** dengan `cacheComponents: true` dan `partialPrefetching: true`. Wajib patuhi konvensi Next.js 16 berikut:

- **Server Components by Default**: Semua komponen di `app/` dan `components/` adalah React Server Components (RSC) secara default.
- **`'use client'` Hanya di Leaf Components**: Tambahkan `'use client'` hanya pada komponen terkecil yang benar-benar membutuhkan state React, event handler, browser API (kamera, geolokasi), animasi Motion, atau MapLibre GL. Jangan menandai seluruh `page.tsx` atau `layout.tsx` sebagai client component.
- **`proxy.ts` (Pengganti `middleware.ts`)**: Di Next.js 16, gunakan file `proxy.ts` di root proyek (ekspor fungsi `proxy`) untuk penyegaran sesi Supabase dan redirect optimistik pada rute `/sintas/*`. Jangan melakukan query database berat di dalam `proxy.ts`.
- **Async Request APIs**: Selalu `await` pada `params`, `searchParams`, `cookies()`, dan `headers()` di Page, Layout, Route Handler, dan Server Actions.
- **Caching Model Next.js 16 (`cacheComponents`)**:
  - Gunakan direktif `'use cache'` disertai `cacheLife(...)` dan `cacheTag(...)` secara eksplisit untuk data publik yang stabil (daftar komoditas, harga acuan, konfigurasi rubrik).
  - Jangan memberi `'use cache'` pada data per-pengguna atau data live (lot aktif di peta, pesanan user, panel admin); bungkus komponen pengambil data dinamis tersebut dengan `<Suspense fallback={<Skeleton />}>` untuk streaming.
  - Gunakan `revalidatePath` atau `updateTag` / `revalidateTag` setelah mutasi data agar UI langsung sinkron.
- **Pemisahan Jalur `READ` vs `WRITE` (CQRS-Lite Best Practice)**:
  - **Initial Read (SSR / Streaming):** Ambil data awal langsung di React Server Components melalui `lib/queries/`.
  - **Interactive Client Read Frekuensi Tinggi (Peta, Filter Live, Realtime):** Panggil langsung ke backend **Supabase PostgREST / RPC** dari browser (`lib/supabase/client.ts`) yang diamankan oleh RLS & RPC `SECURITY DEFINER` non-PII, memakai mapper isomorfik bersama di `lib/queries/` (1-hop `Browser -> Supabase`). **DILARANG** memakai Server Actions (`POST`) untuk query baca (`READ`) interaktif.
  - **Server Actions (`actions/` — Khusus `WRITE` & Rahasia Server):** Gunakan Server Actions (`'use server'`) **hanya** untuk mutasi atau orkestrasi yang membutuhkan rahasia server (auth cookie SSR, posting lot, grading Gemini `GEMINI_API_KEY`, buat pesanan, inspeksi, aksi admin). Setiap Server Action wajib: (1) memverifikasi sesi via `supabase.auth.getUser()`, (2) memverifikasi peran & kepemilikan data, (3) memvalidasi input dengan Zod, dan (4) mengembalikan `ActionResult<TData>` terstruktur tanpa membocorkan stack trace internal.
  - **Route Handlers (`app/api/`)**: Digunakan untuk endpoint HTTP standar bagi integrasi eksternal seperti webhook payment gateway atau cron/health check.
- **Isolasi Server-Only**: Modul yang mengakses kredensial server (`lib/supabase/server.ts`, `lib/supabase/admin.ts`, `lib/gemini/*`) wajib mengimpor `import "server-only"` di baris awal.
- **Optimasi Bawaan**:
  - Gunakan `next/image` untuk gambar statis dan foto dari Supabase Storage (daftarkan domain Storage di `next.config.ts`).
  - Gunakan `next/font` di `app/layout.tsx` dan Metadata API (`metadata` / `generateMetadata`) pada setiap rute.

---

## 6. Guardrails Stack: Supabase, Gemini AI, & MapLibre

### A. Supabase (PostgreSQL + PostGIS + Auth + Storage)
- Gunakan paket `@supabase/ssr` dengan pemisahan klien browser (`lib/supabase/client.ts`) dan klien server (`lib/supabase/server.ts`).
- **RLS Wajib Aktif**: Setiap tabel di skema `public` wajib mengaktifkan Row Level Security (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`). Jangan pernah menonaktifkan RLS sebagai jalan pintas.
- **Service Role Terbatas**: `SUPABASE_SERVICE_ROLE_KEY` (`lib/supabase/admin.ts`) hanya boleh digunakan pada webhook terverifikasi signature atau tugas sistem terkontrol; dilarang diekspos ke client atau dipakai untuk query pengguna biasa.
- Operasi stok kritis (pengurangan berat lot saat pesanan dibuat) wajib berjalan secara atomik melalui fungsi RPC PostgreSQL (`FOR UPDATE`) guna mencegah *race condition*.

### B. Google Gemini AI (`@google/genai`)
- Seluruh panggilan Gemini wajib berjalan di **server** (`lib/gemini/`). `GEMINI_API_KEY` tidak boleh memiliki prefix `NEXT_PUBLIC_`.
- Gunakan **Structured Output** (`responseMimeType: "application/json"` + `responseSchema`) dan validasi ulang hasilnya menggunakan skema Zod di server sebelum disimpan ke database.
- Aturan keselamatan produk (penolakan foto tidak valid, penurunan 1 grade saat confidence < 70%, disclaimer "indikasi mutu, bukan jaminan keamanan pangan") wajib ditegakkan di logika server TypeScript, bukan hanya bergantung pada instruksi prompt.

### C. MapLibre GL & Peta Interaktif (`react-map-gl/maplibre`)
- Komponen peta yang memakai `maplibre-gl` wajib dimuat dengan `next/dynamic(..., { ssr: false })` di dalam wrapper client dengan fallback skeleton yang jelas.
- Gunakan data GeoJSON + layer clustering untuk kumpulan marker penjual agar tetap responsif di perangkat ponsel kelas bawah.
- Simpan filter peta (komoditas, grade, radius, harga) di URL `searchParams` atau custom hook terpusat agar sinkron antara tampilan **Peta** dan tampilan **Daftar** (DRY).

---

## 7. Styling with Tailwind CSS (v4)

- **Utility-First & Token Design**: Ikuti token warna, tipografi, radius, dan aturan aksesibilitas WCAG AA di [DESIGN.md](./DESIGN.md). Jangan memakai hex mentah bila token semantic/grade sudah tersedia.
- **Class Merging dengan `cn()`**: Selalu gunakan helper `cn()` (`clsx` + `tailwind-merge`) dari `@/lib/utils` saat menggabungkan class dinamis atau `className` opsional:
  ```tsx
  import { cn } from "@/lib/utils";

  export function Card({ className, ...props }: CardProps) {
    return (
      <div
        className={cn("rounded-card border border-border bg-surface p-6 shadow-soft", className)}
        {...props}
      />
    );
  }
  ```
- **Hindari Inline Styles**: Dilarang menggunakan `style={{ ... }}` untuk styling statis; hanya diizinkan untuk nilai yang dihitung pada runtime (misalnya posisi transform/animasi dinamis atau dimensi viewport peta).
- **Mobile-First Responsive**: Rancang tampilan terlebih dahulu untuk layar ponsel (target utama petani dan pembeli di lapangan), lalu perluas dengan breakpoint `sm:`, `md:`, `lg:`, `xl:`.

---

## 8. Task Tracking Protocol (`md/TASK.md`)

Setiap kali pengguna meminta generate kode berdasarkan task ID (`T-XX.Y`) atau modul (`M0`–`M9`) di [TASK.md](./TASK.md), AI Assistant **wajib** mengikuti protokol berikut:

1. **Verifikasi Sinkronisasi Sebelum Coding**:
   - Baca detail task terkait di `md/TASK.md`, periksa seluruh dependensi pada `Depends On`, dan cocokkan nama file (`Target Files`) serta simbol/tipe (`Shared Contracts`) dengan dokumen PRD yang dirujuk (`PRD Ref`).
   - Jika ada dependensi yang belum selesai (`[ ]`), beri tahu pengguna sebelum menulis kode atau selesaikan dependensinya lebih dahulu dengan izin pengguna.
2. **Eksekusi Terfokus & Terverifikasi**:
   - Kerjakan **hanya** cakupan micro-task yang diminta agar perubahan kecil, bersih, dan tidak mengganggu modul lain.
   - Pastikan seluruh syarat `DoD` (termasuk typecheck/lint bila relevan) terpenuhi sebelum menyatakan task selesai.
3. **Penandaan Otomatis di `md/TASK.md` (Wajib)**:
   - Saat mulai mengerjakan task multi-langkah, tandai dengan `🟡 *(in-progress)*`.
   - Segera setelah kode selesai dibuat dan diverifikasi, **wajib** perbarui baris task di `md/TASK.md` menjadi:
     ```markdown
     - [x] **`T-XX.Y`** ~~Judul task~~ ✅ *(selesai YYYY-MM-DD)*
     ```
   - Perbarui juga hitungan progres (`done / total`) dan status modul pada **Tabel Ringkasan Progres per Modul** (§2) di bagian atas `md/TASK.md`.
