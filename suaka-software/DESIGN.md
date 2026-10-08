# UI/UX DESIGN SYSTEM & GUIDELINES — SUAKA FRONTEND V5

## Art Direction: CALM OPERATIONAL FUTURISM

> SUAKA adalah dashboard monitoring Cloud-IoT wearable pasca-bencana. UI harus terasa seperti **modern monitoring/control center yang tenang dan terpercaya** — bukan generic SaaS dashboard, bukan admin template, bukan cyberpunk.
> Dokumen ini adalah design specification utama untuk implementasi frontend. Semua guideline harus actionable dan dapat diterjemahkan langsung menjadi Tailwind classes, CSS variables, dan React component states tanpa menebak-nebak.

---

## 1. KONTEKS & BATASAN DOMAIN (CRITICAL — TIDAK BERUBAH)

- **Sifat Aplikasi:** Dashboard pemantauan perangkat _Cloud-IoT wearable_ pasca-bencana[cite: 1].
- **Terminologi Wajib (DILARANG KERAS MENGGUNAKAN ISTILAH KLINIS):**
  - Gunakan kata **"Penyintas"** (BUKAN pasien/klien/korban)[cite: 1].
  - Gunakan frasa **"autonomous haptic grounding cue"** (BUKAN terapi, pengobatan, atau penanganan)[cite: 1].
  - Jangan gunakan istilah psikiatri seperti _serangan panik_, _diagnosa_, atau _menyembuhkan_[cite: 1].
- **Luaran Antarmuka:** Dashboard web yang merender data relasional administratif (Supabase) dan data aliran telemetri sensor (via Mosquitto WebSocket port 9001)[cite: 1].

---

## 2. SISTEM ROLE & AKSES (Berdasarkan Supabase RLS — TIDAK BERUBAH)

Akses antarmuka dirender bersyarat berdasarkan peran pengguna (`posko_staff.role`)[cite: 1]:

1. **Admin:** Akses penuh (SELECT/INSERT/UPDATE/DELETE) ke semua halaman master data dan dapat melihat data dari semua posko[cite: 1].
2. **Nakes:** Hak akses **SELECT-only**[cite: 1]. UI hanya boleh merender baris data Penyintas yang memiliki `assigned_staff_id` sesuai dengan ID Nakes yang sedang login[cite: 1]. Dilarang merender tombol "Tambah", "Edit", atau "Hapus" pada antarmuka pengguna Nakes[cite: 1].

---

## 3. PRINSIP DESAIN (PRIORITY ORDER — WAJIB DITAATI)

Ketika terjadi konflik antar-keputusan desain, gunakan urutan prioritas ini. **Jangan pernah membaliknya:**

1. **Correct information** — data yang benar mengalahkan segalanya
2. **Usability**
3. **Information hierarchy**
4. **Consistency**
5. **Responsiveness**
6. **Accessibility**
7. **Visual polish**
8. **Decorative effects** — selalu yang terakhir

### 3.1 Information Hierarchy > Decoration

Visual hierarchy dibentuk terutama melalui: **typography, size, spacing, alignment, grouping, contrast, layout** — BUKAN melalui gradients, glow, glassmorphism, shadows, atau animations. Decorative effects hanya boleh menjadi _enhancement_.

### 3.2 Minimalist ≠ Empty

- Jangan membuat component besar hanya untuk menciptakan whitespace.
- Whitespace digunakan untuk **hierarchy**, bukan untuk mengisi ruang kosong.
- Dilarang: KPI card terlalu tinggi, banyak area kosong tanpa informasi, table terdorong terlalu jauh ke bawah, dashboard terasa seperti kumpulan empty cards.

### 3.3 Every Visual Accent Must Have a Purpose

> Setiap aksen visual harus mengkomunikasikan sesuatu.

| Aksen            | Makna                                  |
| ---------------- | -------------------------------------- |
| Hijau `#4CAF4F`  | operational / healthy / Aktif / Normal |
| Merah `#E53835`  | stress / error / destructive           |
| Biru `#2194F3`   | information / navigation / link        |
| Netral / abu-abu | inactive / unavailable / **No Data**   |

Gradient, glow, blur, dan animation **dilarang** digunakan hanya karena "terlihat futuristic".

---

## 4. ART DIRECTION: CALM OPERATIONAL FUTURISM

