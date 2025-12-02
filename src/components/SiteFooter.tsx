import { memo } from 'react';
import { Link } from 'react-router-dom';
import { Landmark, Twitter, Instagram, Facebook } from 'lucide-react';
function SiteFooter() {
  return (
    <footer className="bg-brand-text text-brand-background" role="contentinfo">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-1 space-y-4">
            <Link to="/" className="flex items-center gap-2 text-2xl font-bold font-display" aria-label="Pura Ngesti Dharma - Kembali ke Beranda">
              <img 
                src="/body/logo-ngesti-dharma-putih.ico" 
                alt="Logo Pura Ngesti Dharma" 
                className="h-10 w-auto"
              />
              <span>Pura Ngesti Dharma</span>
            </Link>
            <p className="text-sm text-gray-300">
              Menjaga tradisi, merawat spiritualitas.
            </p>
            <div className="flex space-x-4">
              <a 
                href="https://twitter.com/ngestidharma" 
                className="text-gray-300 hover:text-brand-accent transition-colors min-h-touch min-w-touch inline-flex items-center justify-center"
                aria-label="Follow us on Twitter"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Twitter className="h-6 w-6" />
              </a>
              <a 
                href="https://instagram.com/ngestidharma" 
                className="text-gray-300 hover:text-brand-accent transition-colors min-h-touch min-w-touch inline-flex items-center justify-center"
                aria-label="Follow us on Instagram"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Instagram className="h-6 w-6" />
              </a>
              <a 
                href="https://facebook.com/ngestidharma" 
                className="text-gray-300 hover:text-brand-accent transition-colors min-h-touch min-w-touch inline-flex items-center justify-center"
                aria-label="Follow us on Facebook"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Facebook className="h-6 w-6" />
              </a>
            </div>
          </div>
          <nav className="md:col-span-1" aria-label="Footer navigation">
            <h3 className="text-lg font-semibold text-white mb-4">Navigasi</h3>
            <ul className="space-y-2" role="list">
              <li><Link to="/" className="text-gray-300 hover:text-brand-accent transition-colors">Home</Link></li>
              <li><Link to="/blog" className="text-gray-300 hover:text-brand-accent transition-colors">Blog</Link></li>
              <li><Link to="/gallery" className="text-gray-300 hover:text-brand-accent transition-colors">Gallery</Link></li>
            </ul>
          </nav>
          <div className="md:col-span-2">
            <h3 className="text-lg font-semibold text-white mb-4">Kontak Kami</h3>
            <p className="text-gray-300">
              Dusun Sumberjo, Desa Jambewangi, Kec. Sempu
            </p>
            <p className="text-gray-300">
              Kabupaten Banyuwangi, Jawa Timur 68468
            </p>
            <p className="text-gray-300 mt-2">
              Telepon: <a href="https://wa.me/6281913956658" target="_blank" rel="noopener noreferrer" className="hover:text-brand-accent transition-colors">+62 819-1395-6658</a>
            </p>
            <p className="text-gray-300">
              Email: <a href="mailto:sekretariat@ngesti-dharma.com" className="hover:text-brand-accent transition-colors">sekretariat@ngesti-dharma.com</a>
            </p>
            <a 
              href="https://maps.app.goo.gl/YqKqH9JvJvVzJvJv7" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-brand-accent hover:underline text-sm mt-2 inline-block"
            >
              Lihat di Google Maps →
            </a>
          </div>
        </div>
        <div className="mt-8 pt-8 border-t border-gray-700 text-center text-sm text-gray-400">
          <p>&copy; {new Date().getFullYear()} Pura Ngesti Dharma. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

export default memo(SiteFooter);