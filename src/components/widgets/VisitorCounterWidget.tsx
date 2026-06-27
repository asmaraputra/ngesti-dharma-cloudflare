import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, TrendingUp, Eye } from "lucide-react";

interface VisitorStats {
	total: number;
	today: number;
}

const VISITOR_HASH_KEY = "ngesti_visitor_hash";
const POLL_INTERVAL = 60000;

function getOrCreateVisitorHash(): string {
	const existing = localStorage.getItem(VISITOR_HASH_KEY);
	if (existing) return existing;

	const hash = crypto.randomUUID();
	localStorage.setItem(VISITOR_HASH_KEY, hash);
	return hash;
}

function AnimatedNumber({ value }: { value: number }) {
	return (
		<AnimatePresence mode="wait">
			<motion.span
				key={value}
				initial={{ opacity: 0, y: -10 }}
				animate={{ opacity: 1, y: 0 }}
				exit={{ opacity: 0, y: 10 }}
				transition={{ duration: 0.3 }}
				className="inline-block"
			>
				{value.toLocaleString("id-ID")}
			</motion.span>
		</AnimatePresence>
	);
}

export function VisitorCounterWidget() {
	const [stats, setStats] = useState<VisitorStats>({ total: 0, today: 0 });
	const [isLoading, setIsLoading] = useState(true);
	const [hasTracked, setHasTracked] = useState(false);

	const fetchStats = useCallback(async () => {
		if (document.hidden) return;

		try {
			const response = await fetch("/api/analytics/visitor-count");
			if (response.ok) {
				const data = await response.json();
				if (data.success) {
					setStats(data.data);
				}
			}
		} catch {
			// Silently fail
		}
	}, []);

	const trackVisitor = useCallback(async () => {
		if (hasTracked) return;

		try {
			const visitorHash = getOrCreateVisitorHash();
			const response = await fetch("/api/analytics/visitor-count", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ visitorHash }),
			});

			if (response.ok) {
				const data = await response.json();
				if (data.success) {
					setStats(data.data);
					setHasTracked(true);
				}
			}
		} catch {
			// Silently fail
		} finally {
			setIsLoading(false);
		}
	}, [hasTracked]);

	useEffect(() => {
		trackVisitor();
	}, [trackVisitor]);

	useEffect(() => {
		fetchStats();

		const interval = setInterval(fetchStats, POLL_INTERVAL);

		const handleVisibilityChange = () => {
			if (!document.hidden) {
				fetchStats();
			}
		};

		document.addEventListener("visibilitychange", handleVisibilityChange);

		return () => {
			clearInterval(interval);
			document.removeEventListener("visibilitychange", handleVisibilityChange);
		};
	}, [fetchStats]);

	return (
		<Card className="border border-brand-accent/15 bg-brand-surface">
			<CardHeader className="pb-2">
				<CardTitle className="flex items-center gap-2 font-display text-lg">
					<Users className="h-5 w-5 text-brand-accent" />
					Pengunjung
				</CardTitle>
			</CardHeader>
			<CardContent>
				{isLoading ? (
					<div className="flex items-center justify-center py-4">
						<div className="flex animate-pulse space-x-4">
							<div className="h-8 w-20 rounded bg-brand-surface-muted" />
							<div className="h-8 w-16 rounded bg-brand-surface-muted" />
						</div>
					</div>
				) : (
					<div className="grid grid-cols-2 gap-3">
						<div className="rounded-lg border border-brand-accent/15 bg-brand-surface-muted/50 p-3 shadow-soft">
							<div className="mb-1 flex items-center gap-2 text-xs text-brand-text-muted">
								<TrendingUp className="h-3 w-3 text-brand-accent" />
								<span>Total</span>
							</div>
							<div className="text-2xl font-bold text-brand-text">
								<AnimatedNumber value={stats.total} />
							</div>
						</div>

						<div className="rounded-lg border border-brand-accent/15 bg-brand-surface-muted/50 p-3 shadow-soft">
							<div className="mb-1 flex items-center gap-2 text-xs text-brand-text-muted">
								<Eye className="h-3 w-3 text-brand-accent" />
								<span>Hari Ini</span>
							</div>
							<div className="text-2xl font-bold text-brand-text">
								<AnimatedNumber value={stats.today} />
							</div>
						</div>
					</div>
				)}
			</CardContent>
		</Card>
	);
}