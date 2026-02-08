# Implementation Plan - Code Review Findings

Dokumen ini merangkum langkah implementasi berdasarkan hasil review terbaru agar bisa dieksekusi bertahap besok.

## Scope

Fokus utama:

1. Hardening autentikasi backend
2. Konsistensi error handling
3. Sinkronisasi validasi URL dan test
4. Perbaikan maintainability modul error reporter

## Prioritas

### P0 - Wajib dikerjakan dulu

#### 1) Proteksi backend untuk semua endpoint mutasi

Tambahkan proteksi server-side pada endpoint `POST`, `PUT`, `DELETE` di:

- `worker/routes/articles.ts`
- `worker/routes/gallery.ts`
- `worker/routes/categories.ts`
- `worker/routes/upload.ts`

Catatan:

- Proteksi frontend (`ProtectedRoute`) tidak cukup.
- Semua endpoint mutasi wajib verifikasi auth di backend.

#### 2) Ganti mekanisme auth cookie yang rentan

Masalah saat ini:

- Pengecekan auth menggunakan substring `includes('auth=true')`.

Target implementasi:

- Gunakan signed session token atau server-side session id.
- Validasi harus mencakup:
  - key cookie yang tepat,
  - signature valid,
  - expiry valid.
- Logout harus revoke/invalidate session dan clear cookie.

### P1 - Sangat disarankan setelah P0

#### 3) Standarisasi error handling (4xx vs 5xx)

Masalah saat ini:

- Beberapa error server masih dikembalikan sebagai 400.
- Global handler mengirim pesan internal mentah ke client.

Target implementasi:

- Tambahkan helper `internalError(...)` untuk response 500.
- `bad(...)` hanya untuk error validasi/input user.
- Global error handler mengirim pesan generik untuk 500.
- Detail error tetap dicatat di log server.

#### 4) Selaraskan trusted URL validation dengan test

Masalah saat ini:

- Test URL trusted gagal karena domain pada test dan whitelist tidak sinkron.

Target implementasi:

- Tentukan policy final trusted domains.
- Samakan implementasi validasi dan test agar konsisten.

### P2 - Perbaikan kualitas kode

#### 5) Perbaiki validasi ekstensi image

Masalah saat ini:

- Cek extension berbasis `includes(...)` berpotensi false positive.

Target implementasi:

- Parse URL.
- Ambil `pathname`.
- Validasi dengan `endsWith(...)` terhadap extension yang diizinkan.

#### 6) Pecah modul `errorReporter` yang terlalu besar

Masalah saat ini:

- `src/lib/errorReporter.ts` terlalu besar dan sulit dirawat.

Target implementasi:

- Pecah menjadi modul kecil, misalnya:
  - categorizer,
  - deduplication,
  - transport,
  - console interceptors,
  - global handlers.
- Jaga behavior tetap sama (no regression).

## Urutan Eksekusi yang Disarankan

1. Implement middleware auth backend + apply ke semua route mutasi.
2. Migrasi cookie auth ke signed session/token.
3. Rapikan error handling dan global handler.
4. Sinkronkan URL whitelist dengan test.
5. Refactor validasi image extension.
6. Refactor `errorReporter` menjadi modul.

## Checklist Verifikasi

Setelah implementasi selesai, jalankan:

```bash
bun lint
bun test
bun run build
```

Kriteria selesai:

- Semua endpoint mutasi backend terlindungi auth server-side.
- Tidak ada pesan internal sensitif bocor ke response 500.
- Seluruh test lulus.
- Build sukses.

## Catatan Implementasi

- Hindari perubahan besar sekaligus; kerjakan dalam commit kecil per topik.
- Mulai dari perubahan security (P0), baru lanjut quality improvements.
