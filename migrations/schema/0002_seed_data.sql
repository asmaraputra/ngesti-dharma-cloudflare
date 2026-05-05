-- Seed Articles
INSERT INTO articles (id, slug, title, author, date, imageUrl, excerpt, content) VALUES
(
  'upacara-piodalan',
  'upacara-piodalan',
  'Upacara Piodalan: Merayakan Hari Jadi Pura',
  'Jero Mangku',
  '2024-07-15',
  'https://images.unsplash.com/photo-1588133529429-a543a24145a8?q=80&w=800&auto=format&fit=crop',
  'Piodalan adalah upacara penting yang merayakan hari jadi pura. Pelajari makna dan prosesi di balik perayaan suci ini.',
  '<h2>Memahami Makna Piodalan</h2><p>Piodalan, atau yang sering disebut pujawali, adalah upacara suci dalam agama Hindu di Bali untuk memperingati hari jadi sebuah pura. Perayaan ini didasarkan pada perhitungan kalender Pawukon Bali yang memiliki siklus 210 hari. Setiap pura memiliki hari piodalan yang spesifik, menjadikannya momen yang sangat dinanti oleh umat setempat.</p><p>Upacara ini bukan sekadar perayaan, melainkan sebuah momen untuk menyucikan kembali pura, baik secara sekala (dunia nyata) maupun niskala (dunia spiritual). Umat Hindu percaya bahwa pada saat piodalan, para dewa dan manifestasi Ida Sang Hyang Widhi Wasa turun ke pura untuk memberkati umat. Ini adalah waktu untuk introspeksi, doa, dan memperkuat ikatan komunal.</p><br/><h2>Rangkaian Prosesi</h2><p>Prosesi piodalan biasanya berlangsung selama beberapa hari dan melibatkan serangkaian ritual yang kompleks dan indah. Dimulai dengan upacara ''ngentegang'' atau pembersihan, dilanjutkan dengan berbagai persembahan (banten) yang disiapkan dengan cermat oleh masyarakat. Puncak acara diisi dengan persembahyangan bersama yang dipimpin oleh pemangku atau pedanda.</p><p>Selama piodalan, suasana pura menjadi sangat hidup. Gamelan, tarian sakral seperti Rejang atau Baris, dan kidung suci mengiringi jalannya upacara, menciptakan atmosfer yang khusyuk dan magis. Ini adalah kesempatan bagi seluruh komunitas untuk berkumpul, bergotong royong, dan berbagi dalam spiritualitas.</p>'
),
(
  'filosofi-canang-sari',
  'filosofi-canang-sari',
  'Filosofi di Balik Canang Sari',
  'Putu Wijaya',
  '2024-06-28',
  'https://images.unsplash.com/photo-1603989989813-0a7c3dcb140a?q=80&w=800&auto=format&fit=crop',
  'Canang Sari adalah persembahan harian umat Hindu Bali. Temukan filosofi mendalam di balik setiap elemennya.',
  '<h2>Simbol Keseimbangan dan Syukur</h2><p>Canang Sari adalah salah satu persembahan paling ikonik dalam tradisi Hindu Bali. Dibuat setiap hari, canang merupakan wujud rasa syukur dan terima kasih kepada Ida Sang Hyang Widhi Wasa. Setiap elemen di dalamnya memiliki makna filosofis yang mendalam.</p><p>Alas canang yang terbuat dari janur (daun kelapa muda) berbentuk segi empat melambangkan kekuatan ''Ardha Candra''. Di atasnya, disusun bunga-bunga dengan warna yang mewakili arah mata angin dan dewa-dewa yang berstana di sana. Bunga putih untuk arah timur (Dewa Iswara), merah untuk selatan (Dewa Brahma), kuning untuk barat (Dewa Mahadewa), dan biru/hijau untuk utara (Dewa Wisnu). Di tengahnya, terdapat ''kembang rampai'' yang harum sebagai simbol kebijaksanaan.</p><br/><h2>Lebih dari Sekadar Bunga</h2><p>Selain bunga, Canang Sari juga berisi elemen lain seperti ''porosan'' (daun sirih, kapur, dan pinang) yang melambangkan Tri Murti (Brahma, Wisnu, Siwa). Di atasnya diletakkan sejumlah kecil uang (''kepeng'' atau ''pis bolong'') sebagai simbol ''sari'' atau esensi dari aktivitas duniawi. Terakhir, percikan air suci (''tirtha'') dan dupa yang menyala melambangkan penyucian dan jembatan antara manusia dengan Tuhan.</p><p>Melalui Canang Sari, umat Hindu diingatkan setiap hari untuk menjaga keseimbangan alam semesta, menghormati semua ciptaan, dan senantiasa bersyukur atas karunia kehidupan.</p>'
);

-- Seed Gallery Images
INSERT INTO gallery_images (id, src, alt) VALUES
('1', 'https://images.unsplash.com/photo-1573792339811-85a492c6f375?q=80&w=800&auto=format&fit=crop', 'Pura Ulun Danu Beratan at sunrise'),
('2', 'https://images.unsplash.com/photo-1598813538954-010335154563?q=80&w=800&auto=format&fit=crop', 'Detailed shot of a Balinese offering'),
('3', 'https://images.unsplash.com/photo-1582623944823-6b6a41a0297a?q=80&w=800&auto=format&fit=crop', 'A woman in traditional attire preparing offerings'),
('4', 'https://images.unsplash.com/photo-1537953773345-d1ab43d3d347?q=80&w=800&auto=format&fit=crop', 'The grand entrance gate of a Balinese temple'),
('5', 'https://images.unsplash.com/photo-1604928141068-a2d07a475b73?q=80&w=800&auto=format&fit=crop', 'Procession of Balinese women carrying offerings on their heads'),
('6', 'https://images.unsplash.com/photo-1618177401329-6b27f8f8c95e?q=80&w=800&auto=format&fit=crop', 'A colorful Canang Sari offering on the ground'),
('7', 'https://images.unsplash.com/photo-1587542989595-a1c888a00511?q=80&w=800&auto=format&fit=crop', 'A serene view of Tirta Empul temple'),
('8', 'https://images.unsplash.com/photo-1608428212910-65872515a4a3?q=80&w=800&auto=format&fit=crop', 'Intricate stone carvings of deities on a temple wall'),
('9', 'https://images.unsplash.com/photo-1590892892349-711380344423?q=80&w=800&auto=format&fit=crop', 'A priest sprinkling holy water during a ceremony'),
('10', 'https://images.unsplash.com/photo-1590241839211-a23a23351834?q=80&w=800&auto=format&fit=crop', 'The split gate (Candi Bentar) of a temple against a blue sky'),
('11', 'https://images.unsplash.com/photo-1599166179922-2a2e1b4b54a2?q=80&w=800&auto=format&fit=crop', 'A peaceful inner courtyard of a Balinese temple'),
('12', 'https://images.unsplash.com/photo-1611142149423-88a4d55104a8?q=80&w=800&auto=format&fit=crop', 'A Barong mask, a symbol of Balinese mythology');
