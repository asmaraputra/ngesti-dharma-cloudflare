import { memo } from "react";
import { Link } from "react-router-dom";
// lucide-react v1 removed brand icons — using inline SVGs instead
import OrnamentalDivider from "@/components/OrnamentalDivider";
import { Container } from "@/components/Container";

// Route through the worker-backed apex domain so Cloudflare Image Transformations
// can serve a properly-sized WebP/AVIF variant instead of the 128×128 PNG.
const SITE_ICON = "https://ngesti-dharma.com/cdn-cgi/image/w=56,h=56,q=85,f=auto,fit=contain/https://ngesti-dharma.com/body/Icon-Site-Gold.png";
function SiteFooter() {
	return (
		<>
			<footer className="bg-apple-light-gray border-t border-black/5 text-brand-text">
				<Container className="py-14 sm:py-20">
					<div className="max-w-7xl mx-auto">
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-12 lg:gap-16">
							<div className="space-y-6 sm:col-span-2 lg:col-span-1">
								<Link
									to="/"
									className="flex items-center gap-2 text-xl sm:text-2xl font-bold tracking-tight"
									aria-label="Pura Ngesti Dharma - Kembali ke Beranda"
								>
									<img
										src={SITE_ICON}
										alt=""
										width="28"
										height="28"
										className="h-6 w-6 sm:h-7 sm:w-7"
										aria-hidden="true"
									/>
									<span>Ngesti Dharma</span>
								</Link>
								<p className="max-w-sm text-base text-brand-text-muted leading-relaxed">
									Menjaga tradisi, merawat spiritualitas dengan harmoni alam dan kedamaian batin.
								</p>
								<div className="flex gap-4">
									<a
										href="https://instagram.com/ngestidharma"
										className="text-brand-text-muted hover:text-apple-blue transition-colors"
										aria-label="Instagram"
										target="_blank"
										rel="noopener noreferrer"
									>
										<svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor">
											<path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
										</svg>
									</a>
									<a
										href="https://facebook.com/ngestidharma"
										className="text-brand-text-muted hover:text-apple-blue transition-colors"
										aria-label="Facebook"
										target="_blank"
										rel="noopener noreferrer"
									>
										<svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor">
											<path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
										</svg>
									</a>
								</div>
							</div>
							<nav aria-label="Footer navigation" className="space-y-6">
								<h3 className="text-sm font-bold uppercase tracking-wider text-brand-text">
									Navigasi
								</h3>
								<ul className="space-y-4">
									{['Home', 'Blog', 'Gallery', 'Buku', 'About'].map((item) => (
										<li key={item}>
											<Link
												to={item === 'Home' ? '/' : `/${item.toLowerCase()}`}
												className="text-base text-brand-text-muted hover:text-apple-blue transition-colors"
											>
												{item}
											</Link>
										</li>
									))}
								</ul>
							</nav>

							<div className="space-y-6">
								<h3 className="text-sm font-bold uppercase tracking-wider text-brand-text">
									Kontak Kami
								</h3>
								<div className="space-y-4 text-base text-brand-text-muted">
									<p className="leading-relaxed">
										Dusun Sumberjo, Desa Jambewangi, Kec. Sempu, Kabupaten
										Banyuwangi, Jawa Timur 68468
									</p>
									<p>
										Email:{" "}
										<a
											href="mailto:sekretariat@ngesti-dharma.com"
											className="text-apple-blue hover:underline break-all"
										>
											sekretariat@ngesti-dharma.com
										</a>
									</p>
								</div>
							</div>
						</div>

						<div className="mt-16 pt-8 border-t border-black/5 flex flex-col md:flex-row justify-between items-center gap-4">
							<p className="text-sm text-brand-text-muted">
								&copy; {new Date().getFullYear()} Ngesti Dharma. All rights reserved.
							</p>
							<Link
								to="/privacy"
								className="text-sm text-brand-text-muted hover:text-apple-blue transition-colors"
							>
								Kebijakan Privasi
							</Link>
						</div>
					</div>
				</Container>
			</footer>
		</>
	);
}

export default memo(SiteFooter);
