const WORDS_PER_MINUTE = 200;

export function estimateReadingMinutes(html: string): number {
	const plainText = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
	if (!plainText) return 1;
	const wordCount = plainText.split(" ").filter(Boolean).length;
	return Math.max(1, Math.ceil(wordCount / WORDS_PER_MINUTE));
}
