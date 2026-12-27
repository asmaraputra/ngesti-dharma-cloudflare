import { memo, useMemo } from 'react';
import { OptimizedImage } from '@/components/OptimizedImage';
import { sanitizeContentHtml } from '@/lib/sanitize-content-html';

interface ArticlePreviewData {
  title: string;
  imageUrl: string;
  author: string;
  date: string;
  excerpt: string;
  content: string;
}

interface MobilePreviewProps {
  data: ArticlePreviewData;
  className?: string;
}

export const MobilePreview = memo(function MobilePreview({ data, className = '' }: MobilePreviewProps) {
  const sanitizedContent = useMemo(() => {
    if (!data.content) return '';
    const truncated = data.content.substring(0, 800) + (data.content.length > 800 ? '...' : '');
    return sanitizeContentHtml(truncated);
  }, [data.content]);

  const formattedDate = data.date
    ? new Date(data.date).toLocaleDateString('id-ID', { 
        day: 'numeric', 
        month: 'long', 
        year: 'numeric' 
      })
    : '';

  return (
    <div className={`flex flex-col items-center ${className}`}>
      {/* Label */}
      <div className="mb-4 text-center">
        <span className="text-xs font-medium text-brand-text-muted">
          Pratinjau Mobile
        </span>
      </div>

      {/* Phone Frame */}
      <div className="relative">
        {/* Outer frame with gradient border */}
        <div 
          className="relative rounded-[3rem] p-[3px]"
          style={{
            background: 'linear-gradient(145deg, #2a2a2a 0%, #1a1a1a 50%, #0a0a0a 100%)',
            boxShadow: `
              0 50px 100px -20px rgba(0, 0, 0, 0.5),
              0 30px 60px -15px rgba(0, 0, 0, 0.4),
              inset 0 1px 0 rgba(255, 255, 255, 0.1)
            `
          }}
        >
          {/* Inner bezel */}
          <div 
            className="relative rounded-[2.75rem] bg-black p-[10px]"
            style={{
              boxShadow: 'inset 0 0 20px rgba(0, 0, 0, 0.8)'
            }}
          >
            {/* Screen container */}
            <div 
              className="relative w-[280px] h-[580px] rounded-[2.25rem] overflow-hidden bg-brand-background"
              style={{
                boxShadow: 'inset 0 0 1px rgba(255, 255, 255, 0.2)'
              }}
            >
              {/* Dynamic Island */}
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20">
                <div 
                  className="w-[90px] h-[28px] bg-black rounded-full flex items-center justify-center gap-2"
                  style={{
                    boxShadow: '0 2px 10px rgba(0, 0, 0, 0.3)'
                  }}
                >
                  <div className="w-2 h-2 rounded-full bg-black/70 ring-1 ring-white/10" />
                  <div className="w-3 h-3 rounded-full bg-black ring-1 ring-white/10" />
                </div>
              </div>

              {/* Screen content with scale */}
              <div 
                className="absolute inset-0 origin-top overflow-y-auto scrollbar-hide"
                style={{
                  WebkitOverflowScrolling: 'touch'
                }}
              >
                {/* Status bar area spacer */}
                <div className="h-12" />

                {/* Article Preview Content */}
                <div className="px-4 pb-8">
                  {/* Back button mock */}
                  <div className="flex items-center gap-2 text-brand-text-muted text-xs mb-4">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                    <span>Kembali</span>
                  </div>

                  {/* Title */}
                  <h1 
                    className="font-display font-semibold text-lg leading-tight text-brand-text mb-3"
                    style={{ fontFamily: "'Montserrat', Arial, sans-serif" }}
                  >
                    {data.title || 'Judul Artikel'}
                  </h1>

                  {/* Author & Date */}
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-8 h-8 rounded-full bg-brand-primary flex items-center justify-center">
                      <span className="text-white text-xs font-medium">
                        {(data.author || 'A').charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-brand-text">
                        {data.author || 'Penulis'}
                      </p>
                      <p className="text-xs text-brand-text-muted">
                        {formattedDate || 'Tanggal'}
                      </p>
                    </div>
                  </div>

                  {/* Featured Image */}
                  {data.imageUrl ? (
                    <div className="relative w-full aspect-video rounded-lg overflow-hidden mb-4 bg-brand-surface-muted">
                      <OptimizedImage
                        src={data.imageUrl}
                        alt={data.title || 'Preview'}
                        className="w-full h-full"
                      />
                    </div>
                  ) : (
                    <div className="w-full aspect-video rounded-lg mb-4 bg-gradient-to-br from-brand-surface-muted to-brand-surface flex items-center justify-center">
                      <svg className="w-8 h-8 text-brand-text-muted/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                  )}

                  {/* Content Preview */}
                  {/* Mirror the published page's .prose rules (scaled down) so
                      rich content (blockquote, headings, lists) previews the way
                      it will actually render. */}
                  <style>{`
                    .mp-prose h2 { font-family: 'Montserrat', Arial, sans-serif; font-size: 1.05rem; font-weight: 700; color: var(--color-brand-text, #262626); margin: 0.75rem 0 0.35rem; }
                    .mp-prose h3 { font-family: 'Montserrat', Arial, sans-serif; font-size: 0.95rem; font-weight: 600; color: var(--color-brand-text, #262626); margin: 0.65rem 0 0.3rem; }
                    .mp-prose h4 { font-family: 'Montserrat', Arial, sans-serif; font-size: 0.85rem; font-weight: 600; color: var(--color-brand-text, #262626); margin: 0.6rem 0 0.25rem; }
                    .mp-prose p { font-family: 'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', Georgia, Cambria, 'Times New Roman', serif; margin-bottom: 0.6rem; }
                    .mp-prose ul { list-style-type: disc; margin-left: 1rem; margin-bottom: 0.6rem; }
                    .mp-prose ol { list-style-type: decimal; margin-left: 1rem; margin-bottom: 0.6rem; }
                    .mp-prose li { font-family: 'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', Georgia, Cambria, 'Times New Roman', serif; margin-bottom: 0.25rem; display: list-item; }
                    .mp-prose blockquote {
                      font-family: 'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', Georgia, Cambria, 'Times New Roman', serif;
                      border-left: 3px solid var(--color-brand-primary, #0A6160);
                      background-color: #F2F6F6;
                      border-radius: 0 0.35rem 0.35rem 0;
                      padding: 0.45rem 0.65rem;
                      margin: 0.75rem 0;
                      font-style: italic;
                      color: var(--color-brand-text-muted, #5F6969);
                    }
                    .mp-prose code { background: var(--color-brand-surface-muted, #E6EDED); padding: 0.1rem 0.25rem; border-radius: 0.25rem; font-size: 0.9em; }
                    .mp-prose pre { background: #134F4E; color: #FFFFFF; padding: 0.6rem; border-radius: 0.4rem; overflow-x: auto; margin-bottom: 0.75rem; }
                    .mp-prose pre code { background: transparent; color: inherit; padding: 0; }
                    .mp-prose img { border-radius: 0.4rem; margin: 0.5rem 0; }
                  `}</style>
                  <div 
                    className="mp-prose max-w-none text-brand-text"
                    style={{
                      fontSize: '12px',
                      lineHeight: '1.6'
                    }}
                  >
                    {data.content ? (
                      <div 
                        // biome-ignore lint/security/noDangerouslySetInnerHtml: Content is sanitized with DOMPurify before render
                        dangerouslySetInnerHTML={{ __html: sanitizedContent }} 
                      />
                    ) : data.excerpt ? (
                      <p className="text-brand-text-muted">{data.excerpt}</p>
                    ) : (
                      <div className="space-y-2">
                        <div className="h-3 bg-brand-surface-muted rounded w-full" />
                        <div className="h-3 bg-brand-surface-muted rounded w-5/6" />
                        <div className="h-3 bg-brand-surface-muted rounded w-4/6" />
                        <div className="h-3 bg-brand-surface-muted rounded w-full mt-4" />
                        <div className="h-3 bg-brand-surface-muted rounded w-3/4" />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Home indicator */}
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2">
                <div className="w-32 h-1 bg-black/20 rounded-full" />
              </div>
            </div>
          </div>
        </div>

        {/* Reflection effect */}
        <div 
          className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-48 h-8 rounded-full opacity-20"
          style={{
            background: 'radial-gradient(ellipse, rgba(0,0,0,0.3) 0%, transparent 70%)',
            filter: 'blur(4px)'
          }}
        />
      </div>

      {/* Device label */}
      <div className="mt-6 text-center">
        <span className="text-xs text-brand-text-muted">iPhone 15 Pro</span>
      </div>
    </div>
  );
});
