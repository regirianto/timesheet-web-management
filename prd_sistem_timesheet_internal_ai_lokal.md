# Product Requirements Document (PRD): Sistem Timesheet Internal Berbasis AI Lokal

| Atribut | Detail |
| :--- | :--- |
| **Nama Produk** | Internal AI Timesheet System |
| **Versi Dokumen** | 1.1 (MVP) |
| **Status** | Draft Siap Implementasi |
| **Tanggal** | 27 November 2026 |
| **Tech Stack Utama** | Next.js (App Router, TypeScript), Bun, PostgreSQL, Drizzle ORM, Tailwind CSS |
| **Engine AI** | Ollama CPU-Only (`gemma3:4b` / `qwen2.5:3b`) untuk Produksi; Mock Streaming (`AI_MODE=mock`) untuk Development Spek Rendah |
| **Target Infrastruktur** | Produksi: Single Server / VM Linux (RAM 16 GB, CPU-Only), Docker Compose, Nginx<br>Development: Perangkat Spek Rendah (tanpa menjalankan LLM lokal) |

## 1. Ringkasan Eksekutif & Latar Belakang

### 1.1 Pernyataan Masalah

Pencatatan timesheet bulanan yang dilakukan secara manual di Microsoft Excel menimbulkan beberapa hambatan operasional harian:

* Risiko kehilangan data, konflik versi berkas, dan lupa mengisi catatan harian.
* Inkonsistensi gaya penulisan antaranggota tim—catatan harian sering ditulis singkat, tidak baku, atau berantakan sehingga butuh waktu ekstra untuk merapikannya di akhir bulan.
* Proses pemformatan tabel dan ekspor ke PDF menjelang tenggat laporan bulanan berulang dan memakan waktu.

### 1.2 Tujuan Produk

Membangun aplikasi web internal yang ringan, terpusat, dan privat untuk mencatat pekerjaan harian tim, merapikan redaksi kalimat secara otomatis menggunakan LLM lokal (tanpa mengirim data perusahaan ke layanan cloud pihak ketiga), serta menghasilkan rekap bulanan siap cetak dalam format PDF. Aplikasi juga dirancang agar mudah dikembangkan dan diuji di komputer *development* berspesifikasi rendah tanpa harus menjalankan model LLM lokal.

### 1.3 Indikator Keberhasilan (Success Metrics)

* **Efisiensi Input:** Waktu rata-rata pencatatan hingga penyimpanan satu entri tugas kurang dari 2 menit.
* **Kualitas Redaksi AI:** Minimal 80% hasil polesan LLM dapat langsung digunakan tanpa revisi besar dan 0% insiden halusinasi pekerjaan fiktif.
* **Stabilitas Server CPU-Only:** Layanan tetap responsif saat digunakan secara bersamaan oleh tim (10–30 pengguna) dengan konsumsi total RAM di bawah 10 GB dari kapasitas 16 GB.
* **Kenyamanan Development:** Seluruh alur aplikasi termasuk *streaming* AI dapat dijalankan dan diuji pada perangkat *development* spek rendah dengan konsumsi RAM di bawah 500 MB (mode mock).
* **Kesiapan Cetak:** Dokumen PDF bulanan tercetak rapi dalam format A4 tanpa tabel terpotong di browser modern (Chrome, Edge, Firefox).

## 2. Target Pengguna & Matriks Hak Akses (RBAC)

Sistem menggunakan dua peran utama tanpa fitur pendaftaran publik (*self-registration*). Seluruh akun dikelola secara terpusat oleh Admin.

| Fitur / Aksi | `USER` (Karyawan) | `ADMIN` (Pengelola) |
| :--- | :---: | :---: |
| Login & Logout | Ya | Ya |
| Ubah Password Pribadi | Ya | Ya |
| Tambah, Edit, Hapus Timesheet Pribadi | Ya | Ya |
| Gunakan Fitur "Rapikan dengan AI" | Ya | Ya |
| Lihat Rekap & Cetak PDF Timesheet Pribadi | Ya | Ya |
| Buat, Edit, Nonaktifkan Akun Pengguna | Tidak | Ya |
| Reset Password Pengguna Lain | Tidak | Ya |
| Lihat Daftar Timesheet Seluruh Pengguna (Read-Only) | Tidak | Ya |
| Pantau Log / Kuota Penggunaan AI | Tidak | Ya |

## 3. Ruang Lingkup Produk

### 3.1 Dalam Ruang Lingkup (In-Scope — MVP)

