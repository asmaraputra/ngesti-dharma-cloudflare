import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Link2, MessageCircle } from "lucide-react";
import { toast } from "@/components/ui/goey-toaster";
import { SITE_URL } from "@/lib/seo-config";

interface ArticleShareActionsProps {
	title: string;
	slug: string;
}

export function ArticleShareActions({ title, slug }: ArticleShareActionsProps) {
	const [copied, setCopied] = useState(false);
	const resetTimerRef = useRef<number | null>(null);

	useEffect(() => {
		setCopied(false);
	}, [slug]);

	useEffect(() => {
		return () => {
			if (resetTimerRef.current !== null) {
				window.clearTimeout(resetTimerRef.current);
			}
		};
	}, []);

	const shareUrl = `${SITE_URL}/blog/${slug}`;
	const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${title}\n${shareUrl}`)}`;

	const handleCopyLink = useCallback(async () => {
		const url = typeof window !== "undefined" ? window.location.href : shareUrl;
		if (!navigator.clipboard?.writeText) {
			toast.error("Browser tidak mendukung salin tautan otomatis.");
			return;
		}
		try {
			await navigator.clipboard.writeText(url);
			setCopied(true);
			toast.success("Tautan artikel disalin.");
			if (resetTimerRef.current !== null) {
				window.clearTimeout(resetTimerRef.current);
			}
			resetTimerRef.current = window.setTimeout(() => {
				setCopied(false);
				resetTimerRef.current = null;
			}, 2000);
		} catch {
			toast.error("Gagal menyalin tautan artikel.");
		}
	}, [shareUrl]);

	return (
		<div className="flex flex-wrap items-center gap-2" role="group" aria-label="Bagikan artikel">
			<button
				type="button"
				onClick={() => void handleCopyLink()}
				aria-label={copied ? "Tautan artikel tersalin" : "Salin tautan artikel"}
				className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-brand-border bg-brand-surface px-3.5 text-xs font-semibold text-brand-primary transition-[background-color,border-color,transform] duration-200 ease-smooth hover:border-brand-primary/50 hover:bg-brand-tint active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
			>
				{copied ? (
					<Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
				) : (
					<Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
				)}
				<span>{copied ? "Tersalin" : "Salin tautan"}</span>
			</button>
			<a
				href={whatsappHref}
				target="_blank"
				rel="noopener noreferrer"
				aria-label="Bagikan artikel ke WhatsApp"
				className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-brand-border bg-brand-surface px-3.5 text-xs font-semibold text-brand-primary transition-[background-color,border-color,transform] duration-200 ease-smooth hover:border-brand-primary/50 hover:bg-brand-tint active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
			>
				<MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
				<span>WhatsApp</span>
			</a>
		</div>
	);
}
