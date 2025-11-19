import { memo } from 'react';
import { Link } from 'react-router-dom';
import { Landmark, Twitter, Instagram, Facebook } from 'lucide-react';
function SiteFooter() {
  return (
    <footer className="bg-brand-text text-brand-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-1 space-y-4">
            <Link to="/" className="flex items-center gap-2 text-2xl font-bold font-display">
              <Landmark className="h-7 w-7 text-brand-accent" />
              <span>Pura Ngesti Dharma</span>
            </Link>
            <p className="text-sm text-gray-400">
              Menjaga tradisi, merawat spiritualitas.
            </p>
            <div className="flex space-x-4">
              <a 
                href="https://twitter.com/ngestidharma" 
                className="text-gray-400 hover:text-brand-accent transition-colors min-h-touch min-w-touch inline-flex items-center justify-center"
                aria-label="Follow us on Twitter"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Twitter className="h-6 w-6" />
              </a>
              <a 
                href="https://instagram.com/ngestidharma" 
                className="text-gray-400 hover:text-brand-accent transition-colors min-h-touch min-w-touch inline-flex items-center justify-center"
                aria-label="Follow us on Instagram"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Instagram className="h-6 w-6" />
              </a>
              <a 
                href="https://facebook.com/ngestidharma" 
                className="text-gray-400 hover:text-brand-accent transition-colors min-h-touch min-w-touch inline-flex items-center justify-center"
                aria-label="Follow us on Facebook"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Facebook className="h-6 w-6" />
              </a>
            </div>
          </div>
          <div className="md:col-span-1">
            <h3 className="text-lg font-semibold text-white mb-4">Navigasi</h3>
            <ul className="space-y-2">
              <li><Link to="/" className="text-gray-400 hover:text-brand-accent transition-colors">Home</Link></li>
              <li><Link to="/blog" className="text-gray-400 hover:text-brand-accent transition-colors">Blog</Link></li>
              <li><Link to="/gallery" className="text-gray-400 hover:text-brand-accent transition-colors">Gallery</Link></li>
            </ul>
          </div>
          <div className="md:col-span-2">
            <h3 className="text-lg font-semibold text-white mb-4">Kontak Kami</h3>
            <p className="text-gray-400">
              Jl. Contoh Alamat No. 123, Denpasar, Bali, Indonesia
            </p>
            <p className="text-gray-400">
              Email: info@ngestidharma.org
            </p>
            <p className="text-gray-400">
              Telepon: +62 123 4567 890
            </p>
          </div>
        </div>
        <div className="mt-8 pt-8 border-t border-gray-700 text-center text-sm text-gray-500">
          <p>&copy; {new Date().getFullYear()} Pura Ngesti Dharma. All rights reserved.</p>
          <p className="mt-1">Built with ❤️ at Cloudflare</p>
        </div>
      </div>
    </footer>
  );
}

export default memo(SiteFooter);