import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, Transition } from 'framer-motion';
import { ArrowRight, BookOpen, Camera, MapPin, Check } from 'lucide-react';
import Lightbox from 'yet-another-react-lightbox';
import Zoom from 'yet-another-react-lightbox/plugins/zoom';
import 'yet-another-react-lightbox/styles.css';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import SectionHeading from '@/components/SectionHeading';
import OrnamentalDivider from '@/components/OrnamentalDivider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { OptimizedImage } from '@/components/OptimizedImage';
import { api } from '@/lib/api-client';

import type { Article, GalleryImage } from '@shared/types';

// Shuffle array using Fisher-Yates algorithm
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}
const R2_BASE_URL = 'https://img.ngesti-dharma.com';
const GOOGLE_MAPS_URL = 'https://maps.app.goo.gl/YqKqH9JvJvVzJvJv7';
const GOOGLE_MAPS_EMBED_URL =
  'https://www.google.com/maps?q=Pura%20Ngesti%20Dharma%20Dusun%20Sumberjo%20Desa%20Jambewangi%20Sempu%20Banyuwangi&output=embed';
const heroImage = `${R2_BASE_URL}/body/sunrise2-ngestidharma.webp`;
const fadeInTransition: Transition = { duration: 0.6, ease: "easeOut" };
const fadeInProps = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.3 },
};

const HOME_GALLERY_MASONRY = [
  // Left top
  'md:col-start-1 md:col-span-4 md:row-start-1 md:row-span-3',
  // Center hero
  'md:col-start-5 md:col-span-6 md:row-start-1 md:row-span-4',
  // Right top
  'md:col-start-11 md:col-span-2 md:row-start-1 md:row-span-2',
  // Right tall
  'md:col-start-11 md:col-span-2 md:row-start-3 md:row-span-4',
  // Left bottom
  'md:col-start-1 md:col-span-4 md:row-start-4 md:row-span-3',
  // Bottom center left
  'md:col-start-5 md:col-span-3 md:row-start-5 md:row-span-2',
  // Bottom center right
  'md:col-start-8 md:col-span-3 md:row-start-5 md:row-span-2',
] as const;

const FALLBACK_GALLERY_IMAGES: Array<Pick<GalleryImage, 'src' | 'alt'>> = [
  { src: `${R2_BASE_URL}/body/sunrise2-ngestidharma.webp`, alt: 'Pura Ngesti Dharma' },
  { src: `${R2_BASE_URL}/body/hero-image1.jpg`, alt: 'Pura Ngesti Dharma' },
  { src: `${R2_BASE_URL}/body/hero-image3.jpg`, alt: 'Upacara di Pura' },
];

type HomeMasonryTile = {
  key: string;
  src: string;
  alt: string;
};

function buildHomeMasonryTiles(images: GalleryImage[]): HomeMasonryTile[] {
  const sourceList: Array<Pick<GalleryImage, 'id' | 'src' | 'alt'>> =
    images.length > 0
      ? images
      : FALLBACK_GALLERY_IMAGES.map((img, index) => ({
        id: `fallback-${index}`,
        src: img.src,
        alt: img.alt,
      }));

  return Array.from({ length: HOME_GALLERY_MASONRY.length }, (_, index) => {
    const img = sourceList[index % sourceList.length];
    return {
      key: `${img.id}-${index}`,
      src: img.src,
      alt: img.alt || 'Foto galeri',
    };
  });
}
const ArticleCardSkeleton = () => (
  <Card className="overflow-hidden h-full flex flex-col">
    <Skeleton className="w-full h-64" />
    <CardContent className="p-6 flex-grow">
      <Skeleton className="h-8 w-3/4 mb-4" />
      <Skeleton className="h-4 w-full mb-2" />
      <Skeleton className="h-4 w-full mb-2" />
      <Skeleton className="h-4 w-2/3" />
    </CardContent>
    <CardFooter className="p-6 pt-0">
      <Skeleton className="h-6 w-1/3" />
    </CardFooter>
  </Card>
);
export function HomePage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [galleryPreview, setGalleryPreview] = useState<GalleryImage[]>([]);
  const [isGalleryLoading, setIsGalleryLoading] = useState(true);
  const [lightboxIndex, setLightboxIndex] = useState(-1);

  const masonryTiles = useMemo(() => buildHomeMasonryTiles(galleryPreview), [galleryPreview]);

  // Scroll to top on mount (fix navigation scroll position)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  // Lightbox slides
  const lightboxSlides = useMemo(
    () => masonryTiles.map((image) => ({ src: image.src, alt: image.alt })),
    [masonryTiles]
  );

  const handleImageClick = useCallback((index: number) => {
    setLightboxIndex(index);
  }, []);

  useEffect(() => {
    const fetchContent = async () => {
      try {
        const [articlesData, galleryData] = await Promise.all([
          api<{ items: Article[] }>('/api/articles'),
          api<GalleryImage[]>('/api/gallery?limit=20&random=true'),
        ]);
        setArticles((articlesData.items || []).slice(0, 2));
        // Shuffle gallery images for random order
        const shuffledGallery = shuffleArray(galleryData || []);
        setGalleryPreview(shuffledGallery.slice(0, 16));
      } catch {
        // Error handled silently
      } finally {
        setIsLoading(false);
        setIsGalleryLoading(false);
      }
    };
    fetchContent();
  }, []);
  return (
    <div className="bg-brand-background font-sans">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>
      <SiteHeader />
      <section
        id="hero"
        className="relative h-[62vh] sm:h-[72vh] md:h-[82vh] min-h-[520px] md:min-h-[620px] flex items-center justify-start text-left text-white overflow-hidden"
        aria-label="Hero section"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-black/78 via-black/42 to-black/8 z-10" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/42 via-transparent to-black/12 z-10" />
        <div className="absolute -left-28 top-20 h-64 w-64 rounded-full bg-brand-accent/20 blur-3xl z-10" aria-hidden="true" />
        <div className="absolute -right-20 bottom-12 h-56 w-56 rounded-full bg-brand-primary/20 blur-3xl z-10" aria-hidden="true" />
        <motion.div
          className="absolute inset-0"
          initial={{ opacity: 0, scale: 1.05 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
        >
          <OptimizedImage
            src={heroImage}
            alt="Pura Ngesti Dharma"
            priority={true}
            className="absolute inset-0 w-full h-full"
            objectFit="cover"
            sizes="100vw"
            width={1920}
          />
        </motion.div>

        <div className="relative z-20 w-full px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48">
          <div className="max-w-[640px] lg:max-w-[760px] rounded-2xl border border-white/20 bg-black/22 backdrop-blur-sm px-5 py-6 sm:px-7 sm:py-8 shadow-floating">
            <motion.h1
              className="text-4xl sm:text-6xl md:text-7xl lg:text-7xl font-display font-bold leading-[0.95] tracking-tight drop-shadow-sm"
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
            >
              <span className="block">Harmoni Spiritual di</span>
              <span className="block">Jantung Banyuwangi.</span>
            </motion.h1>
            <motion.p
              className="mt-4 max-w-[560px] text-base sm:text-lg md:text-xl text-white/90 drop-shadow-sm leading-relaxed"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.4 }}
            >
              Tempat suci umat Hindu di Sumberjo, Banyuwangi. Temukan kedamaian, pelajari tradisi, dan jadilah bagian dari komunitas kami.
            </motion.p>

            <motion.div
              className="mt-7 flex flex-wrap items-center gap-4"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.6 }}
            >
              <Button
                asChild
                size="lg"
                className="bg-brand-accent text-brand-text hover:bg-brand-accent-hover transition-colors rounded-full px-7 shadow-floating"
              >
                <Link to="/about">Lihat Jadwal Sembahyang</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="rounded-full border-white/40 bg-black/35 text-white hover:bg-black/45 hover:text-white px-7 backdrop-blur-sm"
              >
                <a href={GOOGLE_MAPS_URL} target="_blank" rel="noopener noreferrer">
                  Lokasi Kami
                </a>
              </Button>
            </motion.div>
          </div>
        </div>
        
        {/* Scroll Indicator */}
        <motion.div
          className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2, duration: 0.6 }}
        >
          <span className="text-white/60 text-xs tracking-widest uppercase font-light">Scroll</span>
          <motion.div
            className="w-5 h-8 rounded-full border-2 border-white/40 flex justify-center pt-1.5"
            aria-hidden="true"
          >
            <motion.div
              className="w-1 h-2 bg-white/70 rounded-full"
              animate={{ y: [0, 8, 0] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            />
          </motion.div>
        </motion.div>
      </section>
      {/* About Section */}
      <main id="main-content">
        <section className="py-20 md:py-28" aria-labelledby="about-heading">
          <div className="w-full px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48 grid md:grid-cols-2 gap-10 md:gap-12 items-center">
            <motion.div {...fadeInProps} transition={fadeInTransition}>
              <OptimizedImage
                src={`${R2_BASE_URL}/body/hero-image3.jpg`}
                alt="Upacara di Pura"
                className="rounded-2xl shadow-elegant w-full h-auto aspect-[4/3]"
                objectFit="cover"
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            </motion.div>
            <motion.div {...fadeInProps} transition={fadeInTransition} className="rounded-2xl border border-stone-200/80 bg-brand-surface/70 p-6 sm:p-8 shadow-soft">
              <SectionHeading>Tentang Pura Kami</SectionHeading>
              <p className="text-lg text-brand-text-muted mb-4 leading-relaxed">
                Pura Ngesti Dharma adalah tempat suci yang didedikasikan untuk pemujaan Ida Sang Hyang Widhi Wasa dalam berbagai manifestasi-Nya. Didirikan dengan semangat gotong royong, pura ini menjadi pusat kegiatan spiritual, budaya, dan sosial bagi masyarakat sekitar.
              </p>
              <p className="text-lg text-brand-text-muted mb-8 leading-relaxed">
                Kami berkomitmen untuk melestarikan ajaran Dharma dan tradisi Hindu, sambil membuka diri terhadap dunia untuk berbagi nilai-nilai universal tentang kedamaian dan keharmonisan.
              </p>
              <Button asChild size="lg" className="bg-brand-accent text-brand-text hover:bg-brand-accent-hover transition-colors duration-300 rounded-full px-7">
                <Link to="/about">
                  Pelajari Lebih Lanjut <ArrowRight className="ml-2 h-5 w-5" />
                </Link>
              </Button>
            </motion.div>
          </div>
        </section>
        {/* Articles Preview */}
        <section className="py-20 md:py-28 bg-brand-surface-muted/55" aria-labelledby="articles-heading">
          <div className="w-full px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48">
            <motion.div {...fadeInProps} transition={fadeInTransition} className="text-center mb-12">
              <SectionHeading id="articles-heading" center>Artikel & Wawasan</SectionHeading>
              <p className="text-lg text-brand-text-muted max-w-2xl mx-auto">
                Jelajahi tulisan-tulisan tentang filosofi, upacara, dan kehidupan spiritual di Pura Ngesti Dharma.
              </p>
            </motion.div>
            <div className="grid md:grid-cols-2 gap-8" aria-busy={isLoading} aria-live="polite">
              {isLoading ? (
                <>
                  <ArticleCardSkeleton />
                  <ArticleCardSkeleton />
                </>
              ) : (
                articles.map((article, index) => (
                  <motion.div key={article.slug} {...fadeInProps} transition={{ ...fadeInTransition, delay: index * 0.1 }}>
                    <Card className="overflow-hidden h-full flex flex-col group transition-all duration-300 hover:shadow-floating hover:-translate-y-1 border border-stone-200/70 bg-brand-surface rounded-2xl">
                      <CardHeader className="p-0">
                        <OptimizedImage
                          src={article.imageUrl}
                          alt={article.title}
                          className="w-full h-64"
                          objectFit="cover"
                          sizes="(max-width: 768px) 100vw, 50vw"
                        />
                      </CardHeader>
                      <CardContent className="p-6 flex-grow">
                        <CardTitle className="text-2xl font-display mb-2 group-hover:text-brand-accent transition-colors">
                          <Link to={`/blog/${article.slug}`}>{article.title}</Link>
                        </CardTitle>
                        <p className="text-brand-text-muted">{article.excerpt}</p>
                      </CardContent>
                      <CardFooter className="p-6 pt-0">
                        <Button asChild variant="link" className="p-0 text-brand-accent hover:text-brand-accent-hover">
                          <Link to={`/blog/${article.slug}`}>
                            Baca Selengkapnya <ArrowRight className="ml-2 h-4 w-4" />
                          </Link>
                        </Button>
                      </CardFooter>
                    </Card>
                  </motion.div>
                ))
              )}
            </div>
            <motion.div {...fadeInProps} transition={fadeInTransition} className="text-center mt-12">
              <Button asChild size="lg" variant="outline" className="border-brand-accent text-brand-accent hover:bg-brand-accent hover:text-brand-text transition-colors duration-300">
                <Link to="/blog">
                  <BookOpen className="mr-2 h-5 w-5" /> Lihat Semua Artikel
                </Link>
              </Button>
            </motion.div>
          </div>
        </section>
        {/* Gallery Preview - Masonry */}
        <section className="py-20 md:py-28 bg-gradient-to-b from-brand-background to-brand-surface/45" aria-labelledby="gallery-heading">
          <div className="w-full px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48">
            <motion.div {...fadeInProps} transition={fadeInTransition} className="text-center mb-10">
              <SectionHeading id="gallery-heading" center>Galeri Kegiatan</SectionHeading>
              <p className="mt-4 text-lg text-brand-text-muted max-w-2xl mx-auto">
                Momen-momen berharga dari berbagai upacara dan kegiatan di pura kami.
              </p>
            </motion.div>

            <div aria-busy={isGalleryLoading} aria-live="polite">
              {isGalleryLoading ? (
                <div className="grid grid-cols-2 md:grid-cols-12 gap-3 md:gap-4 md:[grid-auto-rows:90px] md:grid-flow-dense">
                  {HOME_GALLERY_MASONRY.map((layout, index) => (
                    <div
                      key={layout}
                      className={`relative overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm aspect-[16/10] md:aspect-auto ${index >= 6 ? 'hidden md:block' : ''} ${layout}`}
                      aria-hidden="true"
                    >
                      <Skeleton className="absolute inset-0" />
                      <span className="sr-only">Loading foto galeri {index + 1}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-12 gap-3 md:gap-4 md:[grid-auto-rows:90px] md:grid-flow-dense">
                  {masonryTiles.map((image, index) => (
                    <button
                      key={image.key}
                      type="button"
                      onClick={() => handleImageClick(index)}
                      aria-label={image.alt || `Lihat foto galeri ${index + 1}`}
                      className={`group relative overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2 aspect-[16/10] md:aspect-auto ${index >= 6 ? 'hidden md:block' : ''} ${HOME_GALLERY_MASONRY[index]}`}
                    >
                      <OptimizedImage
                        src={image.src}
                        alt={image.alt}
                        className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-[1.03]"
                        objectFit="cover"
                        width={1200}
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <motion.div {...fadeInProps} transition={fadeInTransition} className="text-center mt-12">
              <Button asChild size="lg" className="bg-brand-accent text-brand-text hover:bg-brand-accent-hover transition-colors duration-300">
                <Link to="/gallery">
                  <Camera className="mr-2 h-5 w-5" /> Jelajahi Galeri
                </Link>
              </Button>
            </motion.div>
          </div>
        </section>

        {/* Location Section */}
        <section className="py-20 md:py-28 bg-brand-surface-muted/55" aria-labelledby="location-heading">
          <div className="w-full px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48">
            <motion.div {...fadeInProps} transition={fadeInTransition} className="text-center mb-12">
              <SectionHeading id="location-heading" center>Lokasi & Informasi</SectionHeading>
              <p className="text-lg text-brand-text-muted max-w-2xl mx-auto">
                Temukan pura kami dan ketahui informasi penting sebelum berkunjung.
              </p>
            </motion.div>

            <div className="grid lg:grid-cols-2 gap-10 items-start lg:items-stretch">
              <motion.div {...fadeInProps} transition={fadeInTransition} className="h-full">
                <div className="rounded-xl overflow-hidden border border-stone-200 shadow-elegant bg-brand-surface h-full">
                  <div className="relative aspect-[16/10] w-full lg:aspect-auto lg:h-full lg:min-h-[420px]">
                    <iframe
                      title="Peta Lokasi Pura Ngesti Dharma"
                      src={GOOGLE_MAPS_EMBED_URL}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      className="absolute inset-0 h-full w-full"
                    />
                  </div>
                </div>
              </motion.div>

              <motion.div {...fadeInProps} transition={{ ...fadeInTransition, delay: 0.1 }} className="h-full">
                <div className="bg-brand-surface rounded-xl border border-stone-200 shadow-elegant p-6 md:p-8 h-full flex flex-col">
                  <div className="space-y-8">
                    <div>
                      <h3 className="text-2xl font-display text-brand-text mb-3">Alamat</h3>
                      <div className="flex gap-3 text-brand-text-muted">
                        <MapPin className="h-5 w-5 text-brand-accent mt-1 flex-shrink-0" />
                        <p>
                          Pura Ngesti Dharma, Dusun Sumberjo, Desa Jambewangi, Kec. Sempu, Kab. Banyuwangi
                        </p>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-2xl font-display text-brand-text mb-4">Etika Berkunjung</h3>
                      <div className="grid sm:grid-cols-2 gap-3 text-brand-text-muted">
                        {[
                          'Berpakaian sopan',
                          'Menjaga kesucian',
                          'Menjaga kebersihan',
                          'Menghormati upacara',
                        ].map((item) => (
                          <div key={item} className="flex items-center gap-3">
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand-accent/15">
                              <Check className="h-4 w-4 text-brand-accent" />
                            </span>
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-auto pt-8">
                    <Button asChild size="lg" className="bg-brand-accent text-brand-text hover:bg-brand-accent-hover transition-colors rounded-full px-7">
                      <a href={GOOGLE_MAPS_URL} target="_blank" rel="noopener noreferrer">
                        Buka Rute di Google Maps
                      </a>
                    </Button>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>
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
