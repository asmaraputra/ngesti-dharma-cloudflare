export interface HolyDay {
	name: string;
	date: Date;
	description: string;
}

export const HOLY_DAYS: HolyDay[] = [
	{ name: "Saraswati", date: new Date("2025-09-06"), description: "Hari Dewi Pengetahuan" },
	{
		name: "Pagerwesi",
		date: new Date("2025-09-07"),
		description: "Hari memperkuat diri dengan kebijaksanaan",
	},
	{
		name: "Tumpek Landep",
		date: new Date("2025-10-04"),
		description: "Hari persembahan untuk benda logam",
	},
	{
		name: "Galungan",
		date: new Date("2025-11-19"),
		description: "Kemenangan Dharma atas Adharma",
	},
	{
		name: "Kuningan",
		date: new Date("2025-11-29"),
		description: "Penutup Galungan, leluhur kembali ke surga",
	},
	{
		name: "Siwaratri",
		date: new Date("2026-01-26"),
		description: "Malam suci pemujaan Dewa Siwa",
	},
	{
		name: "Nyepi",
		date: new Date("2026-03-19"),
		description: "Tahun Baru Saka, Hari Keheningan",
	},
	{ name: "Saraswati", date: new Date("2026-04-04"), description: "Hari Dewi Pengetahuan" },
	{
		name: "Galungan",
		date: new Date("2026-06-17"),
		description: "Kemenangan Dharma atas Adharma",
	},
	{
		name: "Kuningan",
		date: new Date("2026-06-27"),
		description: "Penutup Galungan, leluhur kembali ke surga",
	},
	{
		name: "Galungan",
		date: new Date("2027-01-13"),
		description: "Kemenangan Dharma atas Adharma",
	},
	{
		name: "Kuningan",
		date: new Date("2027-01-23"),
		description: "Penutup Galungan, leluhur kembali ke surga",
	},
	{
		name: "Nyepi",
		date: new Date("2027-03-09"),
		description: "Tahun Baru Saka, Hari Keheningan",
	},
];

export function getUpcomingHolyDays(limit = 9): HolyDay[] {
	const today = new Date();
	today.setHours(0, 0, 0, 0);

	return HOLY_DAYS.filter((day) => day.date >= today)
		.sort((a, b) => a.date.getTime() - b.date.getTime())
		.slice(0, limit);
}