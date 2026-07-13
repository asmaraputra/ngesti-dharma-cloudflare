import { Link, useNavigate } from "react-router-dom";
import { Container } from "@/components/Container";
import { SEO } from "@/components/SEO";
import { Button } from "@/components/ui/button";

export function NotFoundPage() {
	const navigate = useNavigate();

	return (
		<div className="min-h-screen bg-brand-background font-sans text-brand-text">
			<SEO
				title="Halaman Tidak Ditemukan"
				description="Halaman yang Anda cari tidak ada di situs Pura Ngesti Dharma."
				noindex
			/>
			<Container className="flex min-h-screen flex-col items-center justify-center py-16 text-center">
				<p className="font-display text-6xl font-bold text-brand-primary sm:text-7xl">
					404
				</p>
				<h1 className="mt-4 font-display text-2xl font-semibold sm:text-3xl">
					Halaman tidak ditemukan
				</h1>
				<p className="mt-3 max-w-md text-brand-text-muted">
					Alamat yang dibuka tidak ada. Periksa URL atau kembali ke beranda.
				</p>
				<div className="mt-8 flex flex-wrap items-center justify-center gap-3">
					<Button asChild>
						<Link to="/">Ke Beranda</Link>
					</Button>
					<Button type="button" variant="outline" onClick={() => navigate(-1)}>
						Halaman Sebelumnya
					</Button>
				</div>
			</Container>
		</div>
	);
}
