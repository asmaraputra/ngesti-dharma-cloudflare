import { useEffect, useMemo, useRef, useState } from 'react';
import { DiscussionEmbed } from 'disqus-react';

interface CommentSectionProps {
  slug: string;
  title: string;
  url?: string;
}

const DISQUS_SHORTNAME = import.meta.env.VITE_DISQUS_SHORTNAME || 'ngesti-dharma';

export function CommentSection({ slug, title, url }: CommentSectionProps) {
  // PERF-H1: defer Disqus (and its ~100KB third-party script) until the comment
  // section is about to enter the viewport. One-shot: once observed, disconnect.
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (inView) return; // already mounted, nothing left to observe
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '300px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [inView]);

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
      {/* sentinel + container: ref attached so the observer can watch it */}
      <div
        ref={sentinelRef}
        className="rounded-lg p-4 disqus-container"
        style={{ colorScheme: 'light' }}
      >
        {inView && (
          <DiscussionEmbed shortname={DISQUS_SHORTNAME} config={disqusConfig} />
        )}
      </div>
    </section>
  );
}
