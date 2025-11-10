export interface GalleryImage {
  id: number;
  src: string;
  alt: string;
  width: number;
  height: number;
}
export const galleryImages: GalleryImage[] = [
  { id: 1, src: 'https://images.unsplash.com/photo-1547483238-f400e657b3c2?q=80&w=1920&auto=format&fit=crop', alt: 'Upacara di Pura', width: 1920, height: 1280 },
  { id: 2, src: 'https://images.unsplash.com/photo-1593693397638-79b607ead5a5?q=80&w=1920&auto=format&fit=crop', alt: 'Gerbang Pura', width: 1920, height: 1280 },
  { id: 3, src: 'https://images.unsplash.com/photo-1587542989335-937437a78da3?q=80&w=1920&auto=format&fit=crop', alt: 'Persembahan Banten', width: 1920, height: 2880 },
  { id: 4, src: 'https://images.unsplash.com/photo-1583344470313-83b47534c670?q=80&w=1920&auto=format&fit=crop', alt: 'Detail Arsitektur Pura', width: 1920, height: 1280 },
  { id: 5, src: 'https://images.unsplash.com/photo-1593693397699-353233d9a74a?q=80&w=1920&auto=format&fit=crop', alt: 'Suasana Pura saat senja', width: 1920, height: 1280 },
  { id: 6, src: 'https://images.unsplash.com/photo-1618158501839-fb185e551023?q=80&w=1920&auto=format&fit=crop', alt: 'Umat sedang bersembahyang', width: 1920, height: 1280 },
  { id: 7, src: 'https://images.unsplash.com/photo-1593693397835-45f45543632b?q=80&w=1920&auto=format&fit=crop', alt: 'Pemandangan Pura dari jauh', width: 1920, height: 1280 },
  { id: 8, src: 'https://images.unsplash.com/photo-1588133529429-a543a24145a8?q=80&w=1920&auto=format&fit=crop', alt: 'Prosesi upacara', width: 1920, height: 1280 },
];