### 4.1 Karakter visual yang dikejar

- calm, precise, clean, modern, operational, trustworthy
- subtle technology feel melalui: typography, precision, data hierarchy, micro-interaction, subtle live indicators, restrained accents

### 4.2 Yang harus DIHINDARI

- cyberpunk, neon, sci-fi decoration
- excessive HUD, excessive glass, glowing borders everywhere, floating cards everywhere
- Futuristic feeling **bukan** berasal dari dekorasi berlebihan

### 4.3 Aturan Glass / Gradient / Glow (RESTRAINED)

**Default: 90–95% UI surfaces harus tetap solid / neutral.**

**Glass** — hanya pada: Topbar, modal, popover, dropdown, floating temporary surfaces.
Dilarang sebagai default untuk: KPI cards, tables, forms, primary content surfaces.

**Gradient** — hanya pada: login background, very subtle page accent, optional hero accent.
Dilarang sebagai default card background.

**Glow** — hanya untuk: active live state, critical attention state, selected primary action.
Dilarang memberikan glow pada setiap component.

---

## 5. DESIGN TOKENS

### 5.1 Typography

- **Primary Font (Headings, Title Cards, Big Stats):** `Cabinet Grotesk` — geometris, tebal untuk judul; heading besar boleh memakai `tracking: -0.02em` untuk kesan editorial-presisi.
- **Secondary Font (Body, Tables, Inputs):** `General Sans` — bersih, keterbacaan tinggi.
- **Numerik telemetri & statistik:** `font-variant-numeric: tabular-nums` agar angka streaming stabil (instrument-panel feel tanpa font monospace).
- **Micro-label (label status/telemetri kecil):** `text-[11px]`, `uppercase`, `tracking-[0.08em]`, warna `#7A7A7A`.

Hierarki:

| Level              | Font            | Size                  | Weight       | Color     |
| ------------------ | --------------- | --------------------- | ------------ | --------- |
| Page Title         | Cabinet Grotesk | `text-2xl`            | 600/700      | `#1D2939` |
| Card/Section Title | Cabinet Grotesk | `text-base`           | 600          | `#1D2939` |
| Body               | General Sans    | `text-sm`             | 400/500      | `#1D2939` |
| Secondary text     | General Sans    | `text-xs`/`text-sm`   | 400          | `#7A7A7A` |
| Micro-label        | General Sans    | `text-[11px]`         | 500/600      | `#7A7A7A` |
| Big stat number    | Cabinet Grotesk | `text-4xl`–`text-5xl` | 500 (Medium) | `#1D2939` |

> **Catatan revisi:** angka statistik KPI tidak lagi default `text-5xl` raksasa. Gunakan `text-3xl`–`text-4xl` pada KPI compact agar section tidak memakan vertical space. `text-5xl` hanya untuk hero khusus (mis. halaman detail).

### 5.2 Color Palette

**Warna inti (identitas SUAKA, tetap):**

| Token               | Hex       | Kegunaan                                                   |
| ------------------- | --------- | ---------------------------------------------------------- |
| `--brand` Primary   | `#4CAF4F` | tombol utama, active state, indikator Aktif/Normal/baterai |
| `--error` Stress    | `#E53835` | indikator Stress, tombol destruktif/hapus                  |
| `--info` Link       | `#2194F3` | teks interaktif ("Lihat Semua"), navigasi informasi        |
| `--bg` Background   | `#F8FAFC` | latar utama (Slate 50)                                     |
| `--surface` Surface | `#FFFFFF` | card solid, konten utama                                   |
| `--text-main`       | `#1D2939` | teks dominan                                               |
| `--text-muted`      | `#7A7A7A` | subtitle, placeholder, teks inaktif                        |
| `--border`          | `#EAECF0` | garis tipis halus                                          |

**Token status (badge):**

| Status                                  | Background | Text      | Accent dot         |
| --------------------------------------- | ---------- | --------- | ------------------ |
| Aktif / Normal                          | `#C8E6C9`  | `#1D2939` | `#4CAF4F`          |
| Stress                                  | `#FF7C79`  | `#1D2939` | `#E53835`          |
| Tidak Aktif / No Data / Belum Di-assign | `#F5F7FA`  | `#1D2939` | `#98A2B3` (netral) |