* Autentikasi berbasis sesi (*HTTP-only cookie*) dengan manajemen role `ADMIN` dan `USER`.
* Pencatatan tugas harian dengan pemilihan tanggal (`input type="date"`) dan area teks (`textarea`).
* Pemolesan kalimat tugas secara *on-demand* dengan streaming respons dari LLM lokal (Ollama) dilengkapi tombol **Undo** dan **Batalkan**.
* Mekanisme pergantian penyedia AI berbasis *environment variable* (`AI_MODE=mock | ollama`) agar pengembangan dan pengujian berjalan ringan di perangkat spek rendah.
* Daftar dan filter timesheet per bulan dan tahun.
* Tampilan pratinjau rekap bulanan yang dioptimalkan untuk cetak/simpan ke PDF via `@media print`.
* Panel Admin untuk CRUD akun pengguna, penetapan role, dan reset password.
* *Rate limiting* sederhana pada endpoint AI untuk menjaga kestabilan CPU.

### 3.2 Di Luar Ruang Lingkup (Out-of-Scope — Fase Berikutnya)

* Sistem persetujuan (*approval workflow*) berjenjang dari manajer/HR.
* Pelacakan jam kerja presisi (*clock-in / clock-out* atau *timer* otomatis).
* Integrasi notifikasi eksternal (Email, Slack, Telegram, WhatsApp).
* Ekspor ke format `.xlsx` atau `.csv`.
* Login SSO (Google OAuth / LDAP / Active Directory).

## 4. Kebutuhan Fungsional (Functional Requirements)

### FR-01: Autentikasi & Manajemen Sesi

* **FR-01.1:** Pengguna masuk menggunakan kombinasi `email` (atau `username`) dan `password`.
* **FR-01.2:** Akun yang berstatus `is_active = false` ditolak saat mencoba login dengan pesan kesalahan yang jelas.
* **FR-01.3:** Tidak tersedia halaman atau endpoint publik untuk registrasi akun baru.
* **FR-01.4:** Pengguna dapat mengganti password pribadinya melalui halaman profil dengan memasukkan password lama dan password baru (minimal 8 karakter).
* **FR-01.5:** Akun `ADMIN` pertama dibuat otomatis melalui skrip *seeding* awal (`bun run db:seed`) menggunakan kredensial dari *environment variable*.

### FR-02: Manajemen Timesheet Harian (CRUD)

* **FR-02.1:** Halaman utama menyediakan formulir input cepat terdiri dari:
  * **Tanggal Pekerjaan (`work_date`):** Input bertipe `date` dengan nilai bawaan tanggal hari ini (zona waktu `Asia/Jakarta`).
  * **Deskripsi Tugas (`task_content`):** `textarea` teks bebas (minimal 3 karakter, maksimal 2.000 karakter).
* **FR-02.2:** Sistem mengizinkan lebih dari satu entri pada tanggal yang sama agar pengguna dapat mencatat tugas secara bertahap (misal pagi dan sore) tanpa menimpa catatan sebelumnya.
* **FR-02.3:** Sistem menyimpan teks akhir (`refined_task`) sekaligus opsional menyimpan catatan mentah sebelum dipoles AI (`raw_task`) untuk jejak audit pribadi.
* **FR-02.4:** Pengguna dapat menyunting (*edit*) atau menghapus (*delete*) entri miliknya sendiri dengan dialog konfirmasi sebelum penghapusan.
* **FR-02.5:** Setiap entri terisolasi per pemilik; endpoint backend wajib memverifikasi `entry.userId === session.user.id` pada seluruh operasi baca, ubah, dan hapus untuk role `USER`.

### FR-03: Pemolesan Teks dengan LLM Lokal & Mode Mock (AI Polisher)

* **FR-03.1:** Tersedia tombol **"Rapikan dengan AI"** di formulir tambah maupun edit tugas.
* **FR-03.2:** Pemanggilan AI bersifat *on-demand* (dipicu klik tombol, bukan otomatis saat menyimpan) agar pengguna memegang kendali penuh atas teks akhir.
* **FR-03.3:** Saat diproses, backend mengirim respons teks secara *streaming* (`text/plain; charset=utf-8`) sehingga hasil mengalir secara *real-time* ke dalam `textarea`.
* **FR-03.4:** Sebelum menimpa isi `textarea`, antarmuka menyimpan salinan teks asli sementara dan menampilkan tombol **"Kembalikan Teks Asli (Undo)"**.
* **FR-03.5:** Selama proses streaming berjalan, tombol submit dan tombol AI berada dalam status nonaktif (*disabled*) disertai indikator status dan tombol **"Batalkan"** (`AbortController`).
* **FR-03.6:** Jika layanan Ollama tidak aktif atau melampaui batas waktu (*timeout* 60 detik), sistem menampilkan pesan kesalahan ramah dan mengembalikan teks asli tanpa menghilangkan input pengguna.
* **FR-03.7:** Batasan kuota penggunaan AI per pengguna ditetapkan maksimal 30 permintaan per hari dalam zona waktu `Asia/Jakarta` (dapat dikonfigurasi melalui *environment variable*).
* **FR-03.8:** Endpoint AI wajib mendukung `AI_MODE=mock` untuk *development* spek rendah (mensimulasikan *streaming* per kata secara nyata tanpa memanggil Ollama, namun tetap menjalankan autentikasi, validasi Zod, pembatasan kuota harian, pembatalan via `AbortSignal`, dan pencatatan log ke `ai_refine_logs`).

