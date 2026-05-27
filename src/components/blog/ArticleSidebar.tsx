import { memo } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Article } from "@shared/types";

interface ArticleSidebarProps {
	latestArticles: Article[];
	trendingArticles: Article[];
}

interface RankedListProps {
	title: string;
	articles: Article[];
}

function RankedList({ title, articles }: RankedListProps) {
	if (articles.length === 0) return null;
	return (
		<Card className="border border-stone-200/80 shadow-soft bg-brand-surface">
			<CardHeader>
				<CardTitle className="text-lg font-display">{title}</CardTitle>
			</CardHeader>
			<CardContent className="space-y-4">
				{articles.map((article, index) => (
					<Link
						key={article.slug}
						to={`/blog/${article.slug}`}
						className="block group"
					>
						<div className="flex gap-3">
							<span className="text-2xl font-bold text-brand-accent shrink-0 w-8">
								{index + 1}
							</span>
							<div className="flex-1 min-w-0">
								<h4 className="font-display font-semibold text-sm mb-1 group-hover:text-brand-accent transition-colors line-clamp-2">
									{article.title}
								</h4>
								<p className="text-xs text-brand-text-muted/80">
									{article.author}
								</p>
							</div>
						</div>
					</Link>
				))}
			</CardContent>
		</Card>
	);
}

function ArticleSidebar({
	latestArticles,
	trendingArticles,
}: ArticleSidebarProps) {
	return (
		<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4 sm:gap-6">
			<RankedList title="What's New" articles={latestArticles} />
			<RankedList title="Trending" articles={trendingArticles} />
			<Card className="border border-stone-200/80 bg-gradient-to-br from-brand-accent/12 to-brand-surface-muted shadow-soft sm:col-span-2 lg:col-span-1">
				<CardHeader>
					<CardTitle className="text-lg font-display">Tentang Pura</CardTitle>
				</CardHeader>
				<CardContent>
					<p className="text-sm text-brand-text-muted mb-4">
						Pura Ngesti Dharma adalah tempat suci yang menjadi sanctuary
						spiritual bagi komunitas kami.
					</p>
					<Button asChild variant="outline" className="w-full">
						<Link to="/about">Selengkapnya</Link>
					</Button>
				</CardContent>
			</Card>
		</div>
	);
}

export default memo(ArticleSidebar);
