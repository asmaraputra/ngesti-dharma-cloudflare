import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { OptimizedImage } from '@/components/OptimizedImage';
import type { Article } from '@shared/types';

interface ArticleNavigationProps {
  previousArticle?: Article;
  nextArticle?: Article;
}

export function ArticleNavigation({ previousArticle, nextArticle }: ArticleNavigationProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 my-12 pt-8 border-t border-gray-200">
      {previousArticle ? (
        <Link 
          to={`/blog/${previousArticle.slug}`} 
          className="group border border-gray-200 rounded-lg overflow-hidden hover:border-brand-accent transition-colors"
        >
          <div className="flex items-center gap-4 p-4">
            <div className="flex-shrink-0">
              <ArrowLeft className="h-5 w-5 text-gray-500 group-hover:text-brand-accent transition-colors" />
            </div>
            <OptimizedImage 
              src={previousArticle.imageUrl} 
              alt={previousArticle.title}
              imageType="thumbnail"
              quality={75}
              responsive={true}
              className="w-20 h-20 rounded flex-shrink-0"
            />
            <div className="flex-1 min-w-0">
              <p className="text-xs text-gray-500 mb-1">Previous Article</p>
              <p className="font-semibold text-sm line-clamp-2 group-hover:text-brand-accent transition-colors">{previousArticle.title}</p>
            </div>
          </div>
        </Link>
      ) : (
        <div />
      )}
      {nextArticle ? (
        <Link 
          to={`/blog/${nextArticle.slug}`} 
          className="group border border-gray-200 rounded-lg overflow-hidden hover:border-brand-accent transition-colors"
        >
          <div className="flex items-center gap-4 p-4">
            <div className="flex-1 min-w-0">
              <p className="text-xs text-gray-500 mb-1">Next Article</p>
              <p className="font-semibold text-sm line-clamp-2 group-hover:text-brand-accent transition-colors">{nextArticle.title}</p>
            </div>
            <OptimizedImage 
              src={nextArticle.imageUrl} 
              alt={nextArticle.title}
              imageType="thumbnail"
              quality={75}
              responsive={true}
              className="w-20 h-20 rounded flex-shrink-0"
            />
            <div className="flex-shrink-0">
              <ArrowRight className="h-5 w-5 text-gray-500 group-hover:text-brand-accent transition-colors" />
            </div>
          </div>
        </Link>
      ) : (
        <div />
      )}
    </div>
  );
}
