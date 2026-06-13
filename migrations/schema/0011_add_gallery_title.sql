-- Add title column to gallery_images for displaying photo captions in lightbox
ALTER TABLE gallery_images ADD COLUMN title TEXT DEFAULT '';
