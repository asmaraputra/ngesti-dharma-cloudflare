import { useMemo } from 'react';
import { DiscussionEmbed } from 'disqus-react';

interface CommentSectionProps {
  slug: string;
  title: string;
  url?: string;
}

const DISQUS_SHORTNAME = import.meta.env.VITE_DISQUS_SHORTNAME || 'ngesti-dharma';

export function CommentSection({ slug, title, url }: CommentSectionProps) {
  const disqusConfig = useMemo(
    () => ({
      url: url || `https://ngesti-dharma.com/blog/${slug}`,
      identifier: slug,
      title: title,
      language: 'id',
      colorScheme: 'light', // Force light theme to fix input visibility
    }),
    [slug, title, url],
  );

  return (
    <section className="mt-12 pt-8 border-t border-gray-200 dark:border-gray-700">
      <h3 className="text-2xl font-display font-bold mb-6 text-gray-900 dark:text-gray-100">
        Komentar
      </h3>
      {/* Disqus container - background inherited from parent */}
      <div 
        className="rounded-lg p-4 disqus-container"
        style={{ colorScheme: 'light' }}
      >
        <DiscussionEmbed shortname={DISQUS_SHORTNAME} config={disqusConfig} />
      </div>
    </section>
  );
}
