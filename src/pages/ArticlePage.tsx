import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { OptimizedImage } from '@/components/OptimizedImage';
import { api } from '@/lib/api-client';
import { AuthorCard } from '@/components/blog/AuthorCard';
import { ArticleNavigation } from '@/components/blog/ArticleNavigation';
import { normalizeHtmlContent } from '@/lib/html-utils';
import type { Article } from '@shared/types';
const ArticlePageSkeleton = () => (
  <div>
    <Skeleton className="w-full h-96 rounded-lg mb-8" />
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
      <Skeleton className="h-10 w-1/4 mb-4" />
      <Skeleton className="h-12 md:h-16 w-full mb-4" />
      <Skeleton className="h-6 w-3/4 mb-8" />
      <div className="space-y-4 mb-12">
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-5/6" />
      </div>
    </div>
  </div>
);
export function ArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const [article, setArticle] = useState<Article | null>(null);
  const [allArticles, setAllArticles] = useState<Article[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const fetchArticle = async () => {
      if (!slug) return;
      setIsLoading(true);
      setError(null);
      try {
        const [data, allArticlesData] = await Promise.all([
          api<Article>(`/api/articles/${slug}`),
          api<{ items: Article[]; pagination: any }>('/api/articles'),
        ]);
        setArticle(data);
        setAllArticles(allArticlesData.items || []);
      } catch {
        setError("Artikel tidak ditemukan.");
      } finally {
        setIsLoading(false);
      }
    };
    fetchArticle();
  }, [slug]);

  const getLatestArticles = (currentArticle: Article, allArticles: Article[]) => {
    return allArticles
      .filter(a => a.slug !== currentArticle.slug)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 3);
  };

  const getTrendingArticles = (currentArticle: Article, allArticles: Article[]) => {
    // Sort by date as proxy for popularity until we have view counts
    return allArticles
      .filter(a => a.slug !== currentArticle.slug)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 3);
  };

  const getAdjacentArticles = (currentArticle: Article, allArticles: Article[]) => {
    const currentIndex = allArticles.findIndex(a => a.slug === currentArticle.slug);
    return {
      previous: currentIndex > 0 ? allArticles[currentIndex - 1] : undefined,
      next: currentIndex < allArticles.length - 1 ? allArticles[currentIndex + 1] : undefined,
    };
  };
  const renderContent = () => {
    if (isLoading) {
      return <ArticlePageSkeleton />;
    }
    if (error || !article) {
      return (
        <div className="text-center">
          <h1 className="text-4xl font-display mb-4">{error || 'Artikel Tidak Ditemukan'}</h1>
          <p className="text-lg text-gray-600 mb-8">Maaf, kami tidak dapat menemukan artikel yang Anda cari.</p>
          <Button asChild>
            <Link to="/blog">
              <ArrowLeft className="mr-2 h-4 w-4" /> Kembali ke Blog
            </Link>
          </Button>
        </div>
      );
    }

    const adjacentArticles = getAdjacentArticles(article, allArticles);
    const latestArticles = getLatestArticles(article, allArticles);
    const trendingArticles = getTrendingArticles(article, allArticles);

    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.7 }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 pt-4 pb-12">
          <div className="lg:col-span-8">
            <Button asChild variant="ghost" className="mb-6 text-gray-600 hover:text-gray-900 -ml-4">
              <Link to="/blog" className="flex items-center">
                <ArrowLeft className="mr-2 h-4 w-4" /> Kembali ke Blog
              </Link>
            </Button>

            <h1 className="text-4xl md:text-5xl font-display font-bold mb-6 leading-tight text-gray-900">{article.title}</h1>
            
            <AuthorCard author={article.author} date={article.date} />

            <OptimizedImage
              src={article.imageUrl} 
              alt={article.title} 
              imageType="full"
              quality={80}
              responsive={true}
              priority={true}
              className="w-full h-96 rounded-lg mb-8" 
            />

            <div
              className="prose lg:prose-lg max-w-none text-gray-700 leading-relaxed space-y-6"
              dangerouslySetInnerHTML={{ __html: normalizeHtmlContent(article.content) }}
            />

            <ArticleNavigation previousArticle={adjacentArticles.previous} nextArticle={adjacentArticles.next} />
          </div>

          <aside className="hidden lg:block lg:col-span-4" aria-label="Article sidebar">
            <div className="space-y-6 sticky top-24">
              {/* What's New */}
              {latestArticles.length > 0 && (
                <Card className="border border-gray-200">
                  <CardHeader>
                    <CardTitle className="text-lg font-display">What's New</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {latestArticles.map((article, index) => (
                      <Link key={article.slug} to={`/blog/${article.slug}`} className="block group">
                        <div className="flex gap-3">
                          <span className="text-2xl font-bold text-brand-accent flex-shrink-0 w-8">{index + 1}</span>
                          <div className="flex-1 min-w-0">
                            <h4 className="font-display font-semibold text-sm mb-1 group-hover:text-brand-accent transition-colors line-clamp-2">
                              {article.title}
                            </h4>
                            <p className="text-xs text-gray-500">{article.author}</p>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Trending */}
              {trendingArticles.length > 0 && (
                <Card className="border border-gray-200">
                  <CardHeader>
                    <CardTitle className="text-lg font-display">Trending</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {trendingArticles.map((article, index) => (
                      <Link key={article.slug} to={`/blog/${article.slug}`} className="block group">
                        <div className="flex gap-3">
                          <span className="text-2xl font-bold text-red-500 flex-shrink-0 w-8">{index + 1}</span>
                          <div className="flex-1 min-w-0">
                            <h4 className="font-display font-semibold text-sm mb-1 group-hover:text-brand-accent transition-colors line-clamp-2">
                              {article.title}
                            </h4>
                            <p className="text-xs text-gray-500">{article.author}</p>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Tentang Pura */}
              <Card className="border border-gray-200 bg-gradient-to-br from-brand-accent/10 to-yellow-200/10">
                <CardHeader>
                  <CardTitle className="text-lg font-display">Tentang Pura</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-gray-600 mb-4">
                    Pura Ngesti Dharma adalah tempat suci yang menjadi sanctuary spiritual bagi community kami.
                  </p>
                  <Button asChild variant="outline" className="w-full">
                    <Link to="/about">Selengkapnya</Link>
                  </Button>
                </CardContent>
              </Card>
            </div>
          </aside>
        </div>

        <style>{`
          .prose {
            white-space: normal;
          }
          .prose h2 {
            font-family: 'Playfair Display', serif;
            font-size: 2rem;
            line-height: 2.25rem;
            margin-top: 2rem;
            margin-bottom: 1.25rem;
            color: #222222;
            font-weight: 700;
          }
          .prose h2:first-child {
            margin-top: 0;
          }
          .prose h3 {
            font-size: 1.5rem;
            line-height: 1.75rem;
            margin-top: 1.5rem;
            margin-bottom: 1rem;
            color: #333333;
            font-weight: 600;
          }
          .prose h3:first-child {
            margin-top: 0;
          }
          .prose p {
            font-size: 1.0625rem;
            line-height: 1.8;
            color: #4a4a4a;
            margin-bottom: 1.25rem;
            margin-top: 0;
          }
          .prose p:empty {
            display: none;
          }
          .prose br + br {
            display: block;
            content: "";
            margin-top: 0.75rem;
          }
          .prose ul, .prose ol {
            margin-left: 1.5rem;
            margin-bottom: 1.25rem;
            margin-top: 0;
          }
          .prose li {
            margin-bottom: 0.5rem;
            line-height: 1.8;
          }
          .prose a {
            color: #d97706;
            text-decoration: underline;
          }
          .prose a:hover {
            color: #ca8a04;
          }
          .prose strong {
            font-weight: 700;
            color: #222222;
          }
          .prose blockquote {
            border-left: 4px solid #d97706;
            padding-left: 1rem;
            margin-left: 0;
            margin-right: 0;
            margin-top: 1.25rem;
            margin-bottom: 1.25rem;
            font-style: italic;
            color: #666666;
          }
          .prose code {
            background-color: #f3f4f6;
            padding: 0.25rem 0.5rem;
            border-radius: 0.25rem;
            font-size: 0.9em;
            color: #dc2626;
          }
          .prose pre {
            background-color: #1f2937;
            color: #f3f4f6;
            padding: 1rem;
            border-radius: 0.5rem;
            overflow-x: auto;
            margin-bottom: 1.25rem;
            margin-top: 0;
          }
          .prose pre code {
            background-color: transparent;
            color: inherit;
            padding: 0;
          }
          .prose img {
            max-width: 100%;
            height: auto;
            border-radius: 0.5rem;
            margin-top: 1.25rem;
            margin-bottom: 1.25rem;
          }
        `}</style>
      </motion.div>
    );
  };
  return (
    <div className="bg-brand-background font-sans">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>
      <SiteHeader />
      <main id="main-content" className="py-20 md:py-28">
        {renderContent()}
      </main>
      <SiteFooter />
    </div>
  );
}