**Token efek (dipakai sangat terbatas, sesuai Section 4.3):**

| Token         | Nilai                                            | Kegunaan                                    |
| ------------- | ------------------------------------------------ | ------------------------------------------- |
| Aurora Start  | `#4CAF4F` @ 6% opacity                           | aksen login/hero saja                       |
| Aurora Mid    | `#2194F3` @ 5% opacity                           | aksen login/hero saja                       |
| Aurora End    | `#9B7EDE` @ 4% opacity                           | aksen login/hero saja                       |
| Glass Surface | `rgba(255,255,255,0.75)` + `backdrop-blur(12px)` | Topbar, modal, popover, dropdown            |
| Glass Border  | `rgba(255,255,255,0.65)`                         | tepi elemen glass                           |
| Glow Brand    | `0 0 24px rgba(76,175,79,0.15)`                  | live state / aksi utama terpilih            |
| Glow Stress   | `0 0 20px rgba(229,56,53,0.15)`                  | transisi status Stress yang butuh attention |
| Ring Focus    | `ring-2 ring-[#4CAF4F]/25`                       | focus state                                 |

**Aturan 90/5/5:** ±90% permukaan solid & netral, ≤5% glass/transparan, ≤5% glow/gradasi.

---

## 6. STATUS MODEL (BUSINESS/DISPLAY RULES — WAJIB TEGAS)

### 6.1 Dua Dimensi yang Berbeda

**Status Perangkat** dan **Status Fisiologis** adalah **dua dimensi yang berbeda** dan dihitung **secara independen**. Dilarang membuat shortcut seperti `offline → No Data`.

### 6.2 Status Perangkat (Device Status)

Sumber data: `devices.current_status`.

| Nilai di database          | Render di UI    |
| -------------------------- | --------------- |
| `running`, `calibrating`   | **Aktif**       |
| `offline`, `error_contact` | **Tidak Aktif** |

### 6.3 Status Fisiologis (Physiological Status)

Sumber data: latest valid physiological telemetry + `stress_prediction`.

**Freshness threshold (eksplisit):**

```
Umur telemetry <= 30 menit  → masih dianggap valid
Umur telemetry > 30 menit   → No Data
```

Aturan:

| Kondisi                                        | Status Fisiologis |
| ---------------------------------------------- | ----------------- |
| Telemetry valid (≤30 menit) + prediction = 0   | **Normal**        |
| Telemetry valid (≤30 menit) + prediction = 1   | **Stress**        |
| Telemetry > 30 menit                           | **No Data**       |
| Belum pernah ada valid physiological telemetry | **No Data**       |
| Belum tersedia inference result yang valid     | **No Data**       |

### 6.4 Device Status ≠ Physiological Status (CONTOH WAJIB)

```
Device: Tidak Aktif
Latest valid telemetry: 12 menit lalu
stress_prediction: 0
→ Status Fisiologis: Normal
```

Device sekarang tidak aktif, tetapi data fisiologis valid dalam 30 menit terakhir masih ada.

```
Device: Aktif
Latest valid telemetry: 40 menit lalu
→ Status Fisiologis: No Data
```

### 6.5 Calibrating State

Saat device `calibrating`:

- Status Perangkat = **Aktif**
- Status Fisiologis = **No Data** (sampai tersedia valid inference result)
- Jangan pernah menganggap fase calibration sebagai **Normal**.

### 6.6 No Data Adalah First-Class State

No Data **bukan** Stress, **bukan** Error, **bukan** Normal, **bukan** Tidak Aktif.

> No Data = sistem tidak memiliki physiological telemetry valid yang masih berada dalam freshness window 30 menit.

- Visual: **netral / muted** (abu-abu `#F5F7FA`, dot `#98A2B3`).
- **Dilarang menggunakan warna merah untuk No Data.**
- Tooltip boleh menjelaskan alasan: _"Tidak ada telemetry valid dalam 30 menit terakhir."_ — tetapi jangan jadikan tooltip satu-satunya tempat informasi penting.

### 6.7 KPI Data Integrity (Invariant)

Untuk Total Penyintas:

```
Normal + Stress + No Data = Total Penyintas
```

Dashboard **wajib** mempertahankan invariant ini. Tidak boleh ada Penyintas yang "hilang" dari ketiga kategori.

---

