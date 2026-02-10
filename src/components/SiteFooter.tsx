import { memo } from 'react';
import { Link } from 'react-router-dom';
import { Twitter, Instagram, Facebook } from 'lucide-react';
import OrnamentalDivider from '@/components/OrnamentalDivider';

const SITE_ICON = 'https://img.ngesti-dharma.com/body/Icon-Site-Gold.png';
function SiteFooter() {
  return (
    <>
      <OrnamentalDivider className="bg-brand-background" />
      <footer className="bg-brand-text text-brand-background" role="contentinfo">
      <div className="w-full px-4 sm:px-6 lg:px-16 xl:px-32 2xl:px-48 py-12 sm:py-16">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 sm:gap-10 lg:gap-16">
            {/* Brand Section */}
            <div className="space-y-4 sm:col-span-2 lg:col-span-1">
              <Link to="/" className="flex items-center gap-2 text-xl sm:text-2xl font-bold font-display" aria-label="Pura Ngesti Dharma - Kembali ke Beranda">
                <img src={SITE_ICON} alt="" className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true" />
                <span>Pura Ngesti Dharma</span>
              </Link>
              <p className="text-sm sm:text-base text-gray-200 leading-relaxed">
                Menjaga tradisi, merawat spiritualitas.
              </p>
              <div className="flex gap-2 sm:gap-3">
                <a
                  href="https://twitter.com/ngestidharma"
                  className="text-gray-200 hover:text-brand-accent transition-colors min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg hover:bg-white/5"
                  aria-label="Follow us on Twitter"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Twitter className="h-5 w-5 sm:h-6 sm:w-6" />
                </a>
                <a
                  href="https://instagram.com/ngestidharma"
                  className="text-gray-200 hover:text-brand-accent transition-colors min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg hover:bg-white/5"
                  aria-label="Follow us on Instagram"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Instagram className="h-5 w-5 sm:h-6 sm:w-6" />
                </a>
                <a
                  href="https://facebook.com/ngestidharma"
                  className="text-gray-200 hover:text-brand-accent transition-colors min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg hover:bg-white/5"
                  aria-label="Follow us on Facebook"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Facebook className="h-5 w-5 sm:h-6 sm:w-6" />
                </a>
              </div>
            </div>

            {/* Navigation Section */}
            <nav aria-label="Footer navigation" className="space-y-4">
              <h3 className="text-base sm:text-lg font-semibold text-white">Navigasi</h3>
              <ul className="space-y-3 sm:space-y-4" role="list">
                <li>
                  <Link to="/" className="nav-link text-sm sm:text-base text-gray-200 hover:text-brand-accent transition-colors inline-block py-1">
                    Home
                  </Link>
                </li>
                <li>
                  <Link to="/blog" className="nav-link text-sm sm:text-base text-gray-200 hover:text-brand-accent transition-colors inline-block py-1">
                    Blog
                  </Link>
                </li>
                <li>
                  <Link to="/gallery" className="nav-link text-sm sm:text-base text-gray-200 hover:text-brand-accent transition-colors inline-block py-1">
                    Gallery
                  </Link>
                </li>
              </ul>
            </nav>

            {/* Contact Section */}
            <div className="space-y-4">
              <h3 className="text-base sm:text-lg font-semibold text-white">Kontak Kami</h3>
              <div className="space-y-2 text-sm sm:text-base text-gray-200">
                <p className="leading-relaxed">
                  Dusun Sumberjo, Desa Jambewangi, Kec. Sempu
                </p>
                <p className="leading-relaxed">
                  Kabupaten Banyuwangi, Jawa Timur 68468
                </p>
                <p className="pt-2">
                  Telepon: <a href="https://wa.me/6281913956658" target="_blank" rel="noopener noreferrer" className="hover:text-brand-accent transition-colors underline decoration-gray-500 hover:decoration-brand-accent">+62 819-1395-6658</a>
                </p>
                <p>
                  Email: <a href="mailto:sekretariat@ngesti-dharma.com" className="hover:text-brand-accent transition-colors underline decoration-gray-500 hover:decoration-brand-accent break-all">sekretariat@ngesti-dharma.com</a>
                </p>
                <a
                  href="https://maps.app.goo.gl/YqKqH9JvJvVzJvJv7"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand-accent hover:text-yellow-400 transition-colors text-sm inline-flex items-center gap-1 mt-2 font-medium"
                >
                  <span>Lihat di Google Maps</span>
                  <span aria-hidden="true">→</span>
                </a>
              </div>
            </div>
          </div>

          {/* Copyright */}
          <div className="mt-10 sm:mt-12 pt-8 border-t border-gray-700 text-center">
            <p className="text-xs sm:text-sm text-gray-400">
              &copy; {new Date().getFullYear()} Pura Ngesti Dharma. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
    </>
  );
}

export default memo(SiteFooter);