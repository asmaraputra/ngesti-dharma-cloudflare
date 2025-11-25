import { useState, useCallback, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';
import { MasonryPhotoAlbum } from 'react-photo-album';
import Lightbox from 'yet-another-react-lightbox';
import 'react-photo-album/masonry.css';
import 'yet-another-react-lightbox/styles.css';

import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { Skeleton } from '@/components/ui/skeleton';
import { getOptimizedImageUrl, isUploadthingUrl } from '@/lib/image-utils';
import type { GalleryImage } from '@shared/types';

interface PhotoAlbumImage {
  src: string;
  width: number;
  height: number;
  alt: string;
  srcSet?: { src: string; width: number; height: number }[];
}



// Default aspect ratio for images without dimensions (4:3)
const DEFAULT_WIDTH = 800;
const DEFAULT_HEIGHT = 600;

// Transform GalleryImage to PhotoAlbum format with srcSet
function transformToPhotoAlbumFormat(image: GalleryImage): PhotoAlbumImage {
  const width = DEFAULT_WIDTH;
  const height = DEFAULT_HEIGHT;
  
  // Generate srcSet for responsive loading
  const widths = [400, 800];
  const srcSet = widths.map((w) => ({
    src: getOptimizedImageUrl(image.src, { width: w, quality: 75, format: 'auto' }),
    width: w,
    height: Math.round((w / width) * height),
  }));

  return {
    src: getOptimizedImageUrl(image.src, { width: 800, quality: 75, format: 'auto' }),
    width,
    height,
    alt: image.alt || 'Gallery image',
    srcSet,
  };
}

// Skeleton for loading state
const GallerySkeleton = () => (
  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
    {Array.from({ length: 12 }).map((_, index) => (
      <Skeleton key={index} className="w-full aspect-[4/3] rounded-lg" />
    ))}
  </div>
);

export function GalleryPage() {
  const [lightboxIndex, setLightboxIndex] = useState(-1);
  const [photos, setPhotos] = useState<PhotoAlbumImage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPhotos = async () => {
      try {
        const response = await fetch('/api/gallery?limit=100');
        if (!response.ok) throw new Error('Failed to fetch');
        
        const json = await response.json();
        const images: GalleryImage[] = json.data || [];
        
        setPhotos(images.map(transformToPhotoAlbumFormat));
      } catch {
        setError('Gagal memuat foto. Silakan coba lagi.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchPhotos();
  }, []);

  const lightboxSlides = useMemo(() => 
    photos.map((photo) => ({
      src: isUploadthingUrl(photo.src) 
        ? getOptimizedImageUrl(photo.src, { width: 1920, quality: 85, format: 'auto' })
        : photo.src,
      alt: photo.alt,
      width: 1920,
      height: 1440,
    })),
    [photos]
  );

  // Handle photo click
  const handleClick = useCallback(({ index }: { index: number }) => {
    setLightboxIndex(index);
  }, []);

  return (
    <div className="bg-brand-background font-sans min-h-screen">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>
      <SiteHeader />
      
      <main id="main-content" className="py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <motion.div
            className="text-center mb-16"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
          >
            <h1 className="text-5xl md:text-6xl font-display text-brand-text mb-4">
              Galeri Pura Ngesti Dharma
            </h1>
            <p className="text-lg text-gray-600 max-w-3xl mx-auto">
              Abadikan momen-momen suci dan keindahan arsitektur pura kami melalui koleksi foto ini.
            </p>
            {photos.length > 0 && (
              <p className="text-sm text-gray-500 mt-2">
                {photos.length.toLocaleString('id-ID')} foto
              </p>
            )}
          </motion.div>

          {/* Gallery */}
          {isLoading ? (
            <GallerySkeleton />
          ) : error ? (
            <p className="text-center text-red-500 py-8">{error}</p>
          ) : photos.length === 0 ? (
            <p className="text-center text-gray-500 py-8">
              Belum ada foto di galeri
            </p>
          ) : (
            <MasonryPhotoAlbum
              photos={photos}
              columns={(containerWidth) => {
                if (containerWidth < 400) return 2;
                if (containerWidth < 700) return 3;
                return 4;
              }}
              spacing={12}
              onClick={handleClick}
              componentsProps={{
                image: {
                  loading: 'lazy',
                  decoding: 'async',
                },
              }}
              breakpoints={[400, 700, 1000]}
            />
          )}
        </div>
      </main>

      {/* Lightbox */}
      <Lightbox
        open={lightboxIndex >= 0}
        index={lightboxIndex}
        close={() => setLightboxIndex(-1)}
        slides={lightboxSlides}
        carousel={{ finite: false }}
        controller={{ closeOnBackdropClick: true }}
        styles={{
          container: { backgroundColor: 'rgba(0, 0, 0, 0.9)' },
        }}
      />

      <SiteFooter />
    </div>
  );
}
