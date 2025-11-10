import { useState } from 'react';
import { motion } from 'framer-motion';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { galleryImages } from '@/lib/mock-content';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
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
      ease: 'easeOut',
    },
  },
};
export function GalleryPage() {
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
          <motion.div
            className="columns-2 md:columns-3 lg:columns-4 gap-4 space-y-4"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
          >
            {galleryImages.map((image) => (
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
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}