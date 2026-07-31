/**
 * Prefix kunci R2 untuk gambar publik.
 *
 * Satu daftar menentukan tiga hal yang dulu dieja ulang di empat file dengan
 * empat konvensi slash:
 *
 *   1. path mana yang dilayani Worker dari R2 (`worker/index.ts`)
 *   2. kunci mana yang boleh dibaca lewat handler publik (`worker/r2-usage.ts`)
 *   3. path mana yang di-cache Service Worker (`src/lib/sw-cache-policy.ts`)
 *   4. path mana yang dilewatkan ke transform gambar (`src/lib/image-transform.ts`)
 *
 * Bentuk kunci (tanpa slash) dan bentuk path (dengan slash di dua sisi) adalah
 * turunan dari daftar yang sama, jadi menambah prefix baru cukup di satu tempat.
 *
 * Di luar cakupan modul ini:
 * - `isSafeR2Key` (`worker/r2-usage.ts`) — guard path traversal, berlaku untuk
 *   semua kunci R2 termasuk folder, bukan khusus gambar publik.
 * - `PRESET_PREFIXES` (`AdminStoragePage`) — daftar folder untuk penjelajah
 *   penyimpanan admin (`books/pdf/`, `books/pages/`, …), bukan kebijakan publik.
 */

/**
 * Bentuk kunci R2: tanpa slash di depan maupun belakang.
 *
 * Dipakai untuk mencocokkan kunci objek (`uploads/foto.webp`) dan untuk
 * menyusun pola route Worker (`/uploads/*`).
 */
export const PUBLIC_IMAGE_PREFIXES = ["uploads", "body", "articles"] as const;

/**
 * Bentuk path URL: slash di dua sisi. Diturunkan dari `PUBLIC_IMAGE_PREFIXES`
 * supaya kedua bentuk tidak bisa berbeda isi.
 */
export const PUBLIC_IMAGE_PATH_PREFIXES = PUBLIC_IMAGE_PREFIXES.map(
	(prefix) => `/${prefix}/`,
);

/**
 * Apakah kunci R2 berada di bawah prefix gambar publik.
 *
 * Hanya memeriksa prefix. Pemanggil di Worker menggabungkannya dengan
 * `isSafeR2Key` untuk menolak path traversal.
 */
export function isPublicImageKey(key: string): boolean {
	return PUBLIC_IMAGE_PREFIXES.some((prefix) => key.startsWith(`${prefix}/`));
}

/** Apakah path URL berada di bawah prefix gambar publik. */
export function isPublicImagePath(pathname: string): boolean {
	return PUBLIC_IMAGE_PATH_PREFIXES.some((prefix) =>
		pathname.startsWith(prefix),
	);
}

/**
 * Kunci R2 yang dirujuk dari kode sumber, bukan dari D1.
 *
 * `buildR2UsageIndex` (`worker/r2-usage.ts`) menandai objek `used` dengan
 * memindai D1: `books.coverKey`/`pdfKey`, `gallery_images.src`,
 * `articles.imageUrl` beserta HTML kontennya, plus folder `body/hero-bgn/`.
 * Gambar yang di-hardcode di komponen, `index.html`, atau konfigurasi SEO tidak
 * terjangkau pemindaian itu, jadi tanpa daftar ini semuanya tampil `orphan` di
 * `/admin/storage` — padahal dipakai, dan tombol hapus di sana tidak bisa
 * dibatalkan. Menghapus `body/Icon-Site-Gold.png` saja mematikan ikon di
 * SiteHeader, SiteFooter, AdminLayout, dan AdminLoginPage.
 *
 * Daftar ini cermin dari literal di kode, jadi bisa basi kalau ada yang
 * menambah gambar hardcode baru. `shared/__tests__/r2-keys.test.ts` memindai
 * `src/` dan `index.html` lalu gagal kalau ada kunci yang belum terdaftar.
 *
 * `body/hero-bgn/*` tidak perlu masuk sini: folder itu sudah folder-driven di
 * `buildR2UsageIndex` dan `worker/routes/hero.ts`.
 */
export const STATIC_ASSET_KEYS = [
	// Ikon situs — SiteHeader, SiteFooter, AdminLayout, AdminLoginPage
	"body/Icon-Site-Gold.png",
	// og:image default (src/lib/seo-config.ts) + preload di index.html
	"body/Sunrise-NgestiDharma.webp",
	// Header halaman Blog dan Pustaka
	"body/header_blog.webp",
	// AboutPage: hero, detail ukiran, halaman dalam
	"body/hero-image1.jpg",
	"body/hero-image3.jpg",
	// AboutPage: tiga kartu nilai (Bhakti, Sewa, Satya)
	"body/about/nilai-bhakti.webp",
	"body/about/nilai-sewa.webp",
	"body/about/nilai-satya.webp",
	// Fallback galeri Home saat D1 kosong (home-gallery-utils.ts)
	"body/sunrise2-ngestidharma.webp",
] as const;

/** Apakah kunci R2 dirujuk langsung dari kode sumber. */
export function isStaticAssetKey(key: string): boolean {
	return (STATIC_ASSET_KEYS as readonly string[]).includes(key);
}
