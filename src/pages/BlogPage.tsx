import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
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
        const data = await api<Article[]>('/api/articles');
        setArticles(data);
      } catch (error) {
        console.error("Failed to fetch articles:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchArticles();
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
            <h1 className="text-5xl md:text-6xl font-display text-brand-text mb-4">Blog Pura Ngesti Dharma</h1>
            <p className="text-lg text-gray-600 max-w-3xl mx-auto">
              Wawasan, cerita, dan pengumuman dari komunitas kami. Selami lebih dalam kekayaan tradisi dan spiritualitas Bali.
            </p>
          </motion.div>
          <motion.div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
          >
            {isLoading ? (
              Array.from({ length: 3 }).map((_, index) => (
                <ArticleCardSkeleton key={index} />
              ))
            ) : (
              articles.map((article) => (
                <motion.div key={article.slug} variants={itemVariants}>
                  <Card className="overflow-hidden h-full flex flex-col group transition-all duration-300 hover:shadow-2xl hover:-translate-y-2 bg-white">
                    <CardHeader className="p-0">
                      <Link to={`/blog/${article.slug}`}>
                        <img src={article.imageUrl} alt={article.title} className="w-full h-56 object-cover transition-transform duration-500 group-hover:scale-110" />
                      </Link>
                    </CardHeader>
                    <CardContent className="p-6 flex-grow">
                      <p className="text-sm text-gray-500 mb-2">{article.date} • {article.author}</p>
                      <CardTitle className="text-2xl font-display mb-2 group-hover:text-brand-accent transition-colors">
                        <Link to={`/blog/${article.slug}`}>{article.title}</Link>
                      </CardTitle>
                      <p className="text-gray-600 line-clamp-3">{article.excerpt}</p>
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
          </motion.div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}