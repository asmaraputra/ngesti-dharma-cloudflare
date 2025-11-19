import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Article } from '@shared/types';

interface ArticleNavigationProps {
  previousArticle?: Article;
  nextArticle?: Article;
}

export function ArticleNavigation({ previousArticle, nextArticle }: ArticleNavigationProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-12 pt-8 border-t border-gray-200">
      {previousArticle ? (
        <Button asChild variant="outline" className="justify-start h-auto p-4 text-left">
          <Link to={`/blog/${previousArticle.slug}`}>
            <ArrowLeft className="h-5 w-5 mr-3 flex-shrink-0" />
            <div>
              <p className="text-xs text-gray-500 mb-1">Previous Article</p>
              <p className="font-semibold text-sm">{previousArticle.title}</p>
            </div>
          </Link>
        </Button>
      ) : (
        <div />
      )}
      {nextArticle ? (
        <Button asChild variant="outline" className="justify-end h-auto p-4 text-right md:text-left">
          <Link to={`/blog/${nextArticle.slug}`}>
            <div>
              <p className="text-xs text-gray-500 mb-1">Next Article</p>
              <p className="font-semibold text-sm">{nextArticle.title}</p>
            </div>
            <ArrowRight className="h-5 w-5 ml-3 flex-shrink-0" />
          </Link>
        </Button>
      ) : (
        <div />
      )}
    </div>
  );
}
