import { useMemo } from "react";
import { Calendar, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HOLY_DAYS } from "@/lib/holy-days";

function formatDate(date: Date): string {
	return date.toLocaleDateString("id-ID", {
		day: "numeric",
		month: "long",
		year: "numeric",
	});
}

export function HinduCalendarWidget() {
	const upcomingHolyDays = useMemo(() => {
		const now = new Date();
		return HOLY_DAYS.filter((day) => day.date > now)
			.sort((a, b) => a.date.getTime() - b.date.getTime())
			.slice(0, 5);
	}, []);

	const nextHolyDay = upcomingHolyDays[0];

	if (!nextHolyDay) {
		return (
			<Card className="border border-brand-accent/15 bg-brand-surface">
				<CardHeader className="pb-2">
					<CardTitle className="flex items-center gap-2 font-display text-lg">
						<Sparkles className="h-5 w-5 text-brand-accent" />
						Kalender Hari Raya
					</CardTitle>
				</CardHeader>
				<CardContent>
					<p className="text-sm text-brand-text-muted">
						Data kalender sedang diperbarui...
					</p>
				</CardContent>
			</Card>
		);
	}

	return (
		<Card className="overflow-hidden border border-brand-accent/15 bg-brand-surface">
			<CardHeader className="pb-2">
				<CardTitle className="flex items-center gap-2 font-display text-lg">
					<Sparkles className="h-5 w-5 text-brand-accent" />
					Kalender Hari Raya
				</CardTitle>
			</CardHeader>
			<CardContent className="space-y-4">
				<div className="rounded-lg border border-brand-saffron/30 bg-brand-surface-muted/60 p-4 shadow-soft">
					<div className="flex items-start gap-3">
						<div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-brand-accent/15">
							<Calendar className="h-5 w-5 text-brand-accent" />
						</div>
						<div className="flex-1">
							<h3 className="font-display font-semibold text-brand-text">
								{nextHolyDay.name}
							</h3>
							<p className="mb-2 text-xs text-brand-text-muted">
								{nextHolyDay.description}
							</p>
							<p className="flex items-center gap-1 text-xs text-brand-text-muted">
								<Calendar className="h-3 w-3 text-brand-accent" />
								<span>{formatDate(nextHolyDay.date)}</span>
							</p>
						</div>
					</div>
				</div>

				{upcomingHolyDays.length > 1 && (
					<div>
						<h4 className="mb-2 text-xs font-medium text-brand-text-muted">
							Mendatang
						</h4>
						<div className="space-y-2">
							{upcomingHolyDays.slice(1, 4).map((day, index) => (
								<div
									key={`${day.name}-${day.date.toISOString()}-${index}`}
									className="flex items-center gap-2 text-sm"
								>
									<span className="font-medium text-brand-text">{day.name}</span>
									<span className="text-brand-text-muted/50">-</span>
									<span className="text-xs text-brand-text-muted">
										{formatDate(day.date)}
									</span>
								</div>
							))}
						</div>
					</div>
				)}
			</CardContent>
		</Card>
	);
}