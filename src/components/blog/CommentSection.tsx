import { DiscussionEmbed } from 'disqus-react';

interface CommentSectionProps {
  slug: string;
  title: string;
  url?: string;
}

const DISQUS_SHORTNAME = import.meta.env.VITE_DISQUS_SHORTNAME || 'ngesti-dharma';

export function CommentSection({ slug, title, url }: CommentSectionProps) {
  const disqusConfig = {
    url: url || `https://ngesti-dharma.com/blog/${slug}`,
    identifier: slug,
    title: title,
    language: 'id',
    colorScheme: 'light', // Force light theme to fix input visibility
  };

  return (
    <section className="mt-12 pt-8 border-t border-gray-200 dark:border-gray-700">
      <h3 className="text-2xl font-display font-bold mb-6 text-gray-900 dark:text-gray-100">
        Komentar
      </h3>
      {/* Force light color-scheme to fix Disqus iframe input visibility in dark mode */}
      <div 
        className="bg-white rounded-lg p-4 disqus-container"
        style={{ colorScheme: 'light' }}
      >
        <DiscussionEmbed shortname={DISQUS_SHORTNAME} config={disqusConfig} />
      </div>
    </section>
  );
}