### FR-04: Rekap Bulanan & Cetak PDF

* **FR-04.1:** Pengguna dapat memfilter daftar timesheet berdasarkan kombinasi **Bulan** dan **Tahun** (default: bulan berjalan).
* **FR-04.2:** Data ditampilkan dalam urutan kronologis naik (tanggal 1 hingga akhir bulan).
* **FR-04.3:** Tersedia tombol **"Print / Export PDF"** yang membuka tampilan siap cetak (atau langsung memicu `window.print()` dengan aturan `@media print`).
* **FR-04.4:** Dokumen cetak memuat informasi standar laporan bulanan:
  * Judul dokumen ("LAPORAN TIMESHEET BULANAN") dan periode (Bulan & Tahun).
  * Identitas pengguna: Nama Lengkap, Jabatan/Divisi (opsional), Email.
  * Tabel rekap: Nomor, Hari & Tanggal, Uraian Pekerjaan.
  * Ringkasan jumlah hari aktif tercatat pada bulan tersebut.
  * Area tanda tangan di bagian bawah (Karyawan & Atasan/Mengetahui).

### FR-05: Panel Admin & Manajemen Pengguna

* **FR-05.1:** Halaman `/admin/users` hanya dapat diakses oleh akun dengan role `ADMIN`; akses oleh `USER` diarahkan kembali ke dashboard atau mengembalikan HTTP `403 Forbidden`.
* **FR-05.2:** Admin dapat menambahkan akun baru dengan data: Nama Lengkap, Email, Jabatan/Divisi, Role (`USER` / `ADMIN`), dan Password awal.
* **FR-05.3:** Admin dapat mengubah data profil, mengganti role, melakukan *reset password* pengguna, serta mengaktifkan/menonaktifkan akun (`is_active`).
* **FR-05.4:** Admin tidak diperbolehkan menonaktifkan atau menurunkan role akunnya sendiri guna mencegah *lockout* sistem.
* **FR-05.5:** Admin dapat melihat pratinjau rekap bulanan milik pengguna tertentu (mode baca-saja dan cetak PDF) untuk kebutuhan kompilasi laporan tim.

## 5. Alur Pengguna Utama (User Flows)

### 5.1 Input Tugas Harian + AI Polisher

1. Pengguna login di `/login` dan diarahkan ke `/dashboard`.
2. Tanggal otomatis terisi hari ini; pengguna mengubahnya bila mencatat tugas hari sebelumnya.
3. Pengguna mengetik poin kasar di `textarea` (contoh: *"benerin bug login token expired, lanjut deploy ke staging sm sync db"*).
4. Pengguna menekan **"Rapikan dengan AI"**.
5. Teks mengalir masuk secara *real-time* (contoh: *"Memperbaiki kendala autentikasi saat token kedaluwarsa, melakukan deployment ke lingkungan staging, serta menyinkronkan basis data."*).
6. Pengguna meninjau hasil—bisa menyunting manual, menekan **Undo**, atau langsung menekan **Simpan**.
7. Entri langsung muncul di tabel rekap bulan berjalan tanpa muat ulang halaman penuh.

### 5.2 Cetak Timesheet Bulanan

1. Pengguna memilih periode bulan dan tahun (misal: November 2026).
2. Pengguna menekan tombol **"Pratinjau & Cetak PDF"** yang membuka `/print?month=11&year=2026`.
3. Halaman menampilkan tata letak bersih ukuran A4 (tanpa sidebar, navbar, maupun tombol aksi).
4. Pengguna menekan **"Cetak / Simpan PDF"** (`window.print()`) dan memilih tujuan *Save as PDF*.

### 5.3 Penambahan Pengguna Baru oleh Admin

1. Admin membuka `/admin/users` dan menekan **"Tambah Pengguna"**.
2. Admin mengisi Nama, Email, Divisi, Role, dan Password sementara lalu menyimpan.
3. Admin membagikan kredensial ke rekan tim; rekan tim login dan mengganti password melalui `/settings`.

