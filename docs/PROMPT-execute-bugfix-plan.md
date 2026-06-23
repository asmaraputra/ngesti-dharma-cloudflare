# Prompt: Eksekusi Plan Bug Fix Book Reader

Konteks: Saya punya plan dokumentasi bug di `docs/BUGFIX-plan-book-reader.md` untuk fitur Tampilan Buku (Book Reader). Tolong baca file itu dulu sebagai spek, lalu eksekusi semua fix yang didokumentasikan.

## Instruksi

1. **Baca spek:** `docs/BUGFIX-plan-book-reader.md` — berisi 6 bug (3 High, 3 Medium) dengan root cause, repro, dan proposed fix untuk masing-masing.

2. **Urutkan pengerjaan** sesuai prioritas:
   - P0: Bug #1 (hi-res blob leak) & Bug #2 (currentPage reset)
   - P1: Bug #3 (renderPageRef stale) & Bug #5 (mobile zoom reset)
   - P2: Bug #4 (div-by-zero) & Bug #6 (zoom overlay null page)

3. **Untuk setiap bug:**
   - Baca file yang relevan sebelum edit (jangan asumsikan struktur kode dari spek saja)
   - Implementasikan fix sesuai proposed fix di spek, adaptasi dengan kode aktual
   - Jaga konsistensi style (tabs, naming convention, comment style) dengan file yang diubah
   - Pastikan tidak ada import yang unused / variable yang tidak terpakai

4. **Gunakan CodeGraphContext MCP** untuk trace impact:
   - Setelah setiap fix, gunakan `analyze_code_relationships` (find_callers) untuk verifikasi tidak ada side effect ke caller
   - Gunakan `find_code` untuk cek apakah ada pattern serupa di file lain yang perlu di-fix bersamaan

5. **Scope:** Hanya file berikut yang boleh diubah:
   - `src/components/books/CleanFlipbookReader.tsx`
   - `src/components/books/MobilePageReader.tsx`
   - `src/components/books/FlipbookZoomView.tsx`
   - Jangan sentuh file lain kecuali memang terbukti perlu dari analisis graph

6. **Skip bug risiko rendah** — hanya kerjakan 6 bug yang terdokumentasi, jangan tambah scope.

7. **Setelah semua fix selesai:**
   - Jalankan `npm run typecheck` untuk pastikan tidak ada type error
   - Jalankan test suite yang relevan (`npm test -- --grep "book"`) kalau ada
   - Summary perubahan: file apa yang diubah, bug mana yang di-fix, ada yang skip/tidak relevan

8. **Testing manual** (opsional, kalau ada dev server):
   - Repro setiap bug sebelum dan sesudah fix untuk verifikasi visual

## Catatan

- Index CodeGraphContext sudah ada (`ladybugdb`), repository `ngesti-dharma-cloudflare` sudah ter-index
- Project stack: React + Vite + Hono (Cloudflare Workers), TypeScript, react-pageflip, pdfjs-dist
- File `CleanFlipbookReader.tsx` sangat kompleks (cyclomatic complexity 195) — hati-hati saat edit, pastikan tidak merusak jitter-reduction strategy yang sudah ada (flip-gated rendering, imperative registry, etc.)
