# Temuan Audit: Buku Offline — Ngesti Dharma Cloudflare

> **Tanggal audit**: 2026-06-21  
> **Metode**: Code review (7 layer) + 9 functional tests via Playwright MCP  
> **Laporan lengkap**: `docs/superpowers/specs/offline-books-audit-report.md` (749 baris)  
> **Verdict**: ✅ Implementasi benar dan confirmed working. 9/9 test PASS.

---

## Status: ✅ FIXED

### C-1 (Critical): TDZ Violation di `CleanFlipbookReader.tsx`

| Item | Detail |
|------|--------|
| **File** | `src/components/books/CleanFlipbookReader.tsx` |
| **Penyebab** | `isMobileViewport` dideklarasikan `const` di line 760, tapi direferensikan di `useEffect` dependency array line 643 — sebelum deklarasi. JavaScript TDZ throw `ReferenceError`. |
| **Dampak** | **Memblokir SEMUA pembacaan buku** (online & offline). Halaman menampilkan "Gagal memuat buku". |
| **Root cause** | Commit `9d4f724b` ("perf(mobile): apply all 14 mobile performance optimizations") |
| **Fix** | Pindahkan deklarasi `isMobileViewport` dari line 760 ke line 593 (sebelum `useEffect` yang menggunakannya) |
| **Status** | ✅ **Sudah diperbaiki & terverifikasi** — TypeScript 0 error, Playwright test PASS |

---

## Status: ⚠️ Butuh Perbaikan (High)

### R1 (High): `QuotaExceededError` tidak ditangani spesifik

| Item | Detail |
|------|--------|
| **File** | `src/hooks/use-offline-book.ts`, lines 194-199 |
| **Masalah** | Catch block hanya membedakan `AbortError` (cancel) vs lainnya. Jika storage penuh (`QuotaExceededError`), user melihat pesan error generik `"Gagal menyimpan buku"` alih-alih pesan yang menjelaskan memori penuh. |
| **Dampak** | User bingung kenapa penyimpanan gagal — tidak tahu harus hapus buku lain dulu. |
| **Saran fix** | Tambahkan pengecekan spesifik di catch block: |

```typescript
} catch (err) {
  if ((err as Error).name === "AbortError") {
    // User cancelled — silent
  } else if ((err as Error).name === "QuotaExceededError" || 
             (err as Error).message?.includes("quota")) {
    setError("Memori HP tidak cukup. Hapus beberapa buku offline dulu.");
  } else {
    setError((err as Error).message || "Gagal menyimpan buku");
  }
}
```

---

### R2 (High): `useOfflineBook` di-instantiate 2x di `BookReaderPage`

| Item | Detail |
|------|--------|
| **File** | `src/pages/BookReaderPage.tsx`, line 212 + `src/components/books/SaveOfflineButton.tsx`, line 43 |
| **Masalah** | `SaveOfflineButton` memanggil `useOfflineBook(book)` secara internal. `BookReaderPage` juga memanggil `useOfflineBook(activeBook)` di line 212 untuk `refreshOfflineCopy`. Ini membuat 2 instance hook terpisah → 2 koneksi BroadcastChannel + 2x IndexedDB reads untuk operasi yang sama. |
| **Dampak** | Resource waste. Bisa menyebabkan race condition edge case jika kedua instance berkompetisi memperbarui state. |
| **Saran fix** | Opsi A: Buat `SaveOfflineButton` menerima `useOfflineBook` return value sebagai props (lift state up). Opsi B: Gunakan context/shareable store (Zustand) untuk state offline book per slug. |

---

### R3 (High): HEAD probe di `SaveOfflineButton` tanpa `cache: 'no-store'`

| Item | Detail |
|------|--------|
| **File** | `src/components/books/SaveOfflineButton.tsx`, line 56 |
| **Masalah** | `fetch(book.pdfUrl, { method: "HEAD", credentials: "include" })` — tidak ada `cache: 'no-store'`. Service Worker bisa mengembalikan `Content-Length` yang stale dari cache metadata, sehingga estimasi ukuran yang ditampilkan di dialog konfirmasi bisa salah. |
| **Dampak** | User mungkin melihat estimasi ukuran yang salah di dialog "Simpan ke HP?". Tidak memblokir fungsi, tapi misleading. |
| **Saran fix** | Tambahkan `cache: 'no-store'`: |

```typescript
fetch(book.pdfUrl, { 
  method: "HEAD", 
  credentials: "include",
  cache: "no-store"  // ← tambahkan ini
}).catch(() => null)
```

---

## Status: 💡 Rekomendasi (Medium)

### S-1 (Medium): `touchLastRead` tidak broadcast ke tab lain

| Item | Detail |
|------|--------|
| **File** | `src/lib/offline-books.ts`, lines 174-184 |
| **Masalah** | `touchLastRead()` mengupdate `lastReadAt` di IndexedDB tapi tidak mengirim event BroadcastChannel. Tab lain tidak tahu buku baru saja dibaca, sehingga urutan "Terakhir dibaca" di `/buku/offline` bisa stale. |
| **Saran fix** | Tambahkan broadcast setelah `db.put()`: |

```typescript
export async function touchLastRead(slug: string): Promise<void> {
  try {
    const db = await getDB();
    const record = (await db.get(STORE_BOOKS, slug)) as CachedBook | undefined;
    if (!record) return;
    record.lastReadAt = Date.now();
    await db.put(STORE_BOOKS, record);
    channel.postMessage({ type: "touched", slug });  // ← tambahkan
  } catch {
    // ignore
  }
}
```

Tambahkan handler `"touched"` di `subscribeOfflineBooks` untuk trigger refresh.

---

### P-4 (Medium): `cachedBookToDigitalBook` tidak pakai `coverBlob` saat offline

| Item | Detail |
|------|--------|
| **File** | `src/pages/BookReaderPage.tsx`, lines 36-48 |
| **Masalah** | `cachedBookToDigitalBook()` set `coverUrl: /api/v1/books/${slug}/cover`. URL ini butuh network. Saat offline, cover tidak akan load (kecuali SW sudah cache cover tsb). Padahal `coverBlob` sudah tersimpan di IndexedDB. |
| **Status** | **Partially mitigated** — SW caching cover (`CacheFirst`, 365 hari) bisa membantu jika cover pernah dimuat sebelumnya. |
| **Saran fix** | Gunakan `coverBlob` untuk membuat blob URL: |

```typescript
function cachedBookToDigitalBook(record: CachedBook): DigitalBook {
  const coverUrl = record.coverBlob
    ? URL.createObjectURL(record.coverBlob)
    : `/api/v1/books/${record.slug}/cover`;
  return { /* ... */ coverUrl };
  // ⚠️ Revoke blob URL saat component unmount
}
```

---

### P-3 (Medium): Race condition antara cache check & TanStack Query error

| Item | Detail |
|------|--------|
| **File** | `src/pages/BookReaderPage.tsx`, sekitar line 190-200 |
| **Masalah** | Jika offline + buku ada di cache, tapi TanStack Query `isError` = true (karena fetch metadata gagal), page mungkin menampilkan error state alih-alih buku cached. |
| **Saran fix** | Pastikan render logic prioritaskan `cachedBook` over `isError`: |

```typescript
const activeBook = cachedBook ?? book;
if (!activeBook && isError) { /* show error */ }
if (activeBook) { /* show reader */ }
```

---

### S-4 (Medium): Tidak ada strategi migrasi IndexedDB

| Item | Detail |
|------|--------|
| **File** | `src/lib/offline-books.ts` — DB version 1 |
| **Masalah** | Jika schema IndexedDB berubah di masa depan (misal: tambah field), tidak ada `onupgradeneeded` handler yang terdokumentasi. |
| **Saran fix** | Tambahkan komentar/strategi migrasi: |

```typescript
// DB version 1: initial schema — { slug, blob, size, updatedAt, cachedAt, lastReadAt, title, author, pageCount, coverBlob, coverType }
// Future migrations: bump version + add onupgradeneeded handler
```

---

### U-5 (Medium): `handleDismiss` direferensikan sebelum definisi di `OfflineFirstTimeHint`

| Item | Detail |
|------|--------|
| **File** | `src/components/books/OfflineFirstTimeHint.tsx` |
| **Masalah** | `handleDismiss` dipakai dalam `useEffect` sebelum didefinisikan di body function. Code smell (bukan bug runtime karena JS hoisting). |
| **Saran fix** | Pindahkan definisi `handleDismiss` sebelum `useEffect` yang menggunakannya. |

---

## Status: 📝 Minor (Low)

### C-1 (Low): `subscribeOfflineBooks` cleanup tidak revoke BroadcastChannel

| Item | Detail |
|------|--------|
| **File** | `src/lib/offline-books.ts`, `subscribeOfflineBooks` function |
| **Masalah** | Fungsi subscribe return unsubscribe callback, tapi BroadcastChannel `close()` dipanggil di unsubscribe — jika multiple subscriber, channel ditutup saat salah satu unsubscribe. |
| **Saran fix** | Gunakan ref counting atau biarkan channel open (singleton). |

---

### S-2 (Low): `deleteOldestBooks` broadcast per-slug bisa flood

| Item | Detail |
|------|--------|
| **File** | `src/lib/offline-books.ts` |
| **Masalah** | Saat menghapus multiple books, broadcast dikirim per-slug. Untuk 10+ buku, ini 10+ event BroadcastChannel. |
| **Saran fix** | Batch broadcast: kirim 1 event `{ type: "cleared" }` atau `{ type: "bulk-removed", slugs: [...] }`. |

---

### P-2 (Low): `OfflineBooksPage` eviction count selalu 1 untuk list kecil

| Item | Detail |
|------|--------|
| **File** | `src/pages/OfflineBooksPage.tsx`, line 116 |
| **Masalah** | `Math.ceil(books.length / 3)` → selalu 1 jika buku < 4. Eviction tidak meaningful untuk list kecil. |
| **Saran fix** | Hanya tampilkan opsi eviction jika `books.length >= 5` atau quota > 80%. |

---

### P-7 (Low): `OfflineFirstTimeHint` localStorage key tidak versioned dengan schema

| Item | Detail |
|------|--------|
| **File** | `src/components/books/OfflineFirstTimeHint.tsx` |
| **Masalah** | Key `offline-hint-dismissed-v1` — sudah versioned (`v1`), tapi tidak ada mekanisme reset jika behavior hint berubah. |
| **Status** | **Acceptable** — `v1` suffix memungkinkan bump ke `v2` jika needed. |

---

## Prioritas Pengerjaan yang Disarankan

| Urutan | ID | Severity | Effort | Estimasi |
|--------|----|----------|--------|----------|
| 1 | R1 | High | Kecil | ~15 menit |
| 2 | R3 | High | Kecil | ~5 menit |
| 3 | S-1 | Medium | Kecil | ~20 menit |
| 4 | P-4 | Medium | Sedang | ~30 menit |
| 5 | P-3 | Medium | Sedang | ~30 menit |
| 6 | R2 | High | Besar | ~1-2 jam |
| 7 | S-4 | Medium | Kecil | ~10 menit |
| 8 | U-5 | Medium | Kecil | ~5 menit |
| 9 | S-2 | Low | Kecil | ~15 menit |
| 10 | P-2 | Low | Kecil | ~10 menit |
| 11 | C-1 (Low) | Low | Sedang | ~30 menit |

> **Catatan**: C-1 (Critical, TDZ bug) sudah diperbaiki. R1 & R3 adalah quick win dengan dampak besar. R2 butuh refactoring lebih dalam.

---

## Referensi

- **Laporan audit lengkap**: `docs/superpowers/specs/offline-books-audit-report.md`
- **Spesifikasi audit**: `docs/superpowers/specs/offline-books-audit-spec.md`
- **Functional test results**: 9/9 PASS (T1-T9) — lihat section 4.2 di laporan lengkap
- **File yang terkait**:
  - `src/lib/offline-books.ts` (storage layer)
  - `src/hooks/use-offline-book.ts` (save/cancel hook)
  - `src/hooks/use-offline-book-freshness.ts` (stale detection)
  - `src/hooks/use-cached-book-slugs.ts` (cached slugs set)
  - `src/hooks/use-online.ts` (online status)
  - `src/components/books/SaveOfflineButton.tsx` (save UI)
  - `src/components/books/OfflineFirstTimeHint.tsx` (hint)
  - `src/pages/BookReaderPage.tsx` (reader page)
  - `src/pages/OfflineBooksPage.tsx` (offline list page)
  - `src/sw.ts` (service worker)
  - `worker/routes/books.ts` (backend API)