## 6. Arsitektur Teknis & Tech Stack

### 6.1 Rincian Stack Teknologi

| Lapisan | Teknologi | Alasan Pemilihan |
| :--- | :--- | :--- |
| **Runtime & Package Manager** | Bun (`oven/bun:1-slim`) | Startup cepat, eksekusi TypeScript native, hemat memori, mendukung `Bun.password` (Argon2id). |
| **Full-Stack Framework** | Next.js 15+ (App Router, TypeScript) | Satu codebase terpadu (UI, Server Actions, Route Handlers), mode `output: "standalone"` untuk image Docker minimal. |
| **Styling & Komponen UI** | Tailwind CSS + shadcn/ui (opsional) | Cepat dikembangkan, konsisten, mendukung utilitas `print:` bawaan untuk tata letak PDF. |
| **Database** | PostgreSQL 16 (`postgres:16-alpine`) | Andal untuk data relasional, ringan, mudah di-backup via `pg_dump`. |
| **ORM & Migrasi** | Drizzle ORM + `drizzle-kit` | Ringan, *zero-binary overhead* di Bun, *type-safety* penuh hingga ke query SQL. |
| **Autentikasi** | Better Auth (dengan plugin Admin) | Native TypeScript, dukungan Drizzle adapter resmi, sesi *HTTP-only cookie*, dan dukungan RBAC bawaan. |
| **Validasi Input** | Zod | Validasi skema seragam di frontend dan backend. |
| **LLM Runtime** | Ollama (`ollama/ollama:latest`) + Mock Provider | REST API siap pakai untuk CPU produksi, dengan *mock streaming* ringan untuk pengembangan di perangkat spek rendah. |
| **Reverse Proxy** | Nginx | Terminasi HTTPS/SSL dan pengelolaan *streaming* SSE tanpa buffering. |

### 6.2 Topologi Jaringan, Isolasi Container & Profil Eksekusi

Seluruh layanan berjalan di dalam satu jaringan internal Docker (`timesheet_net`):

* **Nginx (Host / Edge):** Menerima trafik publik HTTPS (port 443), meneruskan ke container `web` (port 3000).
* **Container `web` (Next.js + Bun):** Terhubung ke `db:5432` dan (saat `AI_MODE=ollama`) ke `ollama:11434`. **Tidak mencantumkan `ollama` di dalam `depends_on`** agar aplikasi tetap menyala normal meski container Ollama dimatikan atau sedang di-*restart*.
* **Container `db` (PostgreSQL):** Tidak mengekspos port ke publik pada mode produksi; data persisten di volume `pg_data`.
* **Container `ollama`:** Dipasangi **`profiles: ["llm"]`** sehingga tidak ikut berjalan saat perintah `docker compose up` standar dieksekusi di lingkungan *development*. Data model tersimpan di volume `ollama_data` dan tidak mengekspos port ke publik.

| Lingkungan | Konfigurasi `AI_MODE` | Perintah Menjalankan |
| :--- | :--- | :--- |
| **Development (Spek Rendah)** | `AI_MODE=mock` | Jalankan DB saja (`docker compose up -d db`) lalu jalankan aplikasi dengan `bun run dev`. |
| **Produksi (Server RAM 16 GB)** | `AI_MODE=ollama` | Jalankan seluruh stack dengan `docker compose --profile llm up -d --build`, lalu unduh model via `docker exec -it timesheet-ollama ollama pull gemma3:4b`. |

### 6.3 Daftar Environment Variables (`.env.example`)

```env
DATABASE_URL=postgres://timesheet:secretpassword@localhost:5432/timesheet_db
AUTH_SECRET=ganti-dengan-random-string-minimal-32-karakter
APP_URL=http://localhost:3000
TZ=Asia/Jakarta

# Mode AI: "mock" untuk development spek rendah, "ollama" untuk produksi
AI_MODE=mock
OLLAMA_URL=http://ollama:11434
OLLAMA_MODEL=gemma3:4b
AI_DAILY_LIMIT_PER_USER=30

# Seeding Admin Pertama
SEED_ADMIN_NAME="Administrator"
SEED_ADMIN_EMAIL="admin@internal.local"
SEED_ADMIN_PASSWORD="GantiPasswordAman123!"
```

> **Catatan:** Di dalam `docker-compose.yml` untuk layanan `web`, `DATABASE_URL` diarahkan ke host `db:5432` dan `AI_MODE` disetel ke `ollama` (atau dikendalikan lewat file `.env` produksi).

## 7. Desain Basis Data (PostgreSQL / Drizzle)

