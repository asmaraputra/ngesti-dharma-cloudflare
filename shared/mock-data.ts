import type { User, Chat, ChatMessage, Article, GalleryImage } from './types';
export const MOCK_USERS: User[] = [
  { id: 'u1', name: 'User A' },
  { id: 'u2', name: 'User B' }
];
export const MOCK_CHATS: Chat[] = [
  { id: 'c1', title: 'General' },
];
export const MOCK_CHAT_MESSAGES: ChatMessage[] = [
  { id: 'm1', chatId: 'c1', userId: 'u1', text: 'Hello', ts: Date.now() },
];
export const MOCK_ARTICLES: Article[] = [
  {
    id: 'upacara-piodalan',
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
    id: 'filosofi-canang-sari',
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
export const MOCK_GALLERY_IMAGES: GalleryImage[] = [
  { id: '1', src: 'https://images.unsplash.com/photo-1587972981425-1a85b1a62a83?q=80&w=800&auto=format&fit=crop', alt: 'Detail arsitektur Pura' },
  { id: '2', src: 'https://images.unsplash.com/photo-1593693397638-79b607ead5a5?q=80&w=800&auto=format&fit=crop', alt: 'Gerbang utama Pura' },
  { id: '3', src: 'https://images.unsplash.com/photo-1547483238-f400e657b3c2?q=80&w=800&auto=format&fit=crop', alt: 'Umat sedang bersembahyang' },
  { id: '4', src: 'https://images.unsplash.com/photo-1603989989813-0a7c3dcb140a?q=80&w=800&auto=format&fit=crop', alt: 'Canang Sari persembahan' },
  { id: '5', src: 'https://images.unsplash.com/photo-1588133529429-a543a24145a8?q=80&w=800&auto=format&fit=crop', alt: 'Suasana upacara Piodalan' },
  { id: '6', src: 'https://images.unsplash.com/photo-1519181245277-cffeb31da2e3?q=80&w=800&auto=format&fit=crop', alt: 'Pura di tepi danau' },
  { id: '7', src: 'https://images.unsplash.com/photo-1618091453913-b57d994c122c?q=80&w=800&auto=format&fit=crop', alt: 'Patung penjaga di Pura' },
  { id: '8', src: 'https://images.unsplash.com/photo-1559938241-95383b38d2b7?q=80&w=800&auto=format&fit=crop', alt: 'Prosesi upacara Melasti' },
  { id: '9', src: 'https://images.unsplash.com/photo-1569843834732-94387c1f500c?q=80&w=800&auto=format&fit=crop', alt: 'Anak-anak Bali dalam pakaian adat' },
  { id: '10', src: 'https://images.unsplash.com/photo-1558992028-b83a82f44a32?q=80&w=800&auto=format&fit=crop', alt: 'Tari Kecak di Pura' },
  { id: '11', src: 'https://images.unsplash.com/photo-1621333478333-a2a8753a00a2?q=80&w=800&auto=format&fit=crop', alt: 'Pemandangan Pura saat senja' },
  { id: '12', src: 'https://images.unsplash.com/photo-1570677345915-d72a05ef332f?q=80&w=800&auto=format&fit=crop', alt: 'Detail ukiran kayu di Pura' },
];