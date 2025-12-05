import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Search, X } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { OptimizedImage } from '@/components/OptimizedImage';
import { HinduCalendarWidget, VisitorCounterWidget } from '@/components/widgets';
import { api } from '@/lib/api-client';
import type { Article, ArticleListResponse, Category } from '@shared/types';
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
  return date.toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' });
};
const ArticleCardSkeleton = () => (
  <Card className="overflow-hidden h-full flex flex-col bg-white">
    <Skeleton className="w-full h-56" />
    <CardContent className="p-6 flex-grow">
      <Skeleton className="h-4 w-1/2 mb-4" />
      <Skeleton className="h-8 w-full mb-2" />
      <Skeleton className="h-4 w-full mb-2" />
      <Skeleton className="h-4 w-full mb-2" />
      <Skeleton className="h-4 w-2/3" />
    </CardContent>
    <CardFooter className="p-6 pt-0">
      <Skeleton className="h-6 w-1/3" />
    </CardFooter>
  </Card>
);
export function BlogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  
  const selectedCategory = searchParams.get('category') || '';
  const searchQuery = searchParams.get('search') || '';

  // Fetch categories on mount
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const data = await api<Category[]>('/api/categories');
        setCategories(data || []);
      } catch {
        // Categories fetch failed silently
      }
    };
    fetchCategories();
  }, []);

  // Fetch articles when search or category changes
  useEffect(() => {
    const fetchArticles = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        if (searchQuery) params.set('search', searchQuery);
        if (selectedCategory) params.set('category', selectedCategory);
        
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
    fetchArticles();
  }, [searchQuery, selectedCategory]);

  // Debounced search handler
  const handleSearch = useCallback((value: string) => {
    setSearchInput(value);
    const timeout = setTimeout(() => {
      const newParams = new URLSearchParams(searchParams);
      if (value.trim()) {
        newParams.set('search', value.trim());
      } else {
        newParams.delete('search');
      }
      setSearchParams(newParams);
    }, 300);
    return () => clearTimeout(timeout);
  }, [searchParams, setSearchParams]);

  // Category filter handler
  const handleCategoryClick = (categoryName: string) => {
    const newParams = new URLSearchParams(searchParams);
    if (selectedCategory === categoryName) {
      newParams.delete('category');
    } else {
      newParams.set('category', categoryName);
    }
    setSearchParams(newParams);
  };

  // Clear all filters
  const clearFilters = () => {
    setSearchInput('');
    setSearchParams({});
  };

  const hasActiveFilters = searchQuery || selectedCategory;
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
            <h1 className="text-5xl md:text-6xl font-display text-brand-text mb-4">Blog Pura Ngesti Dharma</h1>
            <p className="text-lg text-gray-600 max-w-3xl mx-auto">
              Wawasan, cerita, dan pengumuman dari komunitas kami. Selami lebih dalam kekayaan tradisi dan spiritualitas Hindu.
            </p>
          </motion.div>
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <motion.div
              className="lg:col-span-2"
              variants={containerVariants}
              initial="hidden"
              animate="visible"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {isLoading ? (
                  Array.from({ length: 4 }).map((_, index) => (
                    <ArticleCardSkeleton key={index} />
                  ))
                ) : articles.length === 0 ? (
                  <div className="col-span-2 text-center py-12">
                    <p className="text-gray-500 text-lg mb-4">
                      {hasActiveFilters 
                        ? 'Tidak ada artikel yang sesuai dengan filter.' 
                        : 'Belum ada artikel.'}
                    </p>
                    {hasActiveFilters && (
                      <Button variant="outline" onClick={clearFilters}>
                        Hapus Filter
                      </Button>
                    )}
                  </div>
                ) : (
                  articles.map((article) => (
                    <motion.div key={article.slug} variants={itemVariants}>
                      <Card className="overflow-hidden h-full flex flex-col group transition-all duration-300 hover:shadow-lg border border-gray-200 bg-white">
                        <CardHeader className="p-0 relative">
                          <Link to={`/blog/${article.slug}`}>
                            <div className="relative overflow-hidden rounded-t-lg">
                              <OptimizedImage
                                src={article.imageUrl} 
                                alt={article.title} 
                                className="w-full h-48 transition-transform duration-500 group-hover:scale-105" 
                              />
                              <div className="absolute top-3 left-3 bg-black/60 text-white px-3 py-1 rounded text-xs font-medium backdrop-blur-sm">
                                {formatDate(article.date)}
                              </div>
                            </div>
                          </Link>
                        </CardHeader>
                        <CardContent className="p-4 flex-grow">
                          <CardTitle className="text-xl font-display mb-2 group-hover:text-brand-accent transition-colors">
                            <Link to={`/blog/${article.slug}`}>{article.title}</Link>
                          </CardTitle>
                          <p className="text-xs text-gray-500 mb-2">{article.author}</p>
                          <p className="text-sm text-gray-600 line-clamp-2">{article.excerpt}</p>
                        </CardContent>
                        <CardFooter className="p-4 pt-0">
                          <Button asChild variant="link" className="p-0 text-brand-accent text-sm">
                            <Link to={`/blog/${article.slug}`}>
                              Selengkapnya <ArrowRight className="ml-1 h-3 w-3" />
                            </Link>
                          </Button>
                        </CardFooter>
                      </Card>
                    </motion.div>
                  ))
                )}
              </div>
            </motion.div>

            <aside className="lg:col-span-1" aria-label="Blog sidebar">
              <div className="space-y-6 sticky top-24">
                {/* Search Widget */}
                <Card className="border border-gray-200">
                  <CardHeader>
                    <CardTitle className="text-lg font-display" id="search-heading">Search</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <label htmlFor="article-search" className="sr-only">Search articles</label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <input 
                        id="article-search"
                        type="search" 
                        placeholder="Cari artikel..." 
                        value={searchInput}
                        onChange={(e) => handleSearch(e.target.value)}
                        aria-labelledby="search-heading"
                        className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-accent"
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* Categories Widget */}
                <Card className="border border-gray-200">
                  <CardHeader>
                    <CardTitle className="text-lg font-display">Categories</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {categories.length > 0 ? (
                        categories.map((cat) => (
                          <Button 
                            key={cat.id}
                            variant={selectedCategory === cat.name ? "default" : "outline"} 
                            className="w-full justify-start text-sm"
                            onClick={() => handleCategoryClick(cat.name)}
                          >
                            {cat.name}
                          </Button>
                        ))
                      ) : (
                        <p className="text-sm text-gray-500">Belum ada kategori</p>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Active Filters */}
                {hasActiveFilters && (
                  <Card className="border border-gray-200 bg-brand-accent/5">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium flex items-center justify-between">
                        Filter Aktif
                        <Button variant="ghost" size="sm" onClick={clearFilters} className="h-6 px-2">
                          <X className="h-3 w-3 mr-1" /> Hapus
                        </Button>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="flex flex-wrap gap-2">
                        {searchQuery && (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-brand-accent/10 text-brand-accent">
                            Search: "{searchQuery}"
                          </span>
                        )}
                        {selectedCategory && (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-brand-accent/10 text-brand-accent">
                            {selectedCategory}
                          </span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Hindu Calendar Widget */}
                <HinduCalendarWidget />

                {/* Visitor Counter Widget */}
                <VisitorCounterWidget />

                {/* About Widget */}
                <Card className="border border-gray-200">
                  <CardHeader>
                    <CardTitle className="text-lg font-display">About</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-gray-600">
                      Pura Ngesti Dharma adalah tempat suci yang menjadi sanctuary bagi spiritual seekers dan pelestari tradisi Hindu di Banyuwangi.
                    </p>
                  </CardContent>
                </Card>
              </div>
            </aside>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}