import {
	lazy,
	Suspense,
	useState,
	useEffect,
	useMemo,
	useRef,
	useCallback,
} from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Container } from "@/components/Container";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { OptimizedImage } from "@/components/OptimizedImage";
import { SEO } from "@/components/SEO";
import { JsonLd } from "@/components/JsonLd";
import { articleSchema, breadcrumbSchema } from "@/lib/structured-data";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
	useAdjacentArticles,
	useArticleDetail,
} from "@/lib/queries/articles";
import { transformContentImages } from "@/lib/transform-content-images";
import { AuthorCard } from "@/components/blog/AuthorCard";
import { ArticleNavigation } from "@/components/blog/ArticleNavigation";
import { ArticleShareActions } from "@/components/blog/ArticleShareActions";
import { CategoryBadge } from "@/components/blog/CategoryBadge";
import { ReadingProgressBar } from "@/components/blog/ReadingProgressBar";
import RelatedArticles from "@/components/blog/RelatedArticles";
import ArticleSidebar from "@/components/blog/ArticleSidebar";
import { estimateReadingMinutes } from "@/lib/reading-time";
import { sanitizeContentHtml } from "@/lib/sanitize-content-html";

const CommentSection = lazy(() =>
	import("@/components/blog/CommentSection").then((module) => ({
		default: module.CommentSection,
	})),
);

const ZoomLightbox = lazy(() => import("@/components/media/ZoomLightbox"));

const ArticlePageSkeleton = () => (
	<div>
		<Skeleton className="w-full h-96 rounded-lg mb-8" />
		<Container>
			<Skeleton className="h-10 w-1/4 mb-4" />
			<Skeleton className="h-12 md:h-16 w-full mb-4" />
			<Skeleton className="h-6 w-3/4 mb-8" />
			<div className="space-y-4 mb-12">
				<Skeleton className="h-6 w-full" />
				<Skeleton className="h-6 w-full" />
				<Skeleton className="h-6 w-5/6" />
			</div>
		</Container>
	</div>
);
export function ArticlePage() {
	const { slug } = useParams<{ slug: string }>();
	const [lightboxOpen, setLightboxOpen] = useState(false);
	const [lightboxIndex, setLightboxIndex] = useState(0);
	const [lightboxSlides, setLightboxSlides] = useState<
		{ src: string; alt?: string }[]
	>([]);
	const proseRef = useRef<HTMLDivElement>(null);

	const {
		data: article,
		isPending: isArticleLoading,
		isError: isArticleError,
	} = useArticleDetail(slug);

	// Prev/next adjacency + latest sidebar items come from a dedicated endpoint.
	// (Previously this fetched up to 100 article summaries just to compute
	// neighbours — wasteful as the list grows.)
	const { data: adjacent } = useAdjacentArticles(slug);

	const adjacentArticles = useMemo(
		() => ({ previous: adjacent?.previous, next: adjacent?.next }),
		[adjacent],
	);
	const latestArticles = useMemo(() => adjacent?.latest ?? [], [adjacent]);
	const errorMessage = isArticleError ? "Artikel tidak ditemukan." : null;

	// Sanitisasi konten sekali per artikel — bukan tiap render. Tanpa ini,
	// toggle lightbox menjalankan ulang regex transform + DOMPurify atas
	// seluruh konten artikel pada setiap buka/tutup.
	const sanitizedContent = useMemo(
		() =>
			article
				? sanitizeContentHtml(transformContentImages(article.content))
				: "",
		[article],
	);

	const readingMinutes = useMemo(
		() => (sanitizedContent ? estimateReadingMinutes(sanitizedContent) : undefined),
		[sanitizedContent],
	);

	const openLightbox = useCallback((src: string, alt?: string) => {
		setLightboxSlides([{ src, alt }]);
		setLightboxIndex(0);
		setLightboxOpen(true);
	}, []);

	// Scroll to top when article changes (fix mobile scroll position issue)
	useEffect(() => {
		if (!slug) return;
		window.scrollTo({ top: 0, behavior: "instant" });
	}, [slug]);

	// Note: Preloading is handled by OptimizedImage component with priority={true}
	// No manual preload needed here to avoid URL mismatch warnings

	// Add click handler to images in prose content
	useEffect(() => {
		if (!proseRef.current || isArticleLoading || !article) return;

		const images = Array.from(proseRef.current.querySelectorAll("img")).filter(
			(img) =>
				!img.closest(
					'a, button, [role="button"], [tabindex]:not([tabindex="-1"])',
				),
		);

		const activateImage = (img: HTMLImageElement) => {
			openLightbox(img.currentSrc || img.src, img.alt);
		};

		const handleImageClick = (e: Event) => {
			const img = e.currentTarget as HTMLImageElement;
			activateImage(img);
		};

		const handleImageKeyDown = (e: KeyboardEvent) => {
			if (e.key !== "Enter" && e.key !== " ") return;

			e.preventDefault();
			const img = e.currentTarget as HTMLImageElement;
			activateImage(img);
		};

		images.forEach((img) => {
			img.style.cursor = "zoom-in";
			img.tabIndex = 0;
			img.setAttribute("role", "button");
			img.dataset.lightboxInteractive = "true";
			if (!img.getAttribute("aria-label")) {
				img.dataset.lightboxAriaAdded = "true";
				img.setAttribute(
					"aria-label",
					img.alt ? `Buka gambar artikel: ${img.alt}` : "Buka gambar artikel",
				);
			}
			img.addEventListener("click", handleImageClick);
			img.addEventListener("keydown", handleImageKeyDown);
		});

		return () => {
			images.forEach((img) => {
				img.removeEventListener("click", handleImageClick);
				img.removeEventListener("keydown", handleImageKeyDown);
				img.style.cursor = "";
				if (img.dataset.lightboxInteractive === "true") {
					img.removeAttribute("role");
					img.removeAttribute("tabindex");
					delete img.dataset.lightboxInteractive;
				}
				if (img.dataset.lightboxAriaAdded === "true") {
					img.removeAttribute("aria-label");
					delete img.dataset.lightboxAriaAdded;
				}
			});
		};
	}, [article, isArticleLoading, openLightbox]);

	const renderContent = () => {
		if (isArticleLoading) {
			return <ArticlePageSkeleton />;
		}
		if (errorMessage || !article) {
			return (
				<div className="text-center">
					<h1 className="text-3xl font-display mb-4 sm:text-4xl">
						{errorMessage || "Artikel Tidak Ditemukan"}
					</h1>
					<p className="text-lg text-brand-text-muted mb-8">
						Maaf, kami tidak dapat menemukan artikel yang Anda cari.
					</p>
					<Button asChild>
						<Link to="/blog">
							<ArrowLeft className="mr-2 h-4 w-4" /> Kembali ke Blog
						</Link>
					</Button>
				</div>
			);
		}

		return (
			<div>
				<Container className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 pb-12">
					<div className="lg:col-span-8">
						{/* No current-page crumb: h1 already shows the title */}
						<Breadcrumb className="mb-4">
							<BreadcrumbList>
								<BreadcrumbItem>
									<BreadcrumbLink asChild>
										<Link to="/" className="inline-flex min-h-11 items-center">Beranda</Link>
									</BreadcrumbLink>
								</BreadcrumbItem>
								<BreadcrumbSeparator />
								<BreadcrumbItem>
									<BreadcrumbLink asChild>
										<Link to="/blog" className="inline-flex min-h-11 items-center">Blog</Link>
									</BreadcrumbLink>
								</BreadcrumbItem>
							</BreadcrumbList>
						</Breadcrumb>

						{article.category && (
							<div className="mb-3">
								<CategoryBadge
									category={article.category}
									interactive
									className="border border-brand-border bg-brand-tint shadow-none"
								/>
							</div>
						)}

						<h1 className="animate-hero-enter motion-reduce:animate-none motion-reduce:opacity-100 text-3xl sm:text-4xl md:text-5xl font-display font-semibold mb-6 leading-tight text-brand-text">
							{article.title}
						</h1>

						<div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
							<AuthorCard
								author={article.author}
								date={article.date}
								readingMinutes={readingMinutes}
							/>
							<ArticleShareActions title={article.title} slug={article.slug} />
						</div>

						<button
							type="button"
							className="cursor-zoom-in w-full h-64 sm:h-80 md:h-96 mb-8 rounded-lg overflow-hidden border border-brand-border shadow-soft"
							onClick={() => openLightbox(article.imageUrl, article.title)}
							aria-label="Buka gambar artikel"
						>
							<OptimizedImage
								src={article.imageUrl}
								alt={article.title}
								priority={true}
								width={1600}
								height={900}
								sizes="(max-width: 768px) 100vw, 768px"
								objectFit="cover"
								className="w-full h-full"
							/>
						</button>

						<div
							ref={proseRef}
							className="prose lg:prose-lg max-w-[68ch] text-brand-text leading-relaxed space-y-6 prose-img:rounded-lg"
							// biome-ignore lint/security/noDangerouslySetInnerHtml: Content is sanitized with DOMPurify before render
							dangerouslySetInnerHTML={{ __html: sanitizedContent }}
						/>

						<ArticleNavigation
							previousArticle={adjacentArticles.previous}
							nextArticle={adjacentArticles.next}
						/>

						{/* ponytail: sidebar (Artikel Terbaru / Tentang Pura) desktop-only */}
						<RelatedArticles slug={article.slug} />

						<Suspense
							fallback={
								<section
									className="mt-12 pt-8 border-t border-brand-accent/15"
									aria-hidden="true"
								>
									<Skeleton className="h-8 w-32 mb-6" />
									<Skeleton className="h-40 w-full rounded-lg" />
								</section>
							}
						>
							<CommentSection slug={article.slug} title={article.title} />
						</Suspense>
					</div>

					<aside
						className="hidden lg:block lg:col-span-4"
						aria-label="Article sidebar"
					>
						<div className="sticky top-24">
							<ArticleSidebar latestArticles={latestArticles} />
						</div>
					</aside>
				</Container>

				<style>{`
          /* Headings - consistent with editor */
          .prose h1 {
            font-family: 'Montserrat', Arial, sans-serif;
            font-size: 2.3rem;
            line-height: 2.75rem;
            margin-top: 2rem;
            margin-bottom: 1.5rem;
            color: var(--color-brand-text, #262626);
            font-weight: 800;
          }
          .prose h2 {
            font-family: 'Montserrat', Arial, sans-serif;
            font-size: 1.9rem;
            line-height: 2.25rem;
            margin-top: 2rem;
            margin-bottom: 1.25rem;
            color: var(--color-brand-text, #262626);
            font-weight: 700;
          }
          .prose h3 {
            font-size: 1.5rem;
            line-height: 1.75rem;
            margin-top: 1.5rem;
            margin-bottom: 1rem;
            color: var(--color-brand-text, #262626);
            font-weight: 600;
          }
          .prose h4 {
            font-size: 1.25rem;
            line-height: 1.5rem;
            margin-top: 1.25rem;
            margin-bottom: 0.75rem;
            color: var(--color-brand-text, #262626);
            font-weight: 600;
          }
          
          /* Paragraphs */
          .prose p {
            font-family: 'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', Georgia, Cambria, 'Times New Roman', serif;
            font-size: 1.125rem;
            line-height: 1.85;
            color: var(--color-brand-text, #262626);
            margin-bottom: 0.75rem;
          }
          .prose p:has(+ h2),
          .prose p:has(+ h3),
          .prose p:last-child {
            margin-bottom: 1.25rem;
          }
          .prose p:empty {
            margin-bottom: 1rem;
          }
          
          /* Lists - IMPORTANT: ensure numbering/bullets show correctly */
          .prose ul {
            list-style-type: disc;
            margin-left: 1.5rem;
            margin-bottom: 1.25rem;
            padding-left: 0.5rem;
          }
          .prose ol {
            list-style-type: decimal;
            margin-left: 1.5rem;
            margin-bottom: 1.25rem;
            padding-left: 0.5rem;
          }
          .prose li {
            font-family: 'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', Georgia, Cambria, 'Times New Roman', serif;
            font-size: 1.125rem;
            margin-bottom: 0.5rem;
            line-height: 1.85;
            color: var(--color-brand-text, #262626);
            display: list-item;
          }
          .prose li::marker {
            color: var(--color-brand-primary, #0A6160);
          }
          /* Nested lists */
          .prose ul ul, .prose ol ol, .prose ul ol, .prose ol ul {
            margin-top: 0.5rem;
            margin-bottom: 0.5rem;
          }
          
          /* Links */
          .prose a {
            color: var(--color-brand-saffron, #0A6160);
            text-decoration: underline;
            /* Long source URLs must wrap on mobile instead of overflowing */
            overflow-wrap: anywhere;
            word-break: break-word;
          }
          .prose a:hover {
            color: var(--color-brand-primary-hover, #134F4E);
          }
          
          /* Bold/Strong */
          .prose strong,
          .prose b {
            font-weight: 700 !important;
            color: var(--color-brand-text, #262626);
          }
          
          /* Italic/Emphasis */
          .prose em,
          .prose i {
            font-style: italic;
          }
          
          /* Underline */
          .prose u {
            text-decoration: underline;
          }
          
          /* Blockquote */
          .prose blockquote {
            font-family: 'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', Georgia, Cambria, 'Times New Roman', serif;
            border-left: 4px solid var(--color-brand-primary, #0A6160);
            background-color: #F2F6F6;
            border-radius: 0 0.5rem 0.5rem 0;
            padding: 0.9rem 1.15rem;
            margin-left: 0;
            margin-right: 0;
            margin-top: 1.5rem;
            margin-bottom: 1.5rem;
            font-style: italic;
            color: var(--color-brand-text-muted, #5F6969);
          }
          
          /* Code */
          .prose code {
            background-color: var(--color-brand-surface-muted, #E6EDED);
            padding: 0.25rem 0.5rem;
            border-radius: 0.25rem;
            font-size: 0.9em;
            color: var(--color-brand-saffron, #0A6160);
          }
          .prose pre {
            background-color: #134F4E;
            color: #FFFFFF;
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
          @media (max-width: 640px) {
            .prose h1 {
              font-size: 1.95rem;
              line-height: 2.3rem;
              margin-top: 1.5rem;
            }
            .prose h2 {
              font-size: 1.6rem;
              line-height: 2rem;
            }
            .prose p,
            .prose li {
              font-size: 1.0625rem;
              line-height: 1.8;
            }
          }
        `}</style>
			</div>
		);
	};
	return (
		<div className="bg-brand-background font-sans">
			{article && <ReadingProgressBar targetRef={proseRef} />}
			{article && (
				<>
					<SEO
						title={article.title}
						description={article.excerpt}
						canonical={`/blog/${article.slug}`}
						ogImage={article.imageUrl}
						ogImageAlt={article.title}
						ogType="article"
						articlePublishedTime={article.date}
						articleAuthor={article.author}
					/>
					<JsonLd
						data={[
							articleSchema({
								title: article.title,
								slug: article.slug,
								excerpt: article.excerpt,
								imageUrl: article.imageUrl,
								author: article.author,
								datePublished: article.date,
							}),
							breadcrumbSchema([
								{ name: "Beranda", path: "/" },
								{ name: "Blog", path: "/blog" },
								{ name: article.title, path: `/blog/${article.slug}` },
							]),
						]}
					/>
				</>
			)}
			<div className="pt-4 pb-12 md:pt-6 md:pb-16">
				{renderContent()}
			</div>

			{/* Lightbox */}
			{lightboxOpen ? (
				<Suspense fallback={null}>
					<ZoomLightbox
						open={lightboxOpen}
						index={lightboxIndex}
						close={() => setLightboxOpen(false)}
						slides={lightboxSlides}
						zoom={{
							maxZoomPixelRatio: 4,
							scrollToZoom: true,
						}}
						controller={{ closeOnBackdropClick: true }}
						styles={{
							container: { backgroundColor: "rgba(0, 0, 0, 0.9)" },
						}}
					/>
				</Suspense>
			) : null}
		</div>
	);
}
