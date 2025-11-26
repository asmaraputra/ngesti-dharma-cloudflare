import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { OptimizedImage } from '@/components/OptimizedImage';
import { api } from '@/lib/api-client';
import type { Article } from '@shared/types';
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
  const [articles, setArticles] = useState<Article[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  useEffect(() => {
    const fetchArticles = async () => {
      try {
        const data = await api<{ items: Article[]; pagination: any }>('/api/articles');
        setArticles(data.items || []);
      } catch {
        // Error handled silently
      } finally {
        setIsLoading(false);
      }
    };
    fetchArticles();
  }, []);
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
                                imageType="card"
                                quality={75}
                                responsive={true}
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
                <Card className="border border-gray-200">
                  <CardHeader>
                    <CardTitle className="text-lg font-display" id="search-heading">Search</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <label htmlFor="article-search" className="sr-only">Search articles</label>
                    <input 
                      id="article-search"
                      type="search" 
                      placeholder="Search articles..." 
                      aria-labelledby="search-heading"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-accent"
                    />
                  </CardContent>
                </Card>

                <Card className="border border-gray-200">
                  <CardHeader>
                    <CardTitle className="text-lg font-display">Categories</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <Button variant="outline" className="w-full justify-start text-sm">
                        Pengumuman
                      </Button>
                      <Button variant="outline" className="w-full justify-start text-sm">
                        Acara
                      </Button>
                      <Button variant="outline" className="w-full justify-start text-sm">
                        Tips & Wawasan
                      </Button>
                      <Button variant="outline" className="w-full justify-start text-sm">
                        Tradisi
                      </Button>
                    </div>
                  </CardContent>
                </Card>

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