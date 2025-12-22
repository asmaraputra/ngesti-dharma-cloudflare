import os

content = r'''import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { OptimizedImage } from '@/components/OptimizedImage';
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
  <div className="flex flex-col h-full">
    <Skeleton className="w-full aspect-[4/3] rounded-lg mb-4" />
    <Skeleton className="h-8 w-3/4 mb-2" />
    <Skeleton className="h-4 w-1/2" />
  </div>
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

  const hasActiveFilters = searchQuery || selectedCategory;
  const recentPosts = articles.slice(0, 5);

  return (
    <div className="bg-white min-h-screen font-sans text-gray-900">
      <a href="#main-content" className="skip-to-content sr-only focus:not-sr-only">
        Skip to main content
      </a>
      <SiteHeader />
      
      <main id="main-content" className="py-12 md:py-20">
        <div className="container mx-auto px-4 md:px-6 max-w-7xl">
          {/* Header */}
          <motion.div
            className="text-center mb-16"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
          >
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">Blog & Insight</h1>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Kumpulan artikel, berita, dan wawasan seputar kegiatan dan tradisi di Pura Ngesti Dharma.
            </p>
          </motion.div>
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            {/* Main Content Area */}
            <motion.div
              className="lg:col-span-8"
              variants={containerVariants}
              initial="hidden"
              animate="visible"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-12">
                {isLoading ? (
                  Array.from({ length: 4 }).map((_, index) => (
                    <ArticleCardSkeleton key={index} />
                  ))
                ) : articles.length === 0 ? (
                  <div className="col-span-full text-center py-12 bg-gray-50 rounded-lg">
                    <p className="text-gray-500 text-lg mb-4">
                      {hasActiveFilters 
                        ? 'Tidak ada artikel yang sesuai dengan filter.' 
                        : 'Belum ada artikel.'}
                    </p>
                    {hasActiveFilters && (
                      <Button variant="outline" onClick={() => setSearchParams({})}>
                        Hapus Filter
                      </Button>
                    )}
                  </div>
                ) : (
                  articles.map((article) => (
                    <motion.article key={article.slug} variants={itemVariants} className="group cursor-pointer">
                      <Link to={`/blog/${article.slug}`} className="block">
                        <div className="relative overflow-hidden rounded-xl mb-4 aspect-[4/3]">
                          <OptimizedImage
                            src={article.imageUrl} 
                            alt={article.title} 
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
                          />
                        </div>
                        <div className="space-y-2">
                          <h2 className="text-2xl font-bold leading-tight group-hover:text-brand-primary transition-colors">
                            {article.title}
                          </h2>
                          <div className="flex items-center text-sm text-gray-500 gap-2">
                            <time dateTime={article.date}>{formatDate(article.date)}</time>
                            {article.category && (
                              <>
                                <span>•</span>
                                <span className="uppercase tracking-wider text-xs font-semibold">{article.category}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </Link>
                    </motion.article>
                  ))
                )}
              </div>
            </motion.div>

            {/* Sidebar */}
            <aside className="lg:col-span-4 space-y-10">
              {/* Search Widget */}
              <div className="bg-gray-50 p-6 rounded-xl">
                <h3 className="text-lg font-bold mb-4">Cari Artikel</h3>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input 
                    type="search" 
                    placeholder="Ketik kata kunci..." 
                    value={searchInput}
                    onChange={(e) => handleSearch(e.target.value)}
                  
