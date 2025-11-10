import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api-client';
import type { GalleryImage } from '@shared/types';
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
};
const itemVariants = {
  hidden: { scale: 0.8, opacity: 0 },
  visible: {
    scale: 1,
    opacity: 1,
    transition: {
      duration: 0.4,
      ease: "easeOut" as const,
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
  return (
    <div className="bg-brand-background font-sans">
      <SiteHeader />
      <main className="py-20 md:py-28">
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
            <motion.div
              className="columns-2 md:columns-3 lg:columns-4 gap-4 space-y-4"
              variants={containerVariants}
              initial="hidden"
              animate="visible"
            >
              {images.map((image) => (
                <motion.div key={image.id} variants={itemVariants} className="break-inside-avoid">
                  <Dialog>
                    <DialogTrigger asChild>
                      <div className="overflow-hidden rounded-lg shadow-lg cursor-pointer group">
                        <img
                          src={image.src}
                          alt={image.alt}
                          className="w-full h-auto object-cover transition-transform duration-500 group-hover:scale-110"
                        />
                      </div>
                    </DialogTrigger>
                    <DialogContent className="max-w-5xl p-0 border-0 bg-transparent">
                      <img src={image.src} alt={image.alt} className="w-full h-auto rounded-lg" />
                    </DialogContent>
                  </Dialog>
                </motion.div>
              ))}
            </motion.div>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}