# Database Schema — Pura Ngesti Dharma

Cloudflare D1 (SQLite). CLI name: `ngesti-dharma`. Code binding: `DB`.

---

## Tables

### `articles`
| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | TEXT | PRIMARY KEY | Same value as `slug` |
| `slug` | TEXT | UNIQUE NOT NULL | URL-safe identifier |
| `title` | TEXT | NOT NULL | |
| `author` | TEXT | NOT NULL | |
| `date` | TEXT | NOT NULL | ISO date string (YYYY-MM-DD) |
| `imageUrl` | TEXT | NOT NULL | R2 URL or CDN transform URL |
| `excerpt` | TEXT | NOT NULL | Short summary for list views |
| `content` | TEXT | NOT NULL | Full HTML body (DOMPurify on render) |
| `category` | TEXT | | FK-by-name to `categories.name` |
| `status` | TEXT | DEFAULT `'published'` | `'draft'` or `'published'` |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | |
| `updated_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

**Indexes:** `idx_articles_slug`, `idx_articles_date DESC`, `idx_articles_category`, `idx_articles_status`, `idx_articles_created`

---

### `categories`
| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | TEXT | PRIMARY KEY | UUID |
| `name` | TEXT | UNIQUE NOT NULL | Display name, referenced by articles/books |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

**Indexes:** `idx_categories_name`

---

### `gallery_images`
| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | TEXT | PRIMARY KEY | UUID |
| `src` | TEXT | NOT NULL | R2 URL |
| `alt` | TEXT | NOT NULL | Accessibility alt text |
| `title` | TEXT | DEFAULT `''` | Optional caption shown in lightbox |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | |
| `updated_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

**Indexes:** `idx_gallery_created DESC`

---

### `books`
| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | TEXT | PRIMARY KEY | UUID |
| `slug` | TEXT | UNIQUE NOT NULL | URL-safe identifier |
| `title` | TEXT | NOT NULL | |
| `coverKey` | TEXT | NOT NULL | R2 object key for cover image |
| `pdfKey` | TEXT | NOT NULL | R2 object key for PDF file |
| `status` | TEXT | NOT NULL DEFAULT `'private'` | `'published'` or `'private'` |
| `pageCount` | INTEGER | | Total pages, set after PDF upload |
| `author` | TEXT | | Optional |
| `description` | TEXT | | Optional rich text |
| `category` | TEXT | | Optional, matches `categories.name` |
| `year` | INTEGER | | Publication year |
| `pageImageManifestKey` | TEXT | | **legacy unused** — kept for DB compat; reader is PDF-only |
| `pageImageReady` | INTEGER | NOT NULL DEFAULT `0` | **legacy unused** |
| `pageImageVersion` | INTEGER | NOT NULL DEFAULT `0` | **legacy unused** |
| `created_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | |
| `updated_at` | DATETIME | DEFAULT CURRENT_TIMESTAMP | |

**Indexes:** `idx_books_slug`, `idx_books_status`, `idx_books_created DESC`, `idx_books_category`

---

### `rate_limits`
| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `key` | TEXT | PRIMARY KEY | Format: `ip:endpoint` |
| `count` | INTEGER | NOT NULL DEFAULT `0` | Request count in current window |
| `reset_at` | INTEGER | NOT NULL | Unix timestamp for window reset |

**Indexes:** `idx_rate_limits_reset`

---

### `error_logs`
| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | TEXT | PRIMARY KEY | UUID |
| `message` | TEXT | NOT NULL | Error message (max 4000 chars) |
| `stack` | TEXT | | Stack trace |
| `url` | TEXT | | Page URL where error occurred |
| `user_agent` | TEXT | | Browser UA string |
| `timestamp` | TEXT | NOT NULL | ISO timestamp |
| `severity` | TEXT | DEFAULT `'error'` | `'error'`, `'warn'`, etc. |
| `component_stack` | TEXT | | React component stack |
| `source` | TEXT | | JS file source |
| `lineno` | INTEGER | | Line number |
| `colno` | INTEGER | | Column number |
| `triage_category` | TEXT | | Optional AI triage category (`pdf_reader`, `network`, `auth`, `ui_bug`, `third_party`, `other`) |
| `triage_urgency` | REAL | | Optional AI urgency score (`0` to `3`) |
| `triage_ambiguous` | INTEGER | | `1` when top two category probabilities are closer than `0.25` |
| `triage_updated_at` | TEXT | | ISO timestamp of last AI triage |

**Indexes:** `idx_error_logs_timestamp DESC`, `idx_error_logs_severity`, `idx_error_logs_triage_category`

---

### `visitor_stats`
| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `id` | TEXT | PRIMARY KEY DEFAULT `'global'` | Single row table |
| `total_visitors` | INTEGER | DEFAULT `0` | All-time unique visitors |
| `today_visitors` | INTEGER | DEFAULT `0` | Reset daily |
| `last_reset_date` | TEXT | | ISO date of last daily reset |

---

### `visitor_hashes`
| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| `hash` | TEXT | PRIMARY KEY | Hashed IP+UA for dedup |
| `date` | TEXT | NOT NULL | ISO date (YYYY-MM-DD) |
| `created_at` | TEXT | DEFAULT `datetime('now')` | |

**Indexes:** `idx_visitor_hashes_date`

---

## R2 Storage (`R2_IMAGES` binding, bucket: `ngestidharma-images`)

| Key prefix | Content | Notes |
|------------|---------|-------|
| `uploads/` | Gallery images | Served via `/uploads/*` worker route |
| `body/` | Article inline images | Served via `/body/*` worker route |
| `articles/` | Article hero/thumbnail images | Served via `/articles/*` worker route |
| `books/covers/` | Book cover images | Key stored in `books.coverKey` |
| `books/pdfs/` | Book PDF files | Key stored in `books.pdfKey` |
| `books/pages/` | **legacy** page-image tiles (no longer written) | May exist from older uploads |

Only `uploads/`, `body/`, and `articles/` may be served anonymously, and only
when R2 metadata declares `image/*`. `books/*` is never exposed through public
image routes. `img.ngestidharma.web.id` must target the Worker, not an R2 public
custom domain, so the same prefix/MIME policy is enforced. URLs from the old
expired domain are rewritten to the new apex at render time; no DB migration.

---

## Migration History

| File | Description |
|------|-------------|
| `0001_init_schema.sql` | Create `articles`, `gallery_images` tables + seed data |
| `0002_seed_data.sql` | Additional seed articles/gallery |
| `0003_add_rate_limits_and_error_logs.sql` | Create `rate_limits`, `error_logs` tables |
| `0004_add_indexes_and_constraints.sql` | Performance indexes |
| `0005_add_article_category.sql` | `articles.category` + `categories` table |
| `0006_add_article_status.sql` | `articles.status` (draft/published) |
| `0007_add_visitor_counter.sql` | `visitor_stats`, `visitor_hashes` tables |
| `0008_create_books.sql` | `books` table |
| `0009_add_book_metadata.sql` | `books.author/description/category/year` |
| `0010_add_book_page_images.sql` | `books.pageImageManifestKey/pageImageReady/pageImageVersion` |
| `0011_add_gallery_title.sql` | `gallery_images.title` |
| `0012_add_articles_created_index.sql` | `idx_articles_created` for analytics trend queries |
| `0013_add_error_log_triage.sql` | `error_logs.triage_category/triage_urgency/triage_ambiguous/triage_updated_at` + `idx_error_logs_triage_category` |
