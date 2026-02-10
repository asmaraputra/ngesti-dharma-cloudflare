import { useState, useCallback, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';
import { MasonryPhotoAlbum } from 'react-photo-album';
import Lightbox from 'yet-another-react-lightbox';
import Zoom from 'yet-another-react-lightbox/plugins/zoom';
import 'react-photo-album/masonry.css';
import 'yet-another-react-lightbox/styles.css';

import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import SectionHeading from '@/components/SectionHeading';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  getTransformUrl, 
  isTransformEnabled, 
  isTransformableUrl,
  SRCSET_WIDTHS 
} from '@/lib/image-transform';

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

// Transform GalleryImage to PhotoAlbum format with Cloudflare Image Transformations
function transformToPhotoAlbumFormat(image: GalleryImage): PhotoAlbumImage {
  const shouldTransform = isTransformEnabled() && isTransformableUrl(image.src);
  
  if (shouldTransform) {
    // Generate srcSet with transformed images
    const srcSet = SRCSET_WIDTHS.map(width => ({
      src: getTransformUrl(image.src, { width, quality: 80, format: 'auto' }),
      width,
      height: Math.round(width * (DEFAULT_HEIGHT / DEFAULT_WIDTH)),
    }));
    
    return {
      src: getTransformUrl(image.src, { width: DEFAULT_WIDTH, quality: 80, format: 'auto' }),
      width: DEFAULT_WIDTH,
      height: DEFAULT_HEIGHT,
      alt: image.alt || 'Gallery image',
      srcSet,
    };
  }
  
  // Fallback for non-transformable images
  return {
    src: image.src,
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
    alt: image.alt || 'Gallery image',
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
  // Store original image URLs for lightbox (need full-res for zoom)
  const [originalUrls, setOriginalUrls] = useState<string[]>([]);

  useEffect(() => {
    const fetchPhotos = async () => {
      try {
        const response = await fetch('/api/gallery?limit=100');
        if (!response.ok) throw new Error('Failed to fetch');
        
        const json = await response.json();
        const images: GalleryImage[] = json.data || [];
        
        // Store original URLs for lightbox (before transformation)
        setOriginalUrls(images.map(img => img.src));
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
    originalUrls.map((src, index) => {
      const shouldTransform = isTransformEnabled() && isTransformableUrl(src);
      return {
        src: shouldTransform 
          ? getTransformUrl(src, { width: 1920, quality: 85, format: 'auto' })
          : src,
        alt: photos[index]?.alt || 'Gallery image',
        width: 1920,
        height: 1440,
      };
    }),
    [originalUrls, photos]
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
        <div className="w-full px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48">
          {/* Header */}
          <motion.div
            className="text-center mb-16"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
          >
            <SectionHeading center className="text-5xl md:text-6xl">
              Galeri Pura Ngesti Dharma
            </SectionHeading>
            <p className="text-lg text-gray-700 max-w-3xl mx-auto">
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
        plugins={[Zoom]}
        zoom={{
          maxZoomPixelRatio: 4,
          scrollToZoom: true,
        }}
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
