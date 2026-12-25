export interface HolyDay {
	name: string;
	date: Date;
	description: string;
}

/** Local calendar date (avoids UTC offset shifting ISO date strings). */
function holyDate(year: number, month: number, day: number): Date {
	return new Date(year, month - 1, day);
}

/**
 * Major Hindu holy days per Kalender Bali (2026–2027).
 * Sources: detikBali rerainan 2026, kalenderbali.org, SKB 3 Menteri 2027.
 */
export const HOLY_DAYS: HolyDay[] = [
	// 2026 — Januari–Juni (retained for completeness; filtered by date at runtime)
	{
		name: "Siwaratri",
		date: holyDate(2026, 1, 17),
		description: "Malam suci pemujaan Dewa Siwa",
	},
	{
		name: "Nyepi",
		date: holyDate(2026, 3, 19),
		description: "Tahun Baru Saka, Hari Keheningan",
	},
	{
		name: "Saraswati",
		date: holyDate(2026, 4, 4),
		description: "Hari Dewi Pengetahuan",
	},
	{
		name: "Pagerwesi",
		date: holyDate(2026, 4, 8),
		description: "Hari memperkuat diri dengan kebijaksanaan",
	},
	{
		name: "Tumpek Landep",
		date: holyDate(2026, 4, 18),
		description: "Hari persembahan untuk benda logam dan kendaraan",
	},
	{
		name: "Tumpek Uduh",
		date: holyDate(2026, 5, 23),
		description: "Hari persembahan untuk tanaman dan hasil bumi",
	},
	{
		name: "Galungan",
		date: holyDate(2026, 6, 17),
		description: "Kemenangan Dharma atas Adharma",
	},
	{
		name: "Kuningan",
		date: holyDate(2026, 6, 27),
		description: "Penutup Galungan, leluhur kembali ke surga",
	},
	// 2026 — Juli–Desember
	{
		name: "Tumpek Krulut",
		date: holyDate(2026, 8, 1),
		description: "Hari pemujaan seni, musik, dan kasih sayang",
	},
	{
		name: "Tumpek Kandang",
		date: holyDate(2026, 9, 5),
		description: "Hari persembahan untuk hewan ternak dan kesejahteraan makhluk",
	},
	{
		name: "Tumpek Wayang",
		date: holyDate(2026, 10, 10),
		description: "Hari suci wayang dan seni pertunjukan",
	},
	{
		name: "Saraswati",
		date: holyDate(2026, 10, 31),
		description: "Hari Dewi Pengetahuan",
	},
	{
		name: "Pagerwesi",
		date: holyDate(2026, 11, 4),
		description: "Hari memperkuat diri dengan kebijaksanaan",
	},
	{
		name: "Tumpek Landep",
		date: holyDate(2026, 11, 14),
		description: "Hari persembahan untuk benda logam dan kendaraan",
	},
	{
		name: "Tumpek Uduh",
		date: holyDate(2026, 12, 19),
		description: "Hari persembahan untuk tanaman dan hasil bumi",
	},
	// 2027
	{
		name: "Siwaratri",
		date: holyDate(2027, 1, 6),
		description: "Malam suci pemujaan Dewa Siwa",
	},
	{
		name: "Galungan",
		date: holyDate(2027, 1, 13),
		description: "Kemenangan Dharma atas Adharma",
	},
	{
		name: "Kuningan",
		date: holyDate(2027, 1, 23),
		description: "Penutup Galungan, leluhur kembali ke surga",
	},
	{
		name: "Tumpek Krulut",
		date: holyDate(2027, 2, 27),
		description: "Hari pemujaan seni, musik, dan kasih sayang",
	},
	{
		name: "Nyepi",
		date: holyDate(2027, 3, 8),
		description: "Tahun Baru Saka, Hari Keheningan",
	},
	{
		name: "Tumpek Kandang",
		date: holyDate(2027, 4, 3),
		description: "Hari persembahan untuk hewan ternak dan kesejahteraan makhluk",
	},
	{
		name: "Tumpek Wayang",
		date: holyDate(2027, 5, 8),
		description: "Hari suci wayang dan seni pertunjukan",
	},
	{
		name: "Saraswati",
		date: holyDate(2027, 5, 29),
		description: "Hari Dewi Pengetahuan",
	},
	{
		name: "Pagerwesi",
		date: holyDate(2027, 6, 2),
		description: "Hari memperkuat diri dengan kebijaksanaan",
	},
	{
		name: "Tumpek Landep",
		date: holyDate(2027, 6, 12),
		description: "Hari persembahan untuk benda logam dan kendaraan",
	},
	{
		name: "Tumpek Uduh",
		date: holyDate(2027, 7, 17),
		description: "Hari persembahan untuk tanaman dan hasil bumi",
	},
	{
		name: "Galungan",
		date: holyDate(2027, 8, 11),
		description: "Kemenangan Dharma atas Adharma",
	},
	{
		name: "Kuningan",
		date: holyDate(2027, 8, 21),
		description: "Penutup Galungan, leluhur kembali ke surga",
	},
	{
		name: "Tumpek Krulut",
		date: holyDate(2027, 9, 25),
		description: "Hari pemujaan seni, musik, dan kasih sayang",
	},
	{
		name: "Tumpek Kandang",
		date: holyDate(2027, 10, 30),
		description: "Hari persembahan untuk hewan ternak dan kesejahteraan makhluk",
	},
	{
		name: "Tumpek Wayang",
		date: holyDate(2027, 12, 4),
		description: "Hari suci wayang dan seni pertunjukan",
	},
	{
		name: "Saraswati",
		date: holyDate(2027, 12, 25),
		description: "Hari Dewi Pengetahuan",
	},
	{
		name: "Pagerwesi",
		date: holyDate(2027, 12, 29),
		description: "Hari memperkuat diri dengan kebijaksanaan",
	},
];

export function getUpcomingHolyDays(limit = 12): HolyDay[] {
	const today = new Date();
	today.setHours(0, 0, 0, 0);

	return HOLY_DAYS.filter((day) => day.date >= today)
		.sort((a, b) => a.date.getTime() - b.date.getTime())
		.slice(0, limit);
}