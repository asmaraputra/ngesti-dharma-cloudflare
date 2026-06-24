import {
	lazy,
	Suspense,
	useState,
	useEffect,
	useRef,
	useCallback,
} from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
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
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { api } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";
import { transformContentImages } from "@/lib/transform-content-images";
import { AuthorCard } from "@/components/blog/AuthorCard";
import { ArticleNavigation } from "@/components/blog/ArticleNavigation";
import RelatedArticles from "@/components/blog/RelatedArticles";
import ArticleSidebar from "@/components/blog/ArticleSidebar";
import type { Article, ArticleListResponse } from "@shared/types";
import DOMPurify from "isomorphic-dompurify";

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
	} = useQuery({
		queryKey: queryKeys.articles.detail(slug || ""),
		queryFn: () => api<Article>(`/api/v1/articles/${slug}`),
		staleTime: 10 * 60 * 1000,
		enabled: Boolean(slug),
	});

	const { data: allArticlesResponse } = useQuery({
		queryKey: queryKeys.articles.list({ limit: 100 }),
		queryFn: () => api<ArticleListResponse>("/api/v1/articles?limit=100"),
		staleTime: 5 * 60 * 1000,
	});

	const allArticles = allArticlesResponse?.items || [];
	const errorMessage = isArticleError ? "Artikel tidak ditemukan." : null;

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

	const getLatestArticles = (
		currentArticle: Article,
		allArticles: Article[],
	) => {
		return allArticles
			.filter((a) => a.slug !== currentArticle.slug)
			.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
			.slice(0, 3);
	};

	const getTrendingArticles = (
		currentArticle: Article,
		allArticles: Article[],
	) => {
		// Sort by date as proxy for popularity until we have view counts
		return allArticles
			.filter((a) => a.slug !== currentArticle.slug)
			.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
			.slice(0, 3);
	};

	const getAdjacentArticles = (
		currentArticle: Article,
		allArticles: Article[],
	) => {
		const currentIndex = allArticles.findIndex(
			(a) => a.slug === currentArticle.slug,
		);
		return {
			previous: currentIndex > 0 ? allArticles[currentIndex - 1] : undefined,
			next:
				currentIndex < allArticles.length - 1
					? allArticles[currentIndex + 1]
					: undefined,
		};
	};
	const renderContent = () => {
		if (isArticleLoading) {
			return <ArticlePageSkeleton />;
		}
		if (errorMessage || !article) {
			return (
				<div className="text-center">
					<h1 className="text-4xl font-display mb-4">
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

		const adjacentArticles = getAdjacentArticles(article, allArticles);
		const latestArticles = getLatestArticles(article, allArticles);
		const trendingArticles = getTrendingArticles(article, allArticles);

		return (
			<motion.div
				initial={{ opacity: 0, y: 20 }}
				animate={{ opacity: 1, y: 0 }}
				transition={{ duration: 0.6, ease: 'easeOut' }}
			>
				<Container className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 pt-4 pb-12">
					<div className="lg:col-span-8">
						<Button
							asChild
							variant="ghost"
							className="mb-6 text-brand-text-muted hover:text-brand-text -ml-4"
						>
							<Link to="/blog" className="flex items-center">
								<ArrowLeft className="mr-2 h-4 w-4" /> Kembali ke Blog
							</Link>
						</Button>

						<Breadcrumb className="mb-4">
							<BreadcrumbList>
								<BreadcrumbItem>
									<BreadcrumbLink asChild>
										<Link to="/">Beranda</Link>
									</BreadcrumbLink>
								</BreadcrumbItem>
								<BreadcrumbSeparator />
								<BreadcrumbItem>
									<BreadcrumbLink asChild>
										<Link to="/blog">Blog</Link>
									</BreadcrumbLink>
								</BreadcrumbItem>
								<BreadcrumbSeparator />
								<BreadcrumbItem>
									<BreadcrumbPage className="line-clamp-1">
										{article.title}
									</BreadcrumbPage>
								</BreadcrumbItem>
							</BreadcrumbList>
						</Breadcrumb>

						<h1 className="text-3xl sm:text-4xl md:text-5xl font-display font-bold mb-6 leading-tight text-brand-text">
							{article.title}
						</h1>

						<AuthorCard author={article.author} date={article.date} />

						<button
							type="button"
							className="cursor-zoom-in w-full h-64 sm:h-80 md:h-96 mb-8 rounded-2xl overflow-hidden shadow-elegant"
							onClick={() => openLightbox(article.imageUrl, article.title)}
							aria-label="Buka gambar artikel"
						>
							<OptimizedImage
								src={article.imageUrl}
								alt={article.title}
								priority={true}
								width={1600}
								height={900}
								objectFit="cover"
								className="w-full h-full"
							/>
						</button>

						<div
							ref={proseRef}
							className="prose lg:prose-lg max-w-none text-brand-text-muted leading-relaxed space-y-6 prose-img:rounded-xl"
							// biome-ignore lint/security/noDangerouslySetInnerHtml: Content is sanitized with DOMPurify before render
							dangerouslySetInnerHTML={{
								__html: DOMPurify.sanitize(
									transformContentImages(article.content),
								),
							}}
						/>

						<ArticleNavigation
							previousArticle={adjacentArticles.previous}
							nextArticle={adjacentArticles.next}
						/>

						{/* Mobile/tablet sidebar — same content as the desktop
						    aside, rendered inline before RelatedArticles so users
						    on small screens still see What's New / Trending / About. */}
						<div className="lg:hidden mt-12">
							<ArticleSidebar
								latestArticles={latestArticles}
								trendingArticles={trendingArticles}
							/>
						</div>

						<RelatedArticles slug={article.slug} />

						<Suspense
							fallback={
								<section
									className="mt-12 pt-8 border-t border-gray-200 dark:border-gray-700"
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
							<ArticleSidebar
								latestArticles={latestArticles}
								trendingArticles={trendingArticles}
							/>
						</div>
					</aside>
				</Container>

				<style>{`
          /* Headings - consistent with editor */
          .prose h1 {
            font-family: 'Cormorant Garamond', serif;
            font-size: 2.3rem;
            line-height: 2.75rem;
            margin-top: 2rem;
            margin-bottom: 1.5rem;
            color: var(--color-brand-text, #231c15);
            font-weight: 800;
          }
          .prose h2 {
            font-family: 'Cormorant Garamond', serif;
            font-size: 1.9rem;
            line-height: 2.25rem;
            margin-top: 2rem;
            margin-bottom: 1.25rem;
            color: var(--color-brand-text, #2f261f);
            font-weight: 700;
          }
          .prose h3 {
            font-size: 1.5rem;
            line-height: 1.75rem;
            margin-top: 1.5rem;
            margin-bottom: 1rem;
            color: var(--color-brand-text, #3b3027);
            font-weight: 600;
          }
          .prose h4 {
            font-size: 1.25rem;
            line-height: 1.5rem;
            margin-top: 1.25rem;
            margin-bottom: 0.75rem;
            color: var(--color-brand-text, #4a3d31);
            font-weight: 600;
          }
          
          /* Paragraphs */
          .prose p {
            font-size: 1.0625rem;
            line-height: 1.8;
            color: var(--color-brand-text-muted, #65574b);
            margin-bottom: 0.5rem;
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
            margin-bottom: 0.5rem;
            line-height: 1.8;
            display: list-item;
          }
          .prose li::marker {
            color: var(--color-brand-text-muted, #8b7c6e);
          }
          /* Nested lists */
          .prose ul ul, .prose ol ol, .prose ul ol, .prose ol ul {
            margin-top: 0.5rem;
            margin-bottom: 0.5rem;
          }
          
          /* Links */
          .prose a {
            color: var(--color-brand-saffron, #b88a1f);
            text-decoration: underline;
          }
          .prose a:hover {
            color: var(--color-brand-saffron, #9b7317);
          }
          
          /* Bold/Strong */
          .prose strong,
          .prose b {
            font-weight: 700 !important;
            color: var(--color-brand-text, #2f261f);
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
            border-left: 4px solid var(--color-brand-saffron, #b88a1f);
            padding-left: 1rem;
            margin-left: 0;
            margin-right: 0;
            margin-top: 1.25rem;
            margin-bottom: 1.25rem;
            font-style: italic;
            color: var(--color-brand-text-muted, #7b6c5f);
          }
          
          /* Code */
          .prose code {
            background-color: var(--color-brand-surface-muted, #f4ecdc);
            padding: 0.25rem 0.5rem;
            border-radius: 0.25rem;
            font-size: 0.9em;
            color: var(--color-brand-saffron, #8a5a14);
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
              font-size: 1rem;
              line-height: 1.75;
            }
          }
        `}</style>
			</motion.div>
		);
	};
	return (
		<div className="bg-brand-background font-sans">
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
			<div className="py-12 md:py-16">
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
