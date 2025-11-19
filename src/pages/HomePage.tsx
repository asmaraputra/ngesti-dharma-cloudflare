import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, Transition } from 'framer-motion';
import { ArrowRight, BookOpen, Camera } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { OptimizedImage } from '@/components/OptimizedImage';
import { api } from '@/lib/api-client';
import type { Article, GalleryImage } from '@shared/types';
const heroImages = [
  'https://95454nc0q9.ufs.sh/f/mHSCutwSrhbBdL2M6t0TJkxtI38ovLn2e0ZcP5RbuFsmjKaY',
  'https://95454nc0q9.ufs.sh/f/mHSCutwSrhbB1PhEDR6Hk0YWmS6nvFpO7hQxg1L4bJcwslC9',
  'https://95454nc0q9.ufs.sh/f/mHSCutwSrhbBbgwUKvcXSqQ81Fg4Mz67GjUdcwZyDHNC5sux',
];
const fadeInTransition: Transition = { duration: 0.6, ease: "easeOut" };
const fadeInProps = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.3 },
};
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
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isFirstHeroLoad, setIsFirstHeroLoad] = useState(true);
  
  useEffect(() => {
    setIsFirstHeroLoad(false);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentImageIndex((prevIndex) => (prevIndex + 1) % heroImages.length);
    }, 7000); // Change image every 7 seconds
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const fetchContent = async () => {
      try {
        const [articlesData, galleryData] = await Promise.all([
          api<Article[]>('/api/articles'),
          api<GalleryImage[]>('/api/gallery'),
        ]);
        setArticles(articlesData.slice(0, 2));
        setGalleryPreview(galleryData.slice(0, 4));
      } catch (error) {
        console.error("Failed to fetch page content:", error);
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
      {/* Hero Section */}
      <section 
        id="hero" 
        className="relative h-[60vh] sm:h-[70vh] md:h-[80vh] min-h-[500px] md:min-h-[600px] flex items-center justify-center text-center text-white overflow-hidden"
        aria-label="Hero section"
      >
        <div className="absolute inset-0 bg-black/50 z-10"></div>
        <AnimatePresence mode="wait">
          <motion.div
            key={currentImageIndex}
            className="absolute inset-0"
            initial={{ 
              opacity: isFirstHeroLoad ? 1 : 0, 
              scale: isFirstHeroLoad ? 1 : 1.05 
            }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: isFirstHeroLoad ? 0 : 2, ease: 'easeInOut' }}
          >
            <OptimizedImage
              src={heroImages[currentImageIndex]}
              alt="Pura Ngesti Dharma"
              imageType="hero"
              quality={70}
              responsive={true}
              priority={true}
              className="absolute inset-0 w-full h-full"
              objectFit="cover"
            />
          </motion.div>
        </AnimatePresence>
        <div className="relative z-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.h1
            className="text-5xl md:text-7xl lg:text-8xl font-display font-bold mb-4"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            Selamat Datang di Pura Ngesti Dharma
          </motion.h1>
          <motion.p
            className="text-lg md:text-xl max-w-2xl mx-auto"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
          >
            Sebuah Oase Spiritual di Jantung Bali. Temukan kedamaian, pelajari tradisi, dan jadilah bagian dari komunitas kami.
          </motion.p>
        </div>
      </section>
      {/* About Section */}
      <main id="main-content">
      <section className="py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid md:grid-cols-2 gap-12 items-center">
          <motion.div {...fadeInProps} transition={fadeInTransition}>
            <OptimizedImage
              src="https://images.unsplash.com/photo-1547483238-f400e657b3c2?q=80&w=800&auto=format&fit=crop"
              alt="Upacara di Pura"
              imageType="card"
              quality={75}
              responsive={true}
              className="rounded-lg shadow-xl w-full h-auto aspect-[4/3]"
              objectFit="cover"
            />
          </motion.div>
          <motion.div {...fadeInProps} transition={fadeInTransition}>
            <h2 className="text-4xl md:text-5xl font-display text-brand-text mb-6">Tentang Pura Kami</h2>
            <p className="text-lg text-gray-600 mb-4 leading-relaxed">
              Pura Ngesti Dharma adalah tempat suci yang didedikasikan untuk pemujaan Ida Sang Hyang Widhi Wasa dalam berbagai manifestasi-Nya. Didirikan dengan semangat gotong royong, pura ini menjadi pusat kegiatan spiritual, budaya, dan sosial bagi masyarakat sekitar.
            </p>
            <p className="text-lg text-gray-600 mb-8 leading-relaxed">
              Kami berkomitmen untuk melestarikan ajaran Dharma dan tradisi adiluhung Bali, sambil membuka diri terhadap dunia untuk berbagi nilai-nilai universal tentang kedamaian dan keharmonisan.
            </p>
            <Button asChild size="lg" className="bg-brand-accent text-brand-text hover:bg-yellow-600 transition-colors duration-300 transform hover:scale-105">
              <Link to="/about">
                Pelajari Lebih Lanjut <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
          </motion.div>
        </div>
      </section>
      {/* Articles Preview */}
      <section className="py-20 md:py-28 bg-stone-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div {...fadeInProps} transition={fadeInTransition} className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl font-display text-brand-text mb-4">Artikel & Wawasan</h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Jelajahi tulisan-tulisan tentang filosofi, upacara, dan kehidupan spiritual di Pura Ngesti Dharma.
            </p>
          </motion.div>
          <div className="grid md:grid-cols-2 gap-8">
            {isLoading ? (
              <>
                <ArticleCardSkeleton />
                <ArticleCardSkeleton />
              </>
            ) : (
              articles.map((article, index) => (
                <motion.div key={article.slug} {...fadeInProps} transition={{ ...fadeInTransition, delay: index * 0.1 }}>
                  <Card className="overflow-hidden h-full flex flex-col group transition-all duration-300 hover:shadow-2xl hover:-translate-y-2">
                    <CardHeader className="p-0">
                      <OptimizedImage
                        src={article.imageUrl}
                        alt={article.title}
                        imageType="card"
                        quality={75}
                        responsive={true}
                        className="w-full h-64"
                        objectFit="cover"
                      />
                    </CardHeader>
                    <CardContent className="p-6 flex-grow">
                      <CardTitle className="text-2xl font-display mb-2 group-hover:text-brand-accent transition-colors">
                        <Link to={`/blog/${article.slug}`}>{article.title}</Link>
                      </CardTitle>
                      <p className="text-gray-600">{article.excerpt}</p>
                    </CardContent>
                    <CardFooter className="p-6 pt-0">
                      <Button asChild variant="link" className="p-0 text-brand-accent">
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
      {/* Gallery Preview */}
      <section className="py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div {...fadeInProps} transition={fadeInTransition} className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl font-display text-brand-text mb-4">Galeri Kegiatan</h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Momen-momen berharga dari berbagai upacara dan kegiatan di pura kami.
            </p>
          </motion.div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {isGalleryLoading ? (
               Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="w-full aspect-square rounded-lg" />
              ))
            ) : (
              galleryPreview.map((image, index) => (
                <motion.div
                  key={image.id}
                  {...fadeInProps}
                  transition={{ ...fadeInTransition, delay: index * 0.1 }}
                  className="overflow-hidden rounded-lg group"
                >
                  <OptimizedImage
                    src={image.src}
                    alt={image.alt}
                    imageType="thumbnail"
                    quality={75}
                    responsive={true}
                    className="w-full h-full aspect-square transition-transform duration-500 group-hover:scale-110"
                    objectFit="cover"
                  />
                </motion.div>
              ))
            )}
          </div>
          <motion.div {...fadeInProps} transition={fadeInTransition} className="text-center mt-12">
            <Button asChild size="lg" className="bg-brand-accent text-brand-text hover:bg-yellow-600 transition-colors duration-300 transform hover:scale-105">
              <Link to="/gallery">
                <Camera className="mr-2 h-5 w-5" /> Jelajahi Galeri
              </Link>
            </Button>
          </motion.div>
        </div>
      </section>
      </main>
      <SiteFooter />
    </div>
  );
}