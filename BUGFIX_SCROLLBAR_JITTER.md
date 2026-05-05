# Bug Fix: Scrollbar Muncul saat Page Curl -- Menyebabkan Jitter

**Gejala:** Saat animasi flip aktif (page curl terlihat di pojok), scrollbar horizontal
dan/atau vertikal muncul tiba-tiba, menyebabkan layout reflow dan jitter visual.
**Reproduksi:** Hover/klik pojok halaman sampai curl aktif.

---

## Akar Masalah

Page curl menggunakan mesh 3D (PlaneGeometry yang di-deform Bezier). Saat vertex
bergerak mengikuti kurva, beberapa vertex keluar dari batas canvas secara visual.
Browser melihat elemen yang overflow dan menampilkan scrollbar -- yang mengubah
lebar container -- yang memicu canvas resize -- yang memicu re-render -- loop jitter.

---

## Fix 1 -- Container canvas: paksa `overflow: hidden` [WAJIB, fix utama]

Cari div container yang membungkus `<Canvas>` R3F di `WebGLFlipbook.tsx`.
Tambahkan `overflow-hidden` (Tailwind) atau `overflow: hidden` (inline/CSS).

```tsx
// Sebelum -- kemungkinan tidak ada overflow control:
<div className="relative w-full h-full">
  <Canvas .../>
</div>

// Sesudah:
<div className="relative w-full h-full overflow-hidden">
  <Canvas .../>
</div>
```

Pastikan `overflow-hidden` ada di SEMUA ancestor div sampai ke root reader container,
bukan hanya satu level. Cek `BookReaderPage.tsx` -- jika ada container tanpa
`overflow-hidden`, tambahkan.

---

## Fix 2 -- Canvas element itu sendiri: nonaktifkan scrollbar CSS [WAJIB]

R3F `<Canvas>` merender `<canvas>` HTML. Tambahkan style langsung:

```tsx
<Canvas
  style={{ display: 'block', overflow: 'hidden' }}
  ...
>
```

`display: block` penting -- canvas secara default adalah `inline` element,
yang menyisakan gap kecil di bawahnya (inline baseline gap) yang bisa memicu
scrollbar di beberapa browser.

---

## Fix 3 -- Clamp posisi vertex di shader agar tidak keluar frustum [DISARANKAN]

Ini fix di level GLSL. Di `pageVertex.glsl`, setelah kalkulasi Bezier deformation,
tambahkan clamp pada posisi X agar vertex tidak keluar dari batas lebar buku:

```glsl
// Di pageVertex.glsl, setelah baris kalkulasi curledPosition:
// Clamp X agar tidak melebihi lebar buku (uPageWidth dalam world units)
curledPosition.x = clamp(curledPosition.x, -uPageWidth * 0.5, uPageWidth * 0.5);

gl_Position = projectionMatrix * modelViewMatrix * vec4(curledPosition, 1.0);
```

Catatan: ini sedikit "memotong" ujung curl yang paling ekstrem secara geometri,
tapi tidak terlihat secara visual karena area tersebut sudah sangat tipis.
Efek samping positif: shadow juga tidak akan overflow.

---

## Fix 4 -- Body dan html root: pastikan tidak ada overflow global [WAJIB]

Cek `src/index.css` atau file CSS global. Pastikan ada:

```css
html, body {
  overflow: hidden; /* atau overflow: clip; yang lebih modern */
  height: 100%;
  width: 100%;
}
```

Jika reader page sudah fullscreen (menggunakan `100dvh`), `overflow: hidden` di body
mencegah scrollbar muncul dari element apapun yang sedikit overflow.

---

## Urutan Fix

```
1. Fix 4 -- cek index.css (global, paling luas dampaknya)
2. Fix 1 -- overflow-hidden di container Canvas WebGLFlipbook + BookReaderPage
3. Fix 2 -- display:block + overflow:hidden di Canvas element
4. Test: curl animasi, tidak ada scrollbar, tidak ada jitter
5. Fix 3 -- clamp vertex di shader (opsional, terapkan jika masih ada overflow tipis)
```

## Verifikasi

Setelah fix diterapkan:
- Hover pojok bawah kanan -> curl muncul -> tidak ada scrollbar -> tidak ada jitter
- Zoom 120% + curl -> tetap tidak ada scrollbar
- Resize window saat curl aktif -> tidak ada layout shift
