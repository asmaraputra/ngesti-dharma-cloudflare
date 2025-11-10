import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Calendar, User } from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { articles } from '@/lib/mock-content';
import { Button } from '@/components/ui/button';
export function ArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const article = articles.find((a) => a.slug === slug);
  if (!article) {
    return (
      <div className="bg-brand-background font-sans">
        <SiteHeader />
        <main className="py-20 md:py-28 text-center">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <h1 className="text-4xl font-display mb-4">Artikel Tidak Ditemukan</h1>
            <p className="text-lg text-gray-600 mb-8">Maaf, kami tidak dapat menemukan artikel yang Anda cari.</p>
            <Button asChild>
              <Link to="/blog">
                <ArrowLeft className="mr-2 h-4 w-4" /> Kembali ke Blog
              </Link>
            </Button>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }
  return (
    <div className="bg-brand-background font-sans">
      <SiteHeader />
      <main className="py-20 md:py-28">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
          >
            <div className="mb-8">
              <Button asChild variant="ghost" className="mb-8">
                <Link to="/blog" className="text-brand-accent hover:text-yellow-600">
                  <ArrowLeft className="mr-2 h-4 w-4" /> Kembali ke Semua Artikel
                </Link>
              </Button>
              <h1 className="text-4xl md:text-6xl font-display text-brand-text font-bold mb-4 leading-tight">{article.title}</h1>
              <div className="flex items-center space-x-6 text-gray-500">
                <div className="flex items-center space-x-2">
                  <User className="h-5 w-5" />
                  <span>{article.author}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Calendar className="h-5 w-5" />
                  <span>{article.date}</span>
                </div>
              </div>
            </div>
            <img src={article.imageUrl} alt={article.title} className="w-full h-auto max-h-[500px] object-cover rounded-lg shadow-lg mb-12" />
            <div
              className="prose lg:prose-xl max-w-none text-gray-700 leading-relaxed space-y-6"
              dangerouslySetInnerHTML={{ __html: article.content }}
            />
             <style>{`
              .prose h2 {
                font-family: 'Playfair Display', serif;
                font-size: 2.25rem;
                line-height: 2.5rem;
                margin-top: 2.5rem;
                margin-bottom: 1.5rem;
                color: #222222;
              }
              .prose p {
                font-size: 1.125rem;
                line-height: 1.75rem;
                color: #4a4a4a;
              }
            `}</style>
          </motion.div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}