## 7. PAGE COMPOSITION

### 7.1 Dashboard (WAJIB urutan ini)

```
Page Header
↓
4 KPI Cards (compact, satu row di desktop)
↓
Search + Filter
↓
Monitoring Table  ← primary operational surface, harus terlihat tinggi
```

- Dilarang menambahkan dashboard widgets hanya untuk mengisi ruang kosong.
- Monitoring table harus muncul **setinggi mungkin** di viewport agar lebih banyak row terlihat tanpa scroll berlebihan.

### 7.2 Halaman lain

| Halaman                              | Orientasi                                                                         |
| ------------------------------------ | --------------------------------------------------------------------------------- |
| Penyintas                            | Management-oriented (CRUD, filter)                                                |
| Detail Penyintas (`/penyintas/[id]`) | Telemetry-oriented                                                                |
| Perangkat                            | Device management-oriented                                                        |
| Staff Posko                          | Administrative management                                                         |
| Posko                                | Location management                                                               |
| Login                                | Satu-satunya halaman dengan kebebasan aurora/glass penuh (controlled entry point) |

---

## 8. KPI DASHBOARD — FINAL SPEC

**Tepat 4 KPI cards.** Desktop (≥1280px): 4 kolom dalam satu row. **KPI section harus compact** — jangan terlalu tinggi — agar monitoring table mendapat vertical space maksimal.

### KPI 1 — TOTAL PENYINTAS

Wajib menampilkan breakdown. Dilarang hanya menampilkan satu angka besar.

```
TOTAL PENYINTAS
1,234

● 980 Normal
● 200 Stress
○  54 No Data
```

Font angka: `Cabinet Grotesk Medium`, `text-3xl`–`text-4xl`. Sub-stat: `text-xs`, dot senada status, angka `tabular-nums`.

### KPI 2 — TOTAL PERANGKAT

```
TOTAL PERANGKAT
1,234

● 892 Aktif
○ 342 Tidak Aktif
```

### KPI 3 — TOTAL STAFF POSKO

```
TOTAL STAFF POSKO
45
```

Tidak perlu memaksakan sub-stat jika tidak ada informasi yang meaningful.

### KPI 4 — TOTAL POSKO

```
TOTAL POSKO
12
```

Tidak perlu memaksakan sub-stat jika tidak ada informasi yang meaningful.

### KPI Card Anatomy (semua KPI)

- Container: `#FFFFFF`, `p-5` (compact, bukan `p-6` berlebih), `rounded-xl`, `1px solid #EAECF0`, `shadow-[0_2px_10px_rgba(0,0,0,0.02)]`.
- Label: micro-label style (`text-[11px] uppercase tracking-[0.08em]`, `#7A7A7A`).
- Angka: `Cabinet Grotesk Medium`, `text-3xl`–`text-4xl`, `#1D2939`, `tabular-nums`.
- Sub-stat (jika ada): baris `text-xs`, dot `8px` + label status + angka.
- **Dilarang:** gradient background, glow default, tinggi berlebih, icon dekoratif tanpa fungsi.

---

## 9. DASHBOARD MONITORING TABLE — FINAL STRUCTURE

Table adalah **primary content surface**. Kolom (tepat 6):

```
Nama Penyintas | Posko | Status Perangkat | Status Fisiologis | Terakhir Terhubung | Aksi
```

Dilarang menambahkan kolom berikut ke dashboard table:

- gender, date of birth, emergency contact, MAC address
- HR, EDA, temperature (detail telemetry)
- nama nakes, alamat lengkap

Informasi tersebut hidup di: detail Penyintas, management pages, device management, detail telemetry. Dashboard tetap **overview**.

### 9.1 Kolom "Status Perangkat"

```
● Aktif          ○ Tidak Aktif
```

Boleh menampilkan secondary information secara subtle:

```
● Aktif      atau      ○ Tidak Aktif
 87%                 12m lalu
```

`battery_percentage` boleh menjadi secondary text (bukan kolom tersendiri — jangan memperlebar table).

### 9.2 Kolom "Status Fisiologis"

Variants:

```
● Normal        ● Stress        ○ No Data
```

- Normal → aksen hijau. Stress → aksen merah. No Data → **netral abu-abu, tidak boleh terlihat seperti error**.
- Status **tidak boleh hanya dibedakan berdasarkan warna** — selalu ada label teks + dot (lihat Section 12 Accessibility).

### 9.3 Kolom "Terakhir Terhubung"

Gunakan nama **"Terakhir Terhubung"** (BUKAN "Last Updated"). Alasan: operator perlu tahu kapan perangkat terakhir berkomunikasi/mengirim data.

- Sumber data: `devices.last_sync`.
- Format: waktu + relatif, contoh: `14:32 · 3 menit lalu` / `14:20 · 15 menit lalu`.
- Jika belum pernah terhubung: `Belum tersedia`.

### 9.4 Kolom "Aksi"

- Hanya **View / Eye icon** → membuka `/penyintas/[id]`.
- **Dilarang** menampilkan Edit/Delete di dashboard monitoring. CRUD tetap di management pages.

### 9.5 Secondary Info & Tooltip

Pola secondary text (seperti Section 9.1) dipakai untuk menjaga table compact. Tooltip hanya penjelas tambahan (mis. alasan No Data), bukan wadah informasi penting.

### 9.6 Karakter Table: Premium, Not Decorative

Pertahankan & terapkan:

- Tanpa garis vertikal; pembatas horizontal `border-b border-[#EAECF0]` saja
- Header `<th>`: uppercase, `text-xs`, `font-semibold`, `#7A7A7A`, tracking wider
- Strong primary text + muted secondary text; clear header hierarchy
- Row hover `hover:bg-slate-50`; consistent row height (`h-14`–`h-16`)
- Compact but comfortable density; skeleton loading; subtle live-update highlight (fade hijau `rgba(76,175,49,0.06)` → memudar 1.5s)

Dilarang:

- heavy borders, excessive shadows, colorful rows, large badges, excessive iconography

---

## 10. RESPONSIVE BEHAVIOR

Jangan menerapkan grid secara buta — jika card terlalu sempit, prioritaskan readability.

### 10.1 KPI Grid

| Breakpoint       | Kolom |
| ---------------- | ----- |
| `>= 1280px`      | 4     |
| `768px – 1279px` | 2     |
| `< 768px`        | 1     |

### 10.2 Table

- **Desktop:** full table.
- **Tablet:** horizontal scroll jika masih layak.
- **Mobile (`< 768px`):** JANGAN sekadar mengecilkan font. Gunakan **responsive list/card representation** saat tabel terlalu sempit. Informasi minimum: Nama Penyintas, Posko, Status Perangkat, Status Fisiologis, Aksi. "Terakhir Terhubung" tetap tampil sebagai secondary text.

---

## 11. COMPONENT SYSTEM

Setiap komponen: purpose, anatomy, default, variants, states, responsive, **when NOT to use**.

### 11.1 Sidebar

- **Purpose:** Navigasi utama antar halaman; menampilkan identitas SUAKA.
- **Anatomy:** Logo/brand → nav items (icon + label) → user role indicator di bawah.
- **Default:** `w-64`, background `#FFFFFF` solid (glass dilarang untuk nav permanen), border kanan `1px solid #EAECF0`.
- **Variants:** expanded / collapsed (icon-only `w-16`, label menjadi tooltip).
- **States:** active item — teks `#4CAF4F` + indikator bar kiri `2px` (bukan background penuh); hover `bg-slate-50`.
- **Responsive:** mobile → drawer overlay (`< 768px`), backdrop gelap tipis.
- **When NOT to use:** jangan menaruh aksi destruktif atau informasi telemetri di sidebar.

### 11.2 Topbar

- **Purpose:** Konteks halaman + identitas user + logout.
- **Anatomy:** Page title/breadcrumb (kiri) → search global (opsional) → email user → Logout.
- **Default:** glass dperbolehkan di sini: `rgba(255,255,255,0.75)` + `backdrop-blur(12px)`; sticky; shadow `0 4px 20px rgba(29,41,57,0.06)` hanya saat scroll.
- **States:** scroll → shadow muncul; tidak scroll → flat.
- **When NOT to use:** jangan menumpuk terlalu banyak aksi di topbar; aksi halaman tetap di Page Header/Content.

### 11.3 Page Header

- **Purpose:** Judul halaman + aksi primer halaman.
- **Anatomy:** Title (`text-2xl`, Cabinet Grotesk) + subtitle opsional (`text-sm`, muted) + slot aksi kanan (maks. 1–2 tombol).
- **Default:** padding `py-6`, tidak ada card/kontainer — header adalah teks, bukan box.
- **When NOT to use:** jangan membungkus page header dalam card ber-shadow.

### 11.4 KPI Card

Lihat **Section 8**. Ringkas: compact, solid putih, tanpa glow default, tanpa gradient, sub-stat status-driven.

### 11.5 Status Badge

- **Purpose:** Menampilkan status dengan makna semantik (Aktif/Tidak Aktif/Normal/Stress/No Data/Belum Di-assign).
- **Anatomy:** pill `rounded-full`, `text-xs font-medium`, `px-3 py-1`, dot `8px` di kiri teks (dot wajib — warna bukan satu-satunya pembeda).
- **Variants:** warna sesuai tabel Section 5.2.
- **States:** dot glow + pulse **hanya** untuk live/Stress-attention; badge statis tidak beranimasi.
- **When NOT to use:** jangan memakai badge besar untuk status di dalam table — di table gunakan pola dot + teks inline (Section 9), bukan pill besar.

### 11.6 Search Bar

- **Purpose:** Pencahan cepat data di table/page.
- **Anatomy:** icon Search (kiri) + input `h-10`–`h-12`, `px-4 pl-10`, border `#EAECF0`, `rounded-lg`, placeholder `#7A7A7A`.
- **States:** focus `ring-2 ring-[#4CAF4F]/25`; hasil kosong → tampilkan empty state (Section 11.16).
- **When NOT to use:** jangan menempatkan search jauh dari table yang difilterkannya.

### 11.7 Filter

- **Purpose:** Segmentasi data table (Posko, Status, dll).
- **Anatomy:** Select chips/button group + optional dropdown Select; filter aktif ditandai jumlah (`Filter (2)`).
- **Default:** `h-10`, border `#EAECF0`, `rounded-lg`; opsi terpilih → border/label `#4CAF4F`.
- **Responsive:** mobile → bottom sheet atau dropdown, bukan baris chip panjang.
- **When NOT to use:** jangan menduplikasi filter yang sudah ditangani RLS (Nakes otomatis ter-filter).

### 11.8 Select (Input)

- **Purpose:** Input pilihan tunggal/multi pada form & filter.
- **Default:** `h-12`, `px-4`, border `#EAECF0`, `rounded-lg`, chevron kanan; dropdown list: surface putih, shadow `shadow-lg`, `rounded-lg`, border `#EAECF0`.
- **States:** focus ring hijau; disabled opacity 50%.
- **When NOT to use:** jangan pakai Select untuk >20 opsi — gunakan Search/Combobox.

### 11.9 Button

| Variant     | Style                                                                                                                               |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Primary     | bg `#4CAF4F`, teks putih, `rounded-lg h-12 px-5`; hover: brightness 105% + glow `0 4px 16px rgba(76,175,79,0.25)`; focus ring hijau |
| Secondary   | bg putih, border `#EAECF0`, teks `#1D2939`; hover `bg-slate-50`                                                                     |
| Destructive | bg `#E53835`, teks putih; hover glow merah halus; wajib konfirmasi untuk aksi ireversibel                                           |
| Ghost/Link  | teks `#2194F3`, tanpa background; hover underline                                                                                   |

- **States:** disabled = opacity 50%, tanpa glow; loading = spinner kecil di dalam tombol (bukan mengganti warna).
- **Target:** minimum `44x44px`.
- **When NOT to use:** maksimal 1 Primary button per section; tombol tanpa label ikon-only wajib tooltip + `aria-label`.

### 11.10 Input (Form)

- **Purpose:** Entri data pada form management.
- **Default:** label di atas (top-aligned, `text-sm font-semibold`); field `h-12`, `px-4`, border `#EAECF0`, `rounded-lg`, placeholder `#7A7A7A`.
- **States:** focus `ring-2 ring-[#4CAF4F]/25` + border hijau; error: border `#E53835` + pesan error `text-xs` di bawah field.
- **Variant glass:** HANYA di halaman Login — `rgba(255,255,255,0.6)` + blur di atas aurora.
- **When NOT to use:** jangan memakai input glass di form data (Section 4.3).

### 11.11 Modal

- **Purpose:** Aksi fokus (form tambah/edit, konfirmasi hapus).
- **Default:** overlay `rgba(29,41,57,0.4)` + blur tipis; container glass dperbolehkan: `rgba(255,255,255,0.9)` + `backdrop-blur(12px)`, `rounded-2xl`, `p-6`, max-width `max-w-lg`.
- **States:** ESC/overlay-click untuk tutup (kecuali konfirmasi destruktif — wajib tombol eksplisit); focus trap.
- **When NOT to use:** jangan menampilkan konten baca-only panjang di modal — gunakan halaman detail.

### 11.12 Toast

- **Purpose:** Feedback singkat aksi (sukses/error).
- **Default:** surface putih, border `#EAECF0`, `rounded-lg`, shadow `shadow-md`; icon status (check merah/hijau) + pesan `text-sm`; posisi kanan bawah; auto-dismiss 4s.
- **States:** sukses → aksen hijau; error → aksen merah.
- **When NOT to use:** jangan pakai toast untuk error yang butuh tindakan — gunakan inline error atau modal.

### 11.13 Skeleton

- **Purpose:** Placeholder loading konten.
- **Default:** blok `rounded-lg` warna dasar `#F5F7FA` dengan shimmer: `linear-gradient(90deg, #F5F7FA 25%, #EDF1F5 50%, #F5F7FA 75%)`, `background-size: 200% 100%`, animasi 1.4s.
- **When NOT to use:** jangan pakai spinner besar menggantikan seluruh layout; skeleton harus menyerupai bentuk konten akhir (baris table → baris skeleton).

### 11.14 Loading State

- **Purpose:** Mewakili proses async di setiap surface data.
- **Aturan:** table → skeleton baris; card → skeleton blok; aksi → spinner inline di tombol. Setiap surface data wajib punya loading, empty, error, dan success state.

### 11.15 Empty State

- **Purpose:** Surface tanpa data karena memang kosong (bukan error).
- **Anatomy:** ilustrasi/icon sederhana (opsional, satu saja) + judul `text-base font-semibold` + deskripsi `text-sm text-muted` + CTA tunggal (opsional).
- **When NOT to use:** jangan menampilkan empty state saat loading atau error — itu state berbeda.

### 11.16 No Data State (per-baris & per-surface)

- **Per-baris (Status Fisiologis = No Data):** pola `○ No Data` netral abu-abu (Section 6.6). Bukan error, bukan merah.
- **Per-surface (field telemetry kosong di detail):** tampilkan `—` atau "Belum tersedia" dengan `text-muted`; jangan render angka 0 palsu.

### 11.17 Error State

- **Purpose:** Kegagalan fetch/koneksi/otentikasi.
- **Default:** pesan `text-sm` + aksi perbaikan (Retry / Login ulang); error global → full-screen message sederhana; error lokal → inline di surface terkait.
- **When NOT to use:** jangan menampilkan stack trace/teknis ke user; jangan warnai seluruh layar merah.

### 11.18 Live Indicator

- **Purpose:** Menandakan data streaming aktif (WebSocket).
- **Default:** chip kecil `LIVE` = dot hijau pulse (`animation 2s`) + `text-[10px] uppercase tracking-widest`; ditempatkan di sudut surface telemetri.
- **Aturan:** hanya dot yang beranimasi. Angka telemetri tidak berkedip; perubahan nilai dianimasikan counter tick halus.
- **When NOT to use:** jangan tampilkan LIVE indicator pada data yang di-fetch sekali (REST biasa).

### 11.19 Pagination

- **Purpose:** Navigasi halaman table.
- **Default:** minimalis — icon Arrow Kiri/Kanan + teks "Halaman X dari Y" di tengah (tanpa teks "Sebelum/Selanjutnya"); target `44x44px`.
- **When NOT to use:** jangan menampilkan pagination untuk data < 1 halaman.

---

## 12. MOTION

- **Easing universal:** `cubic-bezier(0.22, 1, 0.36, 1)`; durasi **150–250ms** untuk interaksi, hingga 400ms untuk page transition.
- **Yang boleh:** opacity, subtle `translateY(2–4px)`, subtle `scale(0.98–1)`, hover lift `translateY(-1px)` + shadow tipis.
- **Yang dilarang:** bounce, excessive spring, parallax, 3D effects, large movement, aggressive pulse, constantly changing numbers.
- **Pulse:** hanya dot LIVE (2s) dan transisi status Stress yang baru berubah/Butuh attention. **Badge Stress statis tidak terus-menerus berkedip.**
- **Live row update:** highlight fade-in hijau pudar yang memudar dalam 1.5s — bukan kedipan agresif.
- **Page transition (opsional):** fade + `translateY(4px)`, 200ms.

---

## 13. ACCESSIBILITY

- Visible keyboard focus di SEMUA interactive element (ring hijau default browser diganti `ring-2 ring-[#4CAF4F]/25` yang konsisten).
- Kontras teks minimal **4.5:1**.
- Interactive target minimum **44x44px**.
- Semantic HTML (`<table>`, `<th scope>`, `<button>`, `<nav>`, `<label>` terikat ke input).
- **Status tidak boleh hanya dibedakan berdasarkan warna** — selalu kombinasi: dot + label teks. Jangan `[merah]` saja untuk Stress; gunakan `● Stress`.
- Respect `prefers-reduced-motion`: matikan pulse/shimmer/counter animation.
- Semua efek dekoratif diberi `aria-hidden="true"`.

---

## 14. ANTI-SLOP RULES (DILARANG)

- Do not add visual effects merely for decoration.
- Do not use gradients on every card.
- Do not use glassmorphism on every surface.
- Do not use shadows on every component.
- Do not use `rounded-2xl` everywhere (default: `rounded-lg`; `rounded-2xl` hanya modal/card hero).
- Do not add icons merely for decoration.
- Do not animate static content.
- Do not create cards simply to fill whitespace.
- Do not introduce arbitrary colors.
- Do not add dashboard widgets only to make the page look fuller.
- Do not sacrifice information density for excessive whitespace.
- Do not sacrifice readability for futuristic styling.
- Do not add data fields to tables unless they improve operational decision-making.
- Prefer typography, spacing, alignment, hierarchy, and semantics over decoration.
- Every component must have a clear UX purpose.

---

## 15. IMPLEMENTATION CONSTRAINTS (UNTUK AI CODING AGENT)

- Semua guideline actionable: spacing values, typography hierarchy, color tokens, radius rules, shadow rules, breakpoint rules, interaction rules, component states, responsive behavior.
- Dilarang wording abstrak ("make it beautiful/cool/modern/futuristic") sebagai spesifikasi — jika ada, terjemahkan ke token konkret.
- Semua nilai harus bisa menjadi Tailwind classes / CSS variables / React component states / breakpoints.
- Satu easing token (`cubic-bezier(0.22,1,0.36,1)`) dipakai konsisten di seluruh aplikasi.
- **Tetap:** terminology (Section 1), RBAC (Section 2), Supabase role model, telemetry concepts, database meaning, device states, existing page responsibilities.

---

## 16. CHECKLIST IMPLEMENTASI

1. ☐ Dashboard composition: Header → 4 KPI → Search/Filter → Table (tanpa widget tambahan).
2. ☐ KPI compact; Total Penyintas punya breakdown Normal/Stress/No Data; invariant `Normal + Stress + No Data = Total` terjaga.
3. ☐ Status Perangkat & Status Fisiologis dihitung independen; 30-minute freshness threshold diterapkan; `calibrating` → Aktif + No Data.
4. ☐ No Data netral (abu-abu), bukan merah, bukan error; eksplisit sebagai first-class state.
5. ☐ Table: tepat 6 kolom; aksi hanya View; secondary info subtle; tanpa kolom terlarang (Section 9).
6. ☐ Kolom bernama "Terakhir Terhubung" (sumber `devices.last_sync`).
7. ☐ 90–95% surface solid; glass hanya Topbar/modal/popover; gradient hanya login/aksen; glow hanya live/attention/primary action.
8. ☐ Responsive: KPI 4/2/1 kolom; table mobile → list/card representation.
9. ☐ Motion 150–250ms, satu easing token; pulse hanya LIVE & transisi Stress.
10. ☐ Accessibility: kontras 4.5:1, target 44px, status tidak warna-saja, `prefers-reduced-motion`.
11. ☐ Terminologi "Penyintas" & "autonomous haptic grounding cue" konsisten; Nakes SELECT-only tanpa tombol CRUD.
