import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { api } from '@/lib/api-client';
import { AuthorCard } from '@/components/blog/AuthorCard';
import { SocialShare } from '@/components/blog/SocialShare';
import { ArticleNavigation } from '@/components/blog/ArticleNavigation';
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
          api<Article[]>('/api/articles'),
        ]);
        setArticle(data);
        setAllArticles(allArticlesData);
      } catch (err) {
        setError("Artikel tidak ditemukan.");
        console.error("Failed to fetch article:", err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchArticle();
  }, [slug]);

  const getRelatedArticles = (currentArticle: Article, allArticles: Article[]) => {
    return allArticles
      .filter(a => a.slug !== currentArticle.slug)
      .sort(() => Math.random() - 0.5)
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
    if (!article) {
      return (
        <div className="text-center">
          <h1 className="text-4xl font-display mb-4">Artikel Tidak Ditemukan</h1>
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
    const relatedArticles = getRelatedArticles(article, allArticles);

    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.7 }}
      >
        <div className="bg-gradient-to-b from-gray-900 to-gray-800 relative">
          <img 
            src={article.imageUrl} 
            alt={article.title} 
            className="w-full h-96 object-cover opacity-40 absolute inset-0"
          />
          <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <Button asChild variant="ghost" className="mb-6 text-white hover:text-gray-200">
              <Link to="/blog" className="flex items-center">
                <ArrowLeft className="mr-2 h-4 w-4" /> Kembali ke Blog
              </Link>
            </Button>
            <h1 className="text-4xl md:text-5xl font-display text-white font-bold mb-4 leading-tight">{article.title}</h1>
            <p className="text-gray-300 text-lg">{article.excerpt}</p>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2">
              <AuthorCard author={article.author} date={article.date} />
              
              <div className="mb-12 p-4 bg-gray-50 rounded-lg border border-gray-200">
                <SocialShare title={article.title} />
              </div>

              <div
                className="prose lg:prose-lg max-w-none text-gray-700 leading-relaxed space-y-6"
                dangerouslySetInnerHTML={{ __html: article.content }}
              />

              <ArticleNavigation previousArticle={adjacentArticles.previous} nextArticle={adjacentArticles.next} />
            </div>

            <aside className="lg:col-span-1">
              <div className="space-y-6 sticky top-24">
                {relatedArticles.length > 0 && (
                  <Card className="border border-gray-200">
                    <CardHeader>
                      <CardTitle className="text-lg font-display">Baca Juga</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {relatedArticles.map((relArticle) => (
                        <Link key={relArticle.slug} to={`/blog/${relArticle.slug}`} className="block group">
                          <div className="flex gap-3">
                            <img 
                              src={relArticle.imageUrl} 
                              alt={relArticle.title}
                              className="w-20 h-20 object-cover rounded group-hover:opacity-75 transition-opacity"
                            />
                            <div className="flex-1 min-w-0">
                              <h4 className="font-display font-semibold text-sm mb-1 group-hover:text-brand-accent transition-colors line-clamp-2">
                                {relArticle.title}
                              </h4>
                              <p className="text-xs text-gray-500">{relArticle.author}</p>
                            </div>
                          </div>
                        </Link>
                      ))}
                    </CardContent>
                  </Card>
                )}

                <Card className="border border-gray-200">
                  <CardHeader>
                    <CardTitle className="text-lg font-display">Share</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex gap-2 flex-wrap">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => window.open(`https://www.facebook.com/sharer/sharer.php?u=${window.location.href}`, '_blank')}
                        className="text-blue-600 border-blue-200 hover:bg-blue-50"
                      >
                        FB
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => window.open(`https://twitter.com/intent/tweet?url=${window.location.href}`, '_blank')}
                        className="text-blue-400 border-blue-200 hover:bg-blue-50"
                      >
                        𝕏
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => window.open(`https://wa.me/?text=${article.title}%20${window.location.href}`, '_blank')}
                        className="text-green-600 border-green-200 hover:bg-green-50"
                      >
                        WA
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border border-gray-200 bg-gradient-to-br from-brand-accent/10 to-yellow-200/10">
                  <CardHeader>
                    <CardTitle className="text-lg font-display">About Pura</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-gray-600 mb-4">
                      Pura Ngesti Dharma adalah tempat suci yang menjadi sanctuary spiritual bagi community kami.
                    </p>
                    <Button asChild variant="outline" className="w-full">
                      <Link to="/about">Learn More</Link>
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </aside>
          </div>
        </div>

        <style>{`
          .prose h2 {
            font-family: 'Playfair Display', serif;
            font-size: 2rem;
            line-height: 2.25rem;
            margin-top: 2rem;
            margin-bottom: 1.25rem;
            color: #222222;
            font-weight: 700;
          }
          .prose h3 {
            font-size: 1.5rem;
            line-height: 1.75rem;
            margin-top: 1.5rem;
            margin-bottom: 1rem;
            color: #333333;
            font-weight: 600;
          }
          .prose p {
            font-size: 1.0625rem;
            line-height: 1.8;
            color: #4a4a4a;
            margin-bottom: 1.25rem;
          }
          .prose ul, .prose ol {
            margin-left: 1.5rem;
            margin-bottom: 1.25rem;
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
          }
          .prose pre code {
            background-color: transparent;
            color: inherit;
            padding: 0;
          }
        `}</style>
      </motion.div>
    );
  };
  return (
    <div className="bg-brand-background font-sans">
      <SiteHeader />
      <main className="py-20 md:py-28">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          {renderContent()}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}