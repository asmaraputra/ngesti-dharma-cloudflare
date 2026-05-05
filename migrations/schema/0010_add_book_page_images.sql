-- Pre-rendered page image metadata for book reader
ALTER TABLE books ADD COLUMN pageImageManifestKey TEXT;
ALTER TABLE books ADD COLUMN pageImageReady INTEGER NOT NULL DEFAULT 0;
ALTER TABLE books ADD COLUMN pageImageVersion INTEGER NOT NULL DEFAULT 0;
