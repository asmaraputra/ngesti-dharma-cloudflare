import { Clock, User } from "lucide-react";

interface AuthorCardProps {
	author: string;
	date: string;
	readingMinutes?: number;
}

export function AuthorCard({ author, date, readingMinutes }: AuthorCardProps) {
	const formatDate = (dateStr: string) => {
		const d = new Date(dateStr);
		return d.toLocaleDateString("id-ID", {
			year: "numeric",
			month: "long",
			day: "numeric",
		});
	};

	return (
		<div className="flex items-start sm:items-center gap-3">
			<div className="bg-brand-tint border border-brand-border rounded-full p-2 shrink-0">
				<User className="h-5 w-5 text-brand-primary" aria-hidden="true" />
			</div>
			<div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-brand-text-muted min-w-0">
				<span className="font-semibold text-brand-text truncate max-w-full">
					{author}
				</span>
				<span aria-hidden="true" className="text-brand-text-muted/50">
					·
				</span>
				<time dateTime={date} className="whitespace-nowrap tabular-nums">
					{formatDate(date)}
				</time>
				{readingMinutes != null && readingMinutes > 0 && (
					<>
						<span aria-hidden="true" className="text-brand-text-muted/50">
							·
						</span>
						<span className="inline-flex items-center gap-1 whitespace-nowrap tabular-nums">
							<Clock className="h-3.5 w-3.5" aria-hidden="true" />
							{readingMinutes} menit baca
						</span>
					</>
				)}
			</div>
		</div>
	);
}
