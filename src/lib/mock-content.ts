export interface Article {
  slug: string;
  title: string;
  author: string;
  date: string;
  imageUrl: string;
  excerpt: string;
  content: string;
}
export interface GalleryImage {
  id: number;
  src: string;
  alt: string;
  width: number;
  height: number;
}
export const articles: Article[] = [
  {
    slug: 'upacara-piodalan',
    title: 'Upacara Piodalan: Merayakan Hari Jadi Pura',
    author: 'Jero Mangku',
    date: '2024-07-15',
    imageUrl: 'https://images.unsplash.com/photo-1588133529429-a543a24145a8?q=80&w=800&auto=format&fit=crop',
    excerpt: 'Piodalan adalah upacara penting yang merayakan hari jadi pura. Pelajari makna dan prosesi di balik perayaan suci ini.',
    content: `
      <h2>Memahami Makna Piodalan</h2>
      <p>Piodalan, atau yang sering disebut pujawali, adalah upacara suci dalam agama Hindu di Bali untuk memperingati hari jadi sebuah pura. Perayaan ini didasarkan pada perhitungan kalender Pawukon Bali yang memiliki siklus 210 hari. Setiap pura memiliki hari piodalan yang spesifik, menjadikannya momen yang sangat dinanti oleh umat setempat.</p>
      <p>Upacara ini bukan sekadar perayaan, melainkan sebuah momen untuk menyucikan kembali pura, baik secara sekala (dunia nyata) maupun niskala (dunia spiritual). Umat Hindu percaya bahwa pada saat piodalan, para dewa dan manifestasi Ida Sang Hyang Widhi Wasa turun ke pura untuk memberkati umat. Ini adalah waktu untuk introspeksi, doa, dan memperkuat ikatan komunal.</p>
      <br/>
      <h2>Rangkaian Prosesi</h2>
      <p>Prosesi piodalan biasanya berlangsung selama beberapa hari dan melibatkan serangkaian ritual yang kompleks dan indah. Dimulai dengan upacara 'ngentegang' atau pembersihan, dilanjutkan dengan berbagai persembahan (banten) yang disiapkan dengan cermat oleh masyarakat. Puncak acara diisi dengan persembahyangan bersama yang dipimpin oleh pemangku atau pedanda.</p>
      <p>Selama piodalan, suasana pura menjadi sangat hidup. Gamelan, tarian sakral seperti Rejang atau Baris, dan kidung suci mengiringi jalannya upacara, menciptakan atmosfer yang khusyuk dan magis. Ini adalah kesempatan bagi seluruh komunitas untuk berkumpul, bergotong royong, dan berbagi dalam spiritualitas.</p>
    `,
  },
  {
    slug: 'filosofi-canang-sari',
    title: 'Filosofi di Balik Canang Sari',
    author: 'Putu Wijaya',
    date: '2024-06-28',
    imageUrl: 'https://images.unsplash.com/photo-1603989989813-0a7c3dcb140a?q=80&w=800&auto=format&fit=crop',
    excerpt: 'Canang Sari adalah persembahan harian umat Hindu Bali. Temukan filosofi mendalam di balik setiap elemennya.',
    content: `
      <h2>Simbol Keseimbangan dan Syukur</h2>
      <p>Canang Sari adalah salah satu persembahan paling ikonik dalam tradisi Hindu Bali. Dibuat setiap hari, canang merupakan wujud rasa syukur dan terima kasih kepada Ida Sang Hyang Widhi Wasa. Setiap elemen di dalamnya memiliki makna filosofis yang mendalam.</p>
      <p>Alas canang yang terbuat dari janur (daun kelapa muda) berbentuk segi empat melambangkan kekuatan 'Ardha Candra'. Di atasnya, disusun bunga-bunga dengan warna yang mewakili arah mata angin dan dewa-dewa yang berstana di sana. Bunga putih untuk arah timur (Dewa Iswara), merah untuk selatan (Dewa Brahma), kuning untuk barat (Dewa Mahadewa), dan biru/hijau untuk utara (Dewa Wisnu). Di tengahnya, terdapat 'kembang rampai' yang harum sebagai simbol kebijaksanaan.</p>
      <br/>
      <h2>Lebih dari Sekadar Bunga</h2>
      <p>Selain bunga, Canang Sari juga berisi elemen lain seperti 'porosan' (daun sirih, kapur, dan pinang) yang melambangkan Tri Murti (Brahma, Wisnu, Siwa). Di atasnya diletakkan sejumlah kecil uang ('kepeng' atau 'pis bolong') sebagai simbol 'sari' atau esensi dari aktivitas duniawi. Terakhir, percikan air suci ('tirtha') dan dupa yang menyala melambangkan penyucian dan jembatan antara manusia dengan Tuhan.</p>
      <p>Melalui Canang Sari, umat Hindu diingatkan setiap hari untuk menjaga keseimbangan alam semesta, menghormati semua ciptaan, dan senantiasa bersyukur atas karunia kehidupan.</p>
    `,
  },
];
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