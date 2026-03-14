import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search, ArrowRight } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { OptimizedImage } from '@/components/OptimizedImage';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import type { Article, ArticleListResponse } from '@shared/types';
import { cn } from '@/lib/utils';

// Static categories based on the design request
const STATIC_CATEGORIES = [
  "Semua",
  "Kegiatan Umat",
  "Budaya & Sejarah",
  "Renungan",
  "Pembangunan"
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { y: 20, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: {
      duration: 0.5,
      ease: "easeOut" as const,
    },
  },
};

const formatDate = (dateStr: string) => {
  const date = new Date(dateStr);
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
};

export function BlogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(searchParams.get('search') || '');
  const [page, setPage] = useState(1);
  const [articles, setArticles] = useState<Article[]>([]);

  const selectedCategory = searchParams.get('category') || 'Semua';

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  // Debounce search to avoid frequent query-key changes
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [searchInput]);

  const activeCategory = selectedCategory !== 'Semua' ? selectedCategory : undefined;
  const filterKey = `${debouncedSearch}::${activeCategory ?? ''}`;

  const {
    data: pageData,
    isPending,
    isFetching,
  } = useQuery({
    queryKey: queryKeys.articles.list({
      search: debouncedSearch || undefined,
      category: activeCategory,
      page,
      limit: 12,
    }),
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '12');
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (activeCategory) params.set('category', activeCategory);

      return api<ArticleListResponse>(`/api/v1/articles?${params.toString()}`);
    },
    staleTime: 2 * 60 * 1000,
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    void filterKey;
    setPage(1);
    setArticles([]);
  }, [filterKey]);

  useEffect(() => {
    if (!pageData) return;

    setArticles((prev) => {
      if (page === 1) {
        return pageData.items || [];
      }

      const nextItems = pageData.items || [];
      const seen = new Set(prev.map((item) => item.slug));
      const uniqueNext = nextItems.filter((item) => !seen.has(item.slug));
      return [...prev, ...uniqueNext];
    });
  }, [pageData, page]);

  const handleCategoryClick = (category: string) => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    setPage(1);
    const newParams = new URLSearchParams(searchParams);
    if (category === 'Semua') {
      newParams.delete('category');
    } else {
      newParams.set('category', category);
    }
    setSearchParams(newParams);
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchInput(value);
    setPage(1);
    const newParams = new URLSearchParams(searchParams);
    if (value) {
      newParams.set('search', value);
    } else {
      newParams.delete('search');
    }
    setSearchParams(newParams);
  };

  // Split articles into featured and grid
  const { featuredArticle, gridArticles } = useMemo(() => {
    if (articles.length === 0) return { featuredArticle: null, gridArticles: [] };
    return {
      featuredArticle: articles[0],
      gridArticles: articles.slice(1)
    };
  }, [articles]);

  return (
    <div className="bg-brand-background min-h-screen font-sans text-brand-text">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>
      <SiteHeader />

      <main id="main-content">
        {/* Hero Section */}
        <section className="relative bg-[#2C2420] text-brand-background overflow-hidden min-h-[240px] sm:min-h-[330px] md:min-h-[430px] flex items-center">
          {/* Background Image Layer */}
          <div className="absolute inset-0 z-0">
            <OptimizedImage
              src="https://img.ngesti-dharma.com/body/header_blog.webp"
              alt="Blog Header Background"
              width={1920}
              height={1080}
              className="w-full h-full"
              style={{
                objectPosition: 'right 61%',
                width: '100%',
                height: '100%'
              }}
            />
          </div>
          <div className="absolute inset-0 z-0 bg-gradient-to-r from-black/55 via-black/28 to-black/10" />
          <div className="absolute inset-0 z-0 bg-gradient-to-t from-black/35 via-transparent to-black/10" />

          <div className="w-full px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48 relative z-10 grid md:grid-cols-2 gap-6 sm:gap-8 items-center h-full">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6 }}
              className="space-y-3 sm:space-y-4 max-w-lg py-8 sm:py-10 md:py-12"
            >
              <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-display font-bold tracking-tight text-white drop-shadow-sm lg:whitespace-nowrap">
                Warta & Pengetahuan
              </h1>
              <p className="text-base sm:text-lg md:text-xl lg:text-2xl text-stone-200 font-light drop-shadow-sm leading-relaxed max-w-md">
                Kabar kegiatan umat, artikel budaya, dan filosofi dari Pura Ngesti Dharma.
              </p>
            </motion.div>

            {/* Empty right column to show the image clearly */}
            <div className="hidden md:block"></div>
          </div>

          {/* Subtle texture overlay */}
          <div className="absolute inset-0 bg-[url('/noise.png')] opacity-5 pointer-events-none mix-blend-overlay"></div>
        </section>

        <div className="w-full px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48 py-8 sm:py-10 md:py-12">
          {/* Search & Filter Bar */}
          <div className="flex flex-col lg:flex-row gap-4 sm:gap-6 mb-8 sm:mb-10 md:mb-12 items-center justify-between rounded-2xl border border-stone-200/70 bg-brand-surface/75 p-4 sm:p-5 shadow-soft">
            {/* Search */}
            <div className="relative w-full lg:w-80 flex-shrink-0">
              <label htmlFor="blog-search" className="sr-only">
                Cari artikel
              </label>
              <div className="relative">
                <Search className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-brand-text-muted" />
                <input
                  id="blog-search"
                  name="search"
                  type="text"
                  autoComplete="off"
                  aria-label="Cari artikel"
                  placeholder="Cari artikel…"
                  value={searchInput}
                  onChange={handleSearchChange}
                  className="w-full pl-10 sm:pl-12 pr-3 sm:pr-4 py-2.5 sm:py-3 bg-brand-surface rounded-full border border-stone-200/80 focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-transparent transition-shadow shadow-soft text-sm min-h-[44px]"
                />
              </div>
            </div>

            {/* Categories */}
            <div className="flex items-center gap-2 overflow-x-auto w-full pb-1 lg:pb-0 scrollbar-hide snap-x snap-mandatory scroll-smooth px-1">
              {STATIC_CATEGORIES.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => handleCategoryClick(category)}
                  className={cn(
                    "px-4 sm:px-6 py-2.5 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap transition-[background-color,color,box-shadow,transform] duration-200 min-h-[44px] flex items-center justify-center snap-start flex-shrink-0",
                    selectedCategory === category
                      ? 'bg-brand-accent text-brand-text shadow-soft transform scale-[1.03]'
                      : 'bg-brand-surface-muted text-brand-text-muted hover:bg-brand-surface hover:text-brand-text'
                  )}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>

          {/* Content Area */}
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="space-y-10 sm:space-y-12"
          >
            {isPending && page === 1 ? (
              <div className="space-y-6 sm:space-y-8">
                <Skeleton className="w-full h-[350px] sm:h-[400px] rounded-2xl sm:rounded-3xl" />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                  {[1, 2, 3].map(i => <Skeleton key={i} className="h-[400px] rounded-2xl sm:rounded-3xl" />)}
                </div>
              </div>
            ) : articles.length > 0 ? (
              <>
                {/* Featured Article */}
                {featuredArticle && (
                  <motion.article variants={itemVariants} className="bg-brand-surface rounded-2xl sm:rounded-3xl p-4 sm:p-5 md:p-6 shadow-soft hover:shadow-elegant transition-shadow border border-stone-200/70">
                    <div className="grid md:grid-cols-12 gap-4 sm:gap-6 md:gap-8 items-center">
                      <div className="md:col-span-7 relative overflow-hidden rounded-xl sm:rounded-2xl aspect-video md:aspect-[16/9] h-full">
                        <Link to={`/blog/${featuredArticle.slug}`}>
                          <OptimizedImage
                            src={featuredArticle.imageUrl}
                            alt={featuredArticle.title}
                            priority={true}
                            width={1600}
                            height={900}
                            objectFit="cover"
                            className="w-full h-full transition-transform duration-700 hover:scale-105"
                          />
                        </Link>
                      </div>
                      <div className="md:col-span-5 space-y-3 sm:space-y-4 pr-0 sm:pr-2 md:pr-4">
                        <div className="inline-block px-2.5 sm:px-3 py-1 bg-brand-surface-muted text-brand-text-muted text-[10px] sm:text-xs font-bold tracking-wider uppercase rounded-md whitespace-nowrap">
                          {featuredArticle.category || 'UMUM'}
                        </div>
                        <Link to={`/blog/${featuredArticle.slug}`}>
                          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold leading-tight hover:text-brand-accent transition-colors font-display">
                            {featuredArticle.title}
                          </h2>
                        </Link>
                        <p className="text-xs sm:text-sm text-brand-text-muted/80 font-medium">
                          {formatDate(featuredArticle.date)}
                        </p>
                        <p className="text-sm sm:text-base text-brand-text-muted leading-relaxed line-clamp-3">
                          {featuredArticle.excerpt}
                        </p>
                        <Link
                          to={`/blog/${featuredArticle.slug}`}
                          className="inline-flex items-center text-brand-accent font-bold text-xs sm:text-sm hover:underline mt-2 group min-h-[44px]"
                        >
                          Baca Selengkapnya
                          <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                        </Link>
                      </div>
                    </div>
                  </motion.article>
                )}

                {/* Grid Articles */}
                {gridArticles.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                    {gridArticles.map((article, index) => (
                      <motion.article
                        key={article.slug}
                        variants={itemVariants}
                        className="bg-brand-surface rounded-2xl sm:rounded-3xl overflow-hidden shadow-soft hover:shadow-elegant transition-[transform,box-shadow] duration-300 border border-stone-200/70 group flex flex-col hover:-translate-y-1"
                      >
                        <div className="relative aspect-[4/3] overflow-hidden">
                          {/* Index Badge */}
                          <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-10 w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center bg-brand-text text-brand-background font-bold rounded-lg text-xs sm:text-sm shadow-soft">
                            {index + 1}
                          </div>

                          <Link to={`/blog/${article.slug}`}>
                            <OptimizedImage
                              src={article.imageUrl}
                              alt={article.title}
                              priority={index < 3}
                              width={1200}
                              height={900}
                              objectFit="cover"
                              className="w-full h-full transition-transform duration-700 group-hover:scale-110"
                            />
                          </Link>
                        </div>

                        <div className="p-4 sm:p-5 md:p-6 flex flex-col flex-1">
                          <div className="mb-2 sm:mb-3">
                            <span className="inline-block px-2 py-1 bg-brand-surface-muted/70 text-brand-text-muted text-[10px] font-bold tracking-wider uppercase rounded whitespace-nowrap">
                              {article.category || 'UMUM'}
                            </span>
                          </div>

                          <Link to={`/blog/${article.slug}`} className="block mb-2 flex-1 min-h-[44px] flex items-start">
                              <h3 className="text-lg sm:text-xl font-bold leading-snug font-display group-hover:text-brand-accent transition-colors line-clamp-2">
                              {article.title}
                            </h3>
                          </Link>

                          <div className="text-[10px] sm:text-xs text-brand-text-muted/75 font-medium mb-2 sm:mb-3">
                            {formatDate(article.date)}
                          </div>

                          <p className="text-brand-text-muted text-xs sm:text-sm leading-relaxed line-clamp-3 mb-3 sm:mb-4">
                            {article.excerpt}
                          </p>

                          <Link
                            to={`/blog/${article.slug}`}
                            className="inline-flex items-center text-brand-accent font-bold text-xs hover:underline mt-auto min-h-[44px]"
                          >
                            Baca Selengkapnya
                            <ArrowRight className="ml-1 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                          </Link>
                        </div>
                      </motion.article>
                    ))}
                  </div>
                )}

                {/* Load More Button */}
                {pageData?.pagination && page < pageData.pagination.pages ? (
                  <div className="flex justify-center pt-6 sm:pt-8 pb-4">
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={() => setPage((prev) => prev + 1)}
                      disabled={isFetching}
                      className="rounded-full px-6 sm:px-8 py-3 border-brand-accent text-brand-text hover:bg-brand-accent hover:text-brand-text transition-colors font-medium text-sm sm:text-base min-h-[44px]"
                    >
                      {isFetching ? 'Memuat…' : 'Muat Lebih Banyak Artikel'}
                    </Button>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="text-center py-12 sm:py-16 md:py-20">
                <p className="text-base sm:text-lg md:text-xl text-brand-text-muted font-serif italic">Belum ada artikel yang ditemukan.</p>
              </div>
            )}
          </motion.div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
