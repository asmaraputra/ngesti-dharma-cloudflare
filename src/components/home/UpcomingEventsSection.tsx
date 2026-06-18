import { useMemo, useState, useEffect } from 'react';
import { motion, Transition } from 'framer-motion';
import { Button } from '@/components/ui/button';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from '@/components/ui/carousel';

const fadeInTransition: Transition = { duration: 0.6, ease: 'easeOut' };
const fadeInProps = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.3 },
};

interface HolyDay {
  name: string;
  date: Date;
  description: string;
  icon: string;
}

// Data hari raya Hindu (shared dengan HinduCalendarWidget)
const HOLY_DAYS: HolyDay[] = [
  { name: 'Saraswati', date: new Date('2025-09-06'), description: 'Hari Dewi Pengetahuan', icon: '📚' },
  { name: 'Pagerwesi', date: new Date('2025-09-07'), description: 'Hari memperkuat diri dengan kebijaksanaan', icon: '🛡️' },
  { name: 'Tumpek Landep', date: new Date('2025-10-04'), description: 'Hari persembahan untuk benda logam', icon: '⚔️' },
  { name: 'Galungan', date: new Date('2025-11-19'), description: 'Kemenangan Dharma atas Adharma', icon: '🎋' },
  { name: 'Kuningan', date: new Date('2025-11-29'), description: 'Penutup Galungan, leluhur kembali ke surga', icon: '🌟' },
  { name: 'Siwaratri', date: new Date('2026-01-26'), description: 'Malam suci pemujaan Dewa Siwa', icon: '🔱' },
  { name: 'Nyepi', date: new Date('2026-03-19'), description: 'Tahun Baru Saka, Hari Keheningan', icon: '🕉️' },
  { name: 'Saraswati', date: new Date('2026-04-04'), description: 'Hari Dewi Pengetahuan', icon: '📚' },
  { name: 'Galungan', date: new Date('2026-06-17'), description: 'Kemenangan Dharma atas Adharma', icon: '🎋' },
  { name: 'Kuningan', date: new Date('2026-06-27'), description: 'Penutup Galungan, leluhur kembali ke surga', icon: '🌟' },
  { name: 'Galungan', date: new Date('2027-01-13'), description: 'Kemenangan Dharma atas Adharma', icon: '🎋' },
  { name: 'Kuningan', date: new Date('2027-01-23'), description: 'Penutup Galungan, leluhur kembali ke surga', icon: '🌟' },
  { name: 'Nyepi', date: new Date('2027-03-09'), description: 'Tahun Baru Saka, Hari Keheningan', icon: '🕉️' },
];

function formatEventDate(date: Date) {
  const day = date.getDate();
  const month = date.toLocaleDateString('id-ID', { month: 'short' }).toUpperCase();
  const year = date.getFullYear();
  return { day, month, year };
}

interface EventCardProps {
  event: HolyDay;
  index: number;
}

function EventCard({ event, index }: EventCardProps) {
  const { day, month, year } = formatEventDate(event.date);

  return (
    <motion.div
      {...fadeInProps}
      transition={{ ...fadeInTransition, delay: index * 0.1 }}
      className="bg-brand-surface rounded-xl border border-brand-accent/20 shadow-soft hover:shadow-elegant transition-shadow duration-300 p-5 flex flex-col h-full"
    >
      <div className="flex items-start gap-4">
        {/* Date badge — saffron border mirrors the hero panel accent language */}
        <div className="flex-shrink-0 w-16 h-20 border-l-2 border-l-brand-saffron bg-brand-deep text-white rounded-lg flex flex-col items-center justify-center">
          <span className="text-2xl font-bold leading-none">{day}</span>
          <span className="text-xs font-semibold text-white/90 uppercase tracking-wide">{month}</span>
          <span className="text-xs font-medium text-white/70">{year}</span>
        </div>

        {/* Event Details */}
        <div className="flex-1 min-w-0">
          <h3 className="font-display text-lg font-semibold text-brand-text leading-tight line-clamp-2">
            {event.name}
          </h3>
          <p className="mt-1 text-sm text-brand-text-muted line-clamp-2">
            {event.description}
          </p>
        </div>
      </div>

      {/* Action Button */}
      <div className="mt-auto pt-4 border-t border-stone-100">
        <Button
          variant="outline"
          size="sm"
          className="w-full border-brand-accent text-brand-accent hover:bg-brand-accent hover:text-brand-text transition-colors"
        >
          Detail Acara
        </Button>
      </div>
    </motion.div>
  );
}

export function UpcomingEventsSection() {
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);
  const [count, setCount] = useState(0);

  // Filter dan urutkan hari raya berdasarkan tanggal terdekat (9 event untuk carousel)
  const upcomingEvents = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    return HOLY_DAYS
      .filter(event => event.date >= today)
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .slice(0, 9);
  }, []);

  useEffect(() => {
    if (!api) return;

    setCount(api.scrollSnapList().length);
    setCurrent(api.selectedScrollSnap());

    api.on('select', () => {
      setCurrent(api.selectedScrollSnap());
    });
  }, [api]);

  return (
    <section className="py-12 md:py-16 bg-stone-100" aria-labelledby="events-heading">
      <Container>
        <motion.div {...fadeInProps} transition={fadeInTransition} className="text-center mb-12">
          <h2 id="events-heading" className="text-4xl md:text-5xl font-display text-brand-text mb-4">
            Agenda & Upacara Terdekat
          </h2>
          <p className="text-lg text-brand-text-muted max-w-2xl mx-auto">
            Jadwal kegiatan dan upacara yang akan datang di Pura Ngesti Dharma.
          </p>
        </motion.div>

        {/* Carousel untuk 6 events */}
        <Carousel
          setApi={setApi}
          opts={{
            align: 'start',
            loop: true,
          }}
          className="w-full"
        >
          <CarouselContent className="-ml-4">
            {upcomingEvents.map((event, index) => (
              <CarouselItem 
                key={`${event.name}-${event.date.toISOString()}`} 
                className="pl-4 basis-full sm:basis-1/2 lg:basis-1/3"
              >
                <EventCard event={event} index={index} />
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious className="hidden md:flex -left-4 lg:-left-12 bg-white border-stone-300 hover:bg-stone-50" />
          <CarouselNext className="hidden md:flex -right-4 lg:-right-12 bg-white border-stone-300 hover:bg-stone-50" />
        </Carousel>

        {/* Progress dots indicator */}
        <div className="flex justify-center items-center gap-1.5 mt-6">
          {Array.from({ length: count }).map((_, index) => {
            const isActive = index === current;
            
            return (
              <button
                key={index}
                onClick={() => api?.scrollTo(index)}
                className={`dot-indicator rounded-full transition-all duration-300 ${
                  isActive 
                    ? 'w-2.5 h-1 md:w-4 md:h-1.5 bg-brand-accent' 
                    : 'w-1 h-1 md:w-1.5 md:h-1.5 bg-stone-300 hover:bg-stone-400'
                }`}
                aria-label={`Go to slide ${index + 1}`}
              />
            );
          })}
        </div>
      </Container>
    </section>
  );
}