### 7.1 Entitas, Relasi & Penyelarasan Better Auth

Skema Drizzle memperluas tabel inti Better Auth (`user`, `session`, `account`, `verification`) secara langsung dengan kolom tambahan (`department`, `role`, `isActive`) agar tidak terjadi duplikasi tabel autentikasi. Tabel aplikasi terhubung melalui *foreign key* dengan aturan `ON DELETE CASCADE`:

* `user` (1) — (N) `session`
* `user` (1) — (N) `timesheet_entries`
* `user` (1) — (N) `ai_refine_logs`

### 7.2 Skema Tabel Utama

#### Tabel `user` (Better Auth Core + Ekstensi)

| Kolom | Tipe | Aturan / Keterangan |
| :--- | :--- | :--- |
| `id` | `text` | Primary Key |
| `name` | `varchar(120)` | Not Null — Nama lengkap (tampil di PDF) |
| `email` | `varchar(255)` | Unique, Not Null |
| `email_verified` | `boolean` | Not Null, Default `true` |
| `department` | `varchar(100)` | Nullable — Jabatan atau divisi (tampil di header PDF) |
| `role` | `enum('ADMIN', 'USER')` | Not Null, Default `'USER'` |
| `is_active` | `boolean` | Not Null, Default `true` |
| `created_at` | `timestamp with tz` | Default `now()` |
| `updated_at` | `timestamp with tz` | Default `now()` |

> **Catatan:** Kredensial password disimpan di tabel `account` bawaan Better Auth menggunakan hashing kuat (Argon2id/scrypt). Tabel `session` dan `verification` mengikuti struktur standar adapter Drizzle Better Auth.

#### Tabel `timesheet_entries`

| Kolom | Tipe | Aturan / Keterangan |
| :--- | :--- | :--- |
| `id` | `uuid` | Primary Key (`defaultRandom()`) |
| `user_id` | `text` | Foreign Key ke `user.id` (`ON DELETE CASCADE`) |
| `work_date` | `date` | Not Null — Tanggal pengerjaan (`YYYY-MM-DD`) |
| `raw_task` | `text` | Nullable — Catatan asli sebelum dipoles AI |
| `refined_task` | `text` | Not Null — Teks final yang ditampilkan & dicetak |
| `was_ai_refined` | `boolean` | Not Null, Default `false` |
| `created_at` | `timestamp with tz` | Default `now()` |
| `updated_at` | `timestamp with tz` | Default `now()` |

> **Index wajib:** Composite index `idx_timesheet_user_date` pada `(user_id, work_date)` untuk mempercepat query rekap bulanan.

#### Tabel `ai_refine_logs`

| Kolom | Tipe | Aturan / Keterangan |
| :--- | :--- | :--- |
| `id` | `uuid` | Primary Key (`defaultRandom()`) |
| `user_id` | `text` | Foreign Key ke `user.id` (`ON DELETE CASCADE`) |
| `model_name` | `varchar(64)` | Not Null (misal `gemma3:4b` atau `mock-local` saat mode mock) |
| `input_chars` | `integer` | Not Null |
| `output_chars` | `integer` | Nullable |
| `duration_ms` | `integer` | Nullable — Durasi proses inferensi / streaming |
| `status` | `enum('SUCCESS', 'ERROR', 'ABORTED')` | Not Null |
| `created_at` | `timestamp with tz` | Default `now()` |

> **Index wajib:** Composite index `idx_ai_logs_user_created` pada `(user_id, created_at)` untuk pengecekan kuota harian (*rate limiting*).

## 8. Spesifikasi API & Kontrak Endpoint

Seluruh endpoint selain `/api/auth/*` (login) dan `/api/health` wajib memvalidasi sesi aktif (dan status `isActive = true`) serta mengembalikan `401 Unauthorized` jika sesi tidak valid.

| Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Publik | Cek status aplikasi, koneksi PostgreSQL, dan status AI (`ollama: "ok" \| "unreachable" \| "mocked"`). Pada `AI_MODE=mock`, wajib mengembalikan HTTP `200` selama DB sehat. |
| `POST` | `/api/auth/sign-in/email` | Publik | Autentikasi email & password (Better Auth), menetapkan *HTTP-only cookie*. |
| `POST` | `/api/auth/sign-out` | Auth | Menghapus sesi dari database dan membersihkan cookie. |
| `GET` | `/api/me` | Auth | Mengambil profil pengguna aktif, mode AI aktif, dan sisa kuota AI hari ini. |
| `PATCH` | `/api/me/password` | Auth | Mengubah password pengguna yang sedang login. |
| `GET` | `/api/timesheets?month=11&year=2026` | Auth | Mengambil daftar timesheet milik user sesuai bulan & tahun. |
| `POST` | `/api/timesheets` | Auth | Membuat entri timesheet baru. |
| `PATCH` | `/api/timesheets/[id]` | Auth | Memperbarui tanggal atau deskripsi entri milik user. |
| `DELETE` | `/api/timesheets/[id]` | Auth | Menghapus entri milik user. |
| `POST` | `/api/ai/refine` | Auth | Memproses `rawTask` via Ollama (`AI_MODE=ollama`) atau Mock Streamer (`AI_MODE=mock`) dan mengembalikan hasil secara *streaming* (`text/plain; charset=utf-8`). |
| `GET` | `/api/admin/users` | `ADMIN` | Menampilkan seluruh akun pengguna beserta status aktifnya. |
| `POST` | `/api/admin/users` | `ADMIN` | Membuat akun pengguna baru. |
| `PATCH` | `/api/admin/users/[id]` | `ADMIN` | Mengubah profil, role, status aktif, atau reset password user. |
| `GET` | `/api/admin/timesheets?userId=...&month=...&year=...` | `ADMIN` | Membaca rekap bulanan milik pengguna tertentu. |

### Contoh Kontrak Payload Utama

#### `POST /api/timesheets`

```json
// Request
{
  "workDate": "2026-11-27",
  "rawTask": "fix bug auth token expired, deploy staging",
  "refinedTask": "Memperbaiki bug autentikasi saat token kedaluwarsa dan melakukan deployment ke lingkungan staging.",
  "wasAiRefined": true
}

// Response (201 Created)
{
  "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "workDate": "2026-11-27",
  "refinedTask": "Memperbaiki bug autentikasi saat token kedaluwarsa dan melakukan deployment ke lingkungan staging.",
  "wasAiRefined": true,
  "createdAt": "2026-11-27T07:05:12.000Z"
}
```

#### `POST /api/ai/refine`

```json
// Request
{
  "rawTask": "benerin query lemot di modul laporan + meeting sm QA bahas tiket bug"
}

// Response (200 OK — Content-Type: text/plain; charset=utf-8, Transfer-Encoding: chunked)
"Mengoptimalkan performa query pada modul laporan serta berdiskusi bersama tim QA terkait penyelesaian tiket bug."
```

**Kode Status Error Khusus AI:**

* `400 Bad Request`: Input kosong, kurang dari 3 karakter, atau melebihi 2.000 karakter.
* `429 Too Many Requests`: Kuota harian pengguna (30 permintaan/hari, WIB) telah habis.
* `502 Bad Gateway` / `504 Gateway Timeout`: Container Ollama tidak dapat dijangkau atau melewati batas waktu inferensi (khusus `AI_MODE=ollama`).

## 9. Spesifikasi LLM Lokal, Mode Mock & Strategi Prompting

### 9.1 Pilihan Model & Parameter Inferensi (`AI_MODE=ollama`)

* **Model Utama:** `gemma3:4b` (estimasi RAM ~3,3 GB) — direkomendasikan karena keluwesan tata bahasa Indonesia formal.
* **Model Alternatif (Lebih Cepat):** `qwen2.5:3b` (estimasi RAM ~2,0 GB) — dipilih jika latensi CPU dirasa perlu dipangkas lebih jauh.
* **Parameter Wajib di Request Ollama:**
  * `stream: true`
  * `temperature: 0.2` (menjaga konsistensi dan mencegah karangan bebas)
  * `num_ctx: 1024` (membatasi alokasi RAM konteks)
  * `num_predict: 250` (mencegah generasi teks terlalu panjang)
* **Environment Variable Container Ollama:**
  * `OLLAMA_NUM_PARALLEL=1` (antrean sekuensial agar CPU tidak *thrashing*)
  * `OLLAMA_MAX_LOADED_MODELS=1`
  * `OLLAMA_KEEP_ALIVE=1h` (menghindari *cold start* selama jam kerja)

### 9.2 System Prompt Standar

```text
Kamu adalah asisten perapian timesheet kerja berbahasa Indonesia.
Tugasmu hanya memperbaiki tata bahasa, ejaan, dan struktur catatan pekerjaan menjadi kalimat profesional, ringkas, dan jelas.
Aturan ketat:
1. Dilarang menambah pekerjaan, detail teknis, metrik, atau hasil yang tidak ditulis pengguna.
2. Pertahankan istilah teknis umum (seperti API, bug, deploy, PR, database, staging, QA).
3. Jika input berisi beberapa poin pekerjaan, rapikan menjadi kalimat terstruktur atau daftar singkat yang rapi.
4. Langsung tulis hasil akhirnya saja tanpa salam, pengantar, penjelasan, atau tanda kutip.
```

### 9.3 Mode Development Spek Rendah (`AI_MODE=mock`)

Agar seluruh fitur AI dapat dikembangkan dan diuji tanpa menjalankan Ollama maupun GPU/RAM besar:

* Backend **tidak** melakukan HTTP request ke Ollama.
* Backend mengembalikan `ReadableStream` nyata (`Content-Type: text/plain; charset=utf-8`) yang memformat teks masukan secara ringan ke gaya kalimat rapi berbahasa Indonesia (perbaikan kapitalisasi, tanda baca, dan awalan formal) lalu mengalirkannya kata demi kata dengan jeda sekitar `40 ms` per *chunk*.
* Seluruh *pipeline* non-LLM **wajib tetap berjalan identik** dengan mode produksi: pengecekan sesi & status aktif, validasi Zod, pengecekan kuota harian 30 permintaan/hari, penanganan pembatalan via `req.signal` (agar tombol **Batalkan** di UI teruji), serta pencatatan ke tabel `ai_refine_logs` dengan `model_name = "mock-local"`.

## 10. Spesifikasi UI/UX & Tata Letak Cetak PDF

### 10.1 Peta Halaman (Routes)

* `/login`: Halaman masuk minimalis dengan validasi form.
* `/dashboard`: Halaman kerja utama — kartu input tugas (tanggal, `textarea`, tombol AI, Batalkan, Undo, Simpan) di bagian atas, diikuti filter bulan/tahun, tombol Cetak PDF, dan tabel daftar entri di bagian bawah.
* `/print`: Halaman khusus pratinjau dokumen bulanan (menerima query `?month=&year=&userId=`) dengan tombol aksi cetak yang otomatis disembunyikan saat pencetakan (`print:hidden`).
* `/settings`: Pengaturan akun pribadi (informasi profil dan ubah password).
* `/admin/users`: Tabel daftar pengguna, modal tambah/edit pengguna, toggle aktif/nonaktif, dan aksi reset password.
* `/admin/timesheets`: Pemilih nama karyawan + bulan/tahun untuk melihat dan mencetak laporan tim.

### 10.2 Standar CSS Cetak PDF (`@media print`)

* Ukuran kertas: `@page { size: A4 portrait; margin: 15mm; }`.
* Elemen non-dokumen (navbar, tombol filter, kolom aksi edit/hapus) wajib diberi kelas `print:hidden`.
* Baris tabel menggunakan `break-inside: avoid` agar satu entri tugas tidak terpotong di antara dua halaman.
* Header tabel (`<thead>`) menggunakan `display: table-header-group` agar judul kolom otomatis berulang di halaman berikutnya jika laporan melebihi satu halaman.
* Blok tanda tangan menggunakan `break-inside: avoid` agar tidak terpisah dari tabel atau terpotong antarhalaman.
* Warna teks dipaksa kontras tinggi (hitam di atas putih) dengan garis tabel tipis berwarna abu-abu gelap (`#333333`) agar hemat tinta dan tajam saat disimpan sebagai PDF.

## 11. Kebutuhan Non-Fungsional (Non-Functional Requirements)

### 11.1 Alokasi Sumber Daya

**Lingkungan Produksi (Server 16 GB RAM, CPU-Only, `AI_MODE=ollama`):**

| Layanan | Estimasi RAM Aktif | Batas Rekomendasi Docker (`mem_limit`) |
| :--- | :--- | :--- |
| Ollama (`gemma3:4b`, `num_ctx=1024`) | 3,5 – 4,5 GB | `8g` |
| Next.js + Bun (`standalone`) | 150 – 400 MB | `1g` |
| PostgreSQL 16 | 150 – 500 MB | `2g` |
| OS Linux + Nginx + Buffer | 1,0 – 2,0 GB | — |
| **Total Terpakai** | **~5 – 7,5 GB** | Sisa headroom minimal 8 GB |

**Lingkungan Development (Perangkat Spek Rendah, `AI_MODE=mock`):**

* Next.js (`bun run dev`) + PostgreSQL (`docker compose up -d db`): estimasi total pemakaian RAM hanya **~300–500 MB** tanpa membebani CPU.

### 11.2 Performa

* Waktu respons halaman CRUD standar: di bawah 300 ms (P95).
* *Time to First Token* (TTFT) fitur AI Polisher di produksi (model hangat di RAM): 1 – 3 detik.
* Total waktu generasi satu entri timesheet di produksi (50–100 token): 4 – 12 detik pada CPU modern (4+ vCPU dengan dukungan AVX2).

### 11.3 Keamanan & Privasi

* Seluruh data tugas diproses 100% di infrastruktur internal; tidak ada trafik keluar ke API pihak ketiga.
* Password disimpan menggunakan algoritma hashing kuat (`Argon2id` / `scrypt`).
* Cookie sesi menggunakan atribut `HttpOnly`, `SameSite=Lax`, dan `Secure` (di produksi HTTPS).
* Proteksi CSRF bawaan melalui pemeriksaan origin pada Server Actions / Better Auth.
* Konfigurasi Nginx khusus untuk rute `/api/ai/` wajib menonaktifkan `proxy_buffering` dan menyetel `proxy_read_timeout 120s`.

### 11.4 Keandalan & Pemeliharaan

* Seluruh container memakai kebijakan `restart: unless-stopped`.
* Backup otomatis database PostgreSQL dijadwalkan harian via `cron` (`pg_dump` terkompresi dengan retensi 14–30 hari).

## 12. Rencana Implementasi Bertahap & Kriteria Penerimaan

### Fase 1: Fondasi, Database & Autentikasi

* [ ] Inisialisasi proyek Next.js + TypeScript dengan Bun (`output: "standalone"`).
* [ ] Setup Docker Compose (`web`, `db`, serta `ollama` dengan `profiles: ["llm"]` tanpa dimasukkan ke `web.depends_on`), skema Drizzle ORM terintegrasi Better Auth, migrasi awal, dan skrip *seeding* akun `ADMIN`.
* [ ] Implementasi login, logout, proteksi middleware rute, `/api/health`, dan ubah password.
* **Kriteria Penerimaan:** Pengguna tidak bisa mengakses `/dashboard` sebelum login; akun nonaktif ditolak; tidak ada rute registrasi publik; `docker compose up -d db` dan `bun run dev` berjalan lancar tanpa Ollama.

### Fase 2: CRUD Timesheet & Rekap Bulanan

* [ ] Implementasi API & UI tambah, lihat (filter bulan/tahun), edit, dan hapus entri timesheet.
* [ ] Validasi kepemilikan data di sisi server.
* **Kriteria Penerimaan:** Pengguna A tidak dapat membaca, mengubah, atau menghapus entri milik Pengguna B meski menembak API secara langsung.

### Fase 3: Integrasi AI Polisher (`mock` & `ollama`, Streaming, Rate Limit)

* [ ] Pembuatan endpoint `POST /api/ai/refine` dengan sakelar `AI_MODE=mock | ollama`, *streaming* NDJSON-to-text (untuk Ollama) dan *word-by-word stream* (untuk Mock), pencatatan ke `ai_refine_logs`, serta batas kuota harian (WIB).
* [ ] Integrasi tombol "Rapikan dengan AI", "Batalkan" (`AbortController`), dan "Kembalikan Teks Asli (Undo)" di UI.
* **Kriteria Penerimaan:** Pada `AI_MODE=mock`, teks mengalir secara *real-time* di `textarea`, tombol Batalkan menghentikan stream dan mencatat status `ABORTED`, tombol Undo mengembalikan teks persis seperti semula, dan permintaan ke-31 di hari yang sama mengembalikan HTTP `429`.

### Fase 4: Panel Admin & Cetak PDF

* [ ] Implementasi halaman `/admin/users` (CRUD user, reset password, toggle status) dan `/admin/timesheets`.
* [ ] Pembuatan halaman `/print` dengan aturan CSS `@media print` ukuran A4.
* **Kriteria Penerimaan:** Hasil *Save as PDF* dari browser menampilkan header identitas, tabel rapi tanpa baris terpotong, serta area tanda tangan yang utuh; Admin tidak bisa menonaktifkan atau menurunkan role akunnya sendiri.

### Fase 5: Pengujian & Deployment Produksi

* [ ] Verifikasi *type-check* (`bunx tsc --noEmit`), *lint*, *standalone build* (`bun --bun next build`), dan sintaks `docker compose config -q` di lingkungan development.
* [ ] Deployment ke server produksi 16 GB dengan `AI_MODE=ollama`, `docker compose --profile llm up -d --build`, serta `ollama pull gemma3:4b`.
* [ ] Uji beban ringan (3–5 klik AI bersamaan untuk memverifikasi antrean `OLLAMA_NUM_PARALLEL=1`), konfigurasi Nginx reverse proxy + SSL, dan jadwal backup PostgreSQL harian.
* **Kriteria Penerimaan:** Streaming AI berjalan mulus lewat HTTPS tanpa `504 Gateway Timeout`, dan container otomatis pulih setelah server di-reboot.