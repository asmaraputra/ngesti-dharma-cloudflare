import { motion } from 'framer-motion';
import { Users, Target, Eye } from 'lucide-react';
import { motion } from 'framer-motion';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import { OptimizedImage } from '@/components/OptimizedImage';
const fadeInProps = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  transition: { duration: 0.6, ease: 'easeOut' as const },
  viewport: { once: true, amount: 0.3 },
};
export function AboutPage() {
  return (
    <div className="bg-brand-background font-sans">
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>
      <SiteHeader />
      {/* Hero Section */}
      <section 
        className="relative py-32 md:py-48 flex items-center justify-center text-center text-white bg-brand-text"
        aria-label="Hero section"
      >
        <div
          className="absolute inset-0 bg-cover bg-center opacity-20"
          style={{ backgroundImage: "url('https://images.unsplash.com/photo-1519181245277-cffeb31da2e3?q=80&w=1920&auto=format&fit=crop')" }}
        ></div>
        <div className="relative z-10 max-w-4xl mx-auto px-4">
          <motion.h1
            className="text-5xl md:text-7xl font-display font-bold mb-4"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            Tentang Pura Ngesti Dharma
          </motion.h1>
          <motion.p
            className="text-lg md:text-xl max-w-2xl mx-auto text-gray-300"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            Menjaga Api Spiritualitas, Merawat Warisan Budaya.
          </motion.p>
        </div>
      </section>
      <main id="main-content">
        {/* History Section */}
        <section className="py-20 md:py-28">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid md:grid-cols-2 gap-12 items-center">
            <motion.div {...fadeInProps}>
              <h2 className="text-4xl md:text-5xl font-display text-brand-text mb-6">Sejarah Singkat</h2>
              <div className="space-y-4 text-lg text-gray-600 leading-relaxed">
                <p>
                  Pura Ngesti Dharma didirikan pada tahun 1980 oleh para tetua masyarakat dengan visi untuk menciptakan sebuah pusat spiritual yang kokoh bagi komunitas Hindu di wilayah ini. Dibangun di atas tanah anugerah, pura ini merupakan simbol gotong royong dan dedikasi.
                </p>
                <p>
                  Nama "Ngesti Dharma" sendiri memiliki arti "Membangun Kebenaran", yang mencerminkan tujuan utama pura: menjadi tempat di mana umat dapat belajar, mempraktikkan, dan melestarikan ajaran Dharma untuk generasi yang akan datang.
                </p>
              </div>
            </motion.div>
            <motion.div {...fadeInProps} transition={{ ...fadeInProps.transition, delay: 0.2 }}>
              <OptimizedImage
                src="https://images.unsplash.com/photo-1618091453913-b57d994c122c?q=80&w=800&auto=format&fit=crop"
                alt="Pura di Bali"
                imageType="full"
                quality={80}
                responsive={true}
                priority={true}
                className="rounded-lg shadow-xl w-full h-auto"
              />
            </motion.div>
          </div>
        </section>
        {/* Vision & Mission Section */}
        <section className="py-20 md:py-28 bg-stone-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div {...fadeInProps} className="text-center mb-12">
              <h2 className="text-4xl md:text-5xl font-display text-brand-text mb-4">Visi & Misi Kami</h2>
              <p className="text-lg text-gray-600 max-w-3xl mx-auto">
                Menjadi mercusuar spiritual yang menyinari jalan Dharma, mempromosikan keharmonisan, dan melayani umat dengan tulus.
              </p>
            </motion.div>
            <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
              <motion.div {...fadeInProps}>
                <div className="bg-white p-8 rounded-lg shadow-lg h-full">
                  <div className="flex items-center gap-4 mb-4">
                    <div className="bg-brand-accent/20 p-3 rounded-full">
                      <Eye className="h-8 w-8 text-brand-accent" />
                    </div>
                    <h3 className="text-3xl font-display text-brand-text">Visi</h3>
                  </div>
                  <p className="text-gray-600 leading-relaxed">
                    Terwujudnya komunitas Hindu yang religius, berbudaya, dan harmonis, yang berlandaskan pada ajaran Tri Hita Karana.
                  </p>
                </div>
              </motion.div>
              <motion.div {...fadeInProps} transition={{ ...fadeInProps.transition, delay: 0.2 }}>
                <div className="bg-white p-8 rounded-lg shadow-lg h-full">
                  <div className="flex items-center gap-4 mb-4">
                    <div className="bg-brand-accent/20 p-3 rounded-full">
                      <Target className="h-8 w-8 text-brand-accent" />
                    </div>
                    <h3 className="text-3xl font-display text-brand-text">Misi</h3>
                  </div>
                  <ul className="list-disc list-inside text-gray-600 space-y-2 leading-relaxed">
                    <li>Menyelenggarakan upacara keagamaan secara rutin.</li>
                    <li>Menjadi pusat pendidikan dan pelestarian budaya Bali.</li>
                    <li>Membangun kerukunan internal dan eksternal umat.</li>
                    <li>Mengembangkan kegiatan sosial yang bermanfaat.</li>
                  </ul>
                </div>
              </motion.div>
            </div>
          </div>
        </section>
        {/* Values Section */}
        <section className="py-20 md:py-28">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <motion.div {...fadeInProps}>
              <h2 className="text-4xl md:text-5xl font-display text-brand-text mb-12">Nilai-Nilai Kami</h2>
            </motion.div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <motion.div {...fadeInProps}>
                <h3 className="text-2xl font-display text-brand-accent mb-2">Bhakti (Devosi)</h3>
                <p className="text-gray-600">Menumbuhkan rasa cinta dan pengabdian yang tulus kepada Ida Sang Hyang Widhi Wasa.</p>
              </motion.div>
              <motion.div {...fadeInProps} transition={{ ...fadeInProps.transition, delay: 0.15 }}>
                <h3 className="text-2xl font-display text-brand-accent mb-2">Sewa (Pelayanan)</h3>
                <p className="text-gray-600">Mengabdi kepada sesama dan lingkungan sebagai wujud implementasi ajaran Dharma.</p>
              </motion.div>
              <motion.div {...fadeInProps} transition={{ ...fadeInProps.transition, delay: 0.3 }}>
                <h3 className="text-2xl font-display text-brand-accent mb-2">Satya (Kebenaran)</h3>
                <p className="text-gray-600">Menjunjung tinggi kejujuran dan kebenaran dalam pikiran, perkataan, dan perbuatan.</p>
              </motion.div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}