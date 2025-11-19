import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { OptimizedImage } from '@/components/OptimizedImage';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '@/lib/api-client';
import type { GalleryImage } from '@shared/types';

const IMAGES_PER_PAGE = 20;

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      duration: 0.3,
    },
  },
};
const GallerySkeleton = () => (
  <div className="columns-2 md:columns-3 lg:columns-4 gap-4 space-y-4">
    {Array.from({ length: 12 }).map((_, index) => (
      <div key={index} className="break-inside-avoid">
        <Skeleton className="w-full h-40 md:h-64 rounded-lg" />
      </div>
    ))}
  </div>
);
export function GalleryPage() {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedImage, setSelectedImage] = useState<GalleryImage | null>(null);

  useEffect(() => {
    const fetchImages = async () => {
      try {
        const data = await api<GalleryImage[]>('/api/gallery');
        setImages(data);
      } catch (error) {
        console.error("Failed to fetch gallery images:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchImages();
  }, []);

  // Calculate pagination
  const totalPages = Math.ceil(images.length / IMAGES_PER_PAGE);
  const startIndex = (currentPage - 1) * IMAGES_PER_PAGE;
  const endIndex = startIndex + IMAGES_PER_PAGE;
  const currentImages = images.slice(startIndex, endIndex);

  const handlePreviousPage = () => {
    setCurrentPage((prev) => Math.max(prev - 1, 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNextPage = () => {
    setCurrentPage((prev) => Math.min(prev + 1, totalPages));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  return (
    <div className="bg-brand-background font-sans">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>
      <SiteHeader />
      <main id="main-content" className="py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            className="text-center mb-16"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
          >
            <h1 className="text-5xl md:text-6xl font-display text-brand-text mb-4">Galeri Pura Ngesti Dharma</h1>
            <p className="text-lg text-gray-600 max-w-3xl mx-auto">
              Abadikan momen-momen suci dan keindahan arsitektur pura kami melalui koleksi foto ini.
            </p>
          </motion.div>
          {isLoading ? (
            <GallerySkeleton />
          ) : (
            <>
              <motion.div
                className="columns-2 md:columns-3 lg:columns-4 gap-4 space-y-4"
                variants={containerVariants}
                initial="hidden"
                animate="visible"
              >
                {currentImages.map((image) => (
                  <div key={image.id} className="break-inside-avoid gallery-item">
                    <Dialog open={selectedImage?.id === image.id} onOpenChange={(open) => !open && setSelectedImage(null)}>
                      <DialogTrigger asChild>
                        <div 
                          className="overflow-hidden rounded-lg shadow-lg cursor-pointer group"
                          onClick={() => setSelectedImage(image)}
                        >
                          <OptimizedImage
                            src={image.src}
                            alt={image.alt}
                            imageType="card"
                            quality={75}
                            responsive={true}
                            className="w-full h-auto transition-transform duration-500 group-hover:scale-110"
                            objectFit="cover"
                          />
                        </div>
                      </DialogTrigger>
                      <DialogContent className="max-w-5xl p-0 border-0 bg-transparent">
                        <OptimizedImage
                          src={image.src}
                          alt={image.alt}
                          imageType="full"
                          quality={85}
                          responsive={true}
                          priority={true}
                          className="w-full h-auto rounded-lg"
                        />
                      </DialogContent>
                    </Dialog>
                  </div>
                ))}
              </motion.div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-4 mt-12">
                  <Button
                    onClick={handlePreviousPage}
                    disabled={currentPage === 1}
                    variant="outline"
                    size="lg"
                    className="border-brand-accent text-brand-accent hover:bg-brand-accent hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="h-5 w-5 mr-2" />
                    Sebelumnya
                  </Button>
                  <span className="text-gray-600 font-medium">
                    Halaman {currentPage} dari {totalPages}
                  </span>
                  <Button
                    onClick={handleNextPage}
                    disabled={currentPage === totalPages}
                    variant="outline"
                    size="lg"
                    className="border-brand-accent text-brand-accent hover:bg-brand-accent hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Selanjutnya
                    <ChevronRight className="h-5 w-5 ml-2" />
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}