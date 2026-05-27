import { User } from "lucide-react";

interface AuthorCardProps {
	author: string;
	date: string;
}

export function AuthorCard({ author, date }: AuthorCardProps) {
	const formatDate = (dateStr: string) => {
		const d = new Date(dateStr);
		return d.toLocaleDateString("id-ID", {
			year: "numeric",
			month: "long",
			day: "numeric",
		});
	};

	const readingTime = 5;

	return (
		<div className="flex items-start sm:items-center gap-3 mb-6">
			<div className="bg-gradient-to-br from-brand-accent/20 to-yellow-200/20 rounded-full p-2 shrink-0">
				<User className="h-5 w-5 text-brand-accent" />
			</div>
			<div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-gray-600 min-w-0">
				<span className="font-semibold text-gray-900 truncate max-w-full">
					{author}
				</span>
				<span aria-hidden="true" className="text-gray-400">
					•
				</span>
				<span className="whitespace-nowrap">{formatDate(date)}</span>
				<span aria-hidden="true" className="hidden sm:inline text-gray-400">
					•
				</span>
				<span className="hidden sm:inline whitespace-nowrap">
					{readingTime} min read
				</span>
			</div>
		</div>
	);
}
