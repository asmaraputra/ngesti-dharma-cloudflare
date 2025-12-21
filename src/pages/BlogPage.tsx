import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, ArrowRight } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { OptimizedImage } from '@/components/OptimizedImage';
import { api } from '@/lib/api-client';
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
  const [articles, setArticles] = useState<Article[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  
  const selectedCategory = searchParams.get('category') || 'Semua';

  // Fetch articles
  useEffect(() => {
    const fetchArticles = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        if (searchInput) params.set('search', searchInput);
        if (selectedCategory && selectedCategory !== 'Semua') params.set('category', selectedCategory);
        
        const queryString = params.toString();
        const url = queryString ? `/api/articles?${queryString}` : '/api/articles';
        const data = await api<ArticleListResponse>(url);
        setArticles(data.items || []);
      } catch {
        // Error handled silently
      } finally {
        setIsLoading(false);
      }
    };

    // Debounce search fetch
    const timeoutId = setTimeout(() => {
      fetchArticles();
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [searchInput, selectedCategory]);

  const handleCategoryClick = (category: string) => {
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
    <div className="bg-[#FFF9F0] min-h-screen font-sans text-[#4A3B32]">
      <SiteHeader />
      
      <main className="pt-20">
        {/* Hero Section */}
        <section className="relative bg-[#2C2420] text-[#FFF9F0] overflow-hidden min-h-[450px] flex items-center">
          {/* Background Image Layer */}
          <div className="absolute inset-0 z-0">
             <OptimizedImage
               src="https://img.ngesti-dharma.com/body/header_blog.webp"
               alt="Blog Header Background"
               className="w-full h-full"
               style={{ 
                 objectPosition: 'right 61%',
                 width: '100%',
                 height: '100%'
               }}
             />
          </div>

          <div className="container mx-auto px-4 md:px-6 relative z-10 grid md:grid-cols-2 gap-8 items-center h-full">
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6 }}
              className="space-y-4 max-w-lg py-12"
            >
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-display font-bold tracking-tight text-white drop-shadow-sm whitespace-nowrap">
                Warta & Pengetahuan
              </h1>
              <p className="text-xl md:text-2xl text-gray-200 font-light drop-shadow-sm leading-relaxed max-w-md">
                Kabar kegiatan umat, artikel budaya, dan filosofi dari Pura Ngesti Dharma.
              </p>
            </motion.div>
            
            {/* Empty right column to show the image clearly */}
            <div className="hidden md:block"></div>
          </div>
          
          {/* Subtle texture overlay */}
          <div className="absolute inset-0 bg-[url('/noise.png')] opacity-5 pointer-events-none mix-blend-overlay"></div>
        </section>

        <div className="container mx-auto px-4 md:px-6 py-12 max-w-7xl">
          {/* Search & Filter Bar */}
          <div className="flex flex-col lg:flex-row gap-6 mb-12 items-center justify-between">
            {/* Search */}
            <div className="relative w-full lg:w-80 flex-shrink-0">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input 
                  type="text" 
                  placeholder="Cari artikel..." 
                  value={searchInput}
                  onChange={handleSearchChange}
                  className="w-full pl-12 pr-4 py-3 bg-white rounded-full border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-transparent transition-shadow shadow-sm text-sm"
                />
              </div>
            </div>

            {/* Categories */}
            <div className="flex items-center gap-2 overflow-x-auto w-full pb-2 lg:pb-0 scrollbar-hide">
              {STATIC_CATEGORIES.map((category) => (
                <button
                  key={category}
                  onClick={() => handleCategoryClick(category)}
                  className={cn(
                    "px-6 py-2.5 rounded-full text-sm font-medium whitespace-nowrap transition-all duration-200",
                    selectedCategory === category
                      ? "bg-[#D4AF37] text-white shadow-md transform scale-105"
                      : "bg-[#F5E6D3] text-[#5C4D44] hover:bg-[#E8D5BC] hover:text-[#4A3B32]"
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
            className="space-y-12"
          >
            {isLoading ? (
              <div className="space-y-8">
                <Skeleton className="w-full h-[400px] rounded-3xl" />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  {[1, 2, 3].map(i => <Skeleton key={i} className="h-[400px] rounded-3xl" />)}
                </div>
              </div>
            ) : articles.length > 0 ? (
              <>
                {/* Featured Article */}
                {featuredArticle && (
                  <motion.article variants={itemVariants} className="bg-white rounded-3xl p-6 shadow-sm hover:shadow-md transition-shadow border border-[#E8D5BC]/30">
                    <div className="grid md:grid-cols-12 gap-8 items-center">
                      <div className="md:col-span-7 relative overflow-hidden rounded-2xl aspect-video md:aspect-[16/9] h-full">
                         <Link to={`/blog/${featuredArticle.slug}`}>
                            <OptimizedImage
                              src={featuredArticle.imageUrl}
                              alt={featuredArticle.title}
                              className="w-full h-full object-cover transition-transform duration-700 hover:scale-105"
                            />
                         </Link>
                      </div>
                      <div className="md:col-span-5 space-y-4 pr-4">
                        <div className="inline-block px-3 py-1 bg-[#F5E6D3] text-[#8B5E3C] text-xs font-bold tracking-wider uppercase rounded-md">
                          {featuredArticle.category || 'UMUM'}
                        </div>
                        <Link to={`/blog/${featuredArticle.slug}`}>
                          <h2 className="text-3xl md:text-4xl font-bold leading-tight hover:text-[#D4AF37] transition-colors font-display">
                            {featuredArticle.title}
                          </h2>
                        </Link>
                        <p className="text-sm text-gray-500 font-medium">
                          {formatDate(featuredArticle.date)}
                        </p>
                        <p className="text-gray-600 leading-relaxed line-clamp-3">
                          {featuredArticle.excerpt}
                        </p>
                        <Link 
                          to={`/blog/${featuredArticle.slug}`}
                          className="inline-flex items-center text-[#D4AF37] font-bold text-sm hover:underline mt-2 group"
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
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {gridArticles.map((article, index) => (
                      <motion.article 
                        key={article.slug}
                        variants={itemVariants}
                        className="bg-white rounded-3xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-300 border border-[#E8D5BC]/30 group flex flex-col"
                      >
                        <div className="relative aspect-[4/3] overflow-hidden">
                           {/* Index Badge */}
                           <div className="absolute top-4 left-4 z-10 w-8 h-8 flex items-center justify-center bg-[#4A3B32] text-white font-bold rounded-lg text-sm shadow-lg">
                             {index + 1}
                           </div>
                           
                           <Link to={`/blog/${article.slug}`}>
                            <OptimizedImage
                              src={article.imageUrl}
                              alt={article.title}
                              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                            />
                           </Link>
                        </div>
                        
                        <div className="p-6 flex flex-col flex-1">
                          <div className="mb-3">
                             <span className="inline-block px-2 py-1 bg-[#F5E6D3]/50 text-[#8B5E3C] text-[10px] font-bold tracking-wider uppercase rounded">
                               {article.category || 'UMUM'}
                             </span>
                          </div>
                          
                          <Link to={`/blog/${article.slug}`} className="block mb-2 flex-1">
                            <h3 className="text-xl font-bold leading-snug font-display group-hover:text-[#D4AF37] transition-colors line-clamp-2">
                              {article.title}
                            </h3>
                          </Link>
                          
                          <div className="text-xs text-gray-400 font-medium mb-3">
                            {formatDate(article.date)}
                          </div>
                          
                          <p className="text-gray-600 text-sm leading-relaxed line-clamp-3 mb-4">
                            {article.excerpt}
                          </p>
                          
                          <Link 
                            to={`/blog/${article.slug}`}
                            className="inline-flex items-center text-[#D4AF37] font-bold text-xs hover:underline mt-auto"
                          >
                            Baca Selengkapnya
                          </Link>
                        </div>
                      </motion.article>
                    ))}
                  </div>
                )}
                
                {/* Load More Button */}
                <div className="flex justify-center pt-8 pb-4">
                  <Button 
                    variant="outline" 
                    size="lg"
                    className="rounded-full px-8 border-[#D4AF37] text-[#8B5E3C] hover:bg-[#D4AF37] hover:text-white transition-all font-medium text-base"
                  >
                    Muat Lebih Banyak Artikel
                  </Button>
                </div>
              </>
            ) : (
              <div className="text-center py-20">
                <p className="text-xl text-gray-500 font-serif italic">Belum ada artikel yang ditemukan.</p>
              </div>
            )}
          </motion.div>
        </div>
      </main>
      
      <SiteFooter />
    </div>
  );
}
