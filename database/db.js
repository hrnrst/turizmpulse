const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');

const db = new Database(path.join(__dirname, 'turizmgazetesi.db'));

// Tabloları oluştur
db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    color TEXT DEFAULT '#e63946',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS news (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    summary TEXT,
    content TEXT NOT NULL,
    image TEXT,
    category_id INTEGER,
    author TEXT DEFAULT 'Editör',
    is_featured INTEGER DEFAULT 0,
    is_breaking INTEGER DEFAULT 0,
    view_count INTEGER DEFAULT 0,
    published_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id)
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    full_name TEXT,
    role TEXT DEFAULT 'editor',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS columnists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    title TEXT,
    bio TEXT,
    photo TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// news tablosuna columnist_id ekle (zaten varsa hata vermez)
try { db.exec('ALTER TABLE news ADD COLUMN columnist_id INTEGER REFERENCES columnists(id)'); } catch(e) {}

// Varsayılan kategoriler
const categoryCount = db.prepare('SELECT COUNT(*) as c FROM categories').get();
if (categoryCount.c === 0) {
  const insertCat = db.prepare('INSERT INTO categories (name, slug, color) VALUES (?, ?, ?)');
  insertCat.run('Otel & Konaklama', 'otel-konaklama', '#e63946');
  insertCat.run('Havacılık', 'havacilik', '#457b9d');
  insertCat.run('Destinasyon', 'destinasyon', '#2d6a4f');
  insertCat.run('Gastronomi', 'gastronomi', '#f4a261');
  insertCat.run('Kongre & Etkinlik', 'kongre-etkinlik', '#9b5de5');
  insertCat.run('Kruvaziyer', 'kruvaziyer', '#0077b6');
  insertCat.run('Ekonomi', 'ekonomi', '#023e8a');
  insertCat.run('Genel', 'genel', '#6c757d');
}

// Varsayılan admin kullanıcısı
const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get();
if (userCount.c === 0) {
  const hash = bcrypt.hashSync('admin123', 10);
  db.prepare('INSERT INTO users (username, password, full_name, role) VALUES (?, ?, ?, ?)').run('admin', hash, 'Sistem Yöneticisi', 'admin');
}

// Varsayılan ayarlar
const settingCount = db.prepare('SELECT COUNT(*) as c FROM settings').get();
if (settingCount.c === 0) {
  const setSetting = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)');
  setSetting.run('site_name', 'TurizmPulse');
  setSetting.run('site_tagline', "Turizmin Sesi, Sektörün Gözü");
  setSetting.run('breaking_news', 'Türkiye turizm geliri 2024 yılında rekor kırdı! | Antalya yeni sezona hazır | İstanbul MICE turizminde zirvede');
}

// Demo haberler
const newsCount = db.prepare('SELECT COUNT(*) as c FROM news').get();
if (newsCount.c === 0) {
  const insertNews = db.prepare(`
    INSERT INTO news (title, slug, summary, content, image, category_id, author, is_featured, is_breaking, view_count)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertNews.run(
    'Türkiye 2024 Yılında 60 Milyon Turisti Ağırladı',
    'turkiye-2024-yilinda-60-milyon-turisti-agirladi',
    'Kültür ve Turizm Bakanlığı açıkladığı son rakamlara göre Türkiye, 2024 yılını büyük bir başarıyla kapattı.',
    '<p>Kültür ve Turizm Bakanlığı açıkladığı son rakamlara göre Türkiye, 2024 yılını büyük bir başarıyla kapattı. Ülkemizi ziyaret eden turist sayısı 60 milyonu aşarken, turizm gelirleri de tarihi bir rekor kırdı.</p><p>Bakan yaptığı açıklamada: "Bu rakamlar, Türkiye turizminin ne denli güçlü bir yapıya sahip olduğunu gözler önüne sermektedir. Sektörümüzün tüm paydaşlarını bu başarıda pay sahibidir" dedi.</p><p>Antalya, İstanbul ve Muğla en çok ziyaret edilen destinasyonlar arasında yer alırken, iç turizm de kayda değer bir artış gösterdi.</p>',
    'https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?w=800&q=80',
    1, 'Haber Merkezi', 1, 1, 4521
  );

  insertNews.run(
    'Antalya Havalimanı Kapasite Artırımına Gidiyor',
    'antalya-havalimani-kapasite-artirima-gidiyor',
    'DHMİ, Antalya Havalimanı\'nın yolcu kapasitesini 2025 yılı sonuna kadar yüzde 40 artırmayı hedefliyor.',
    '<p>DHMİ, Antalya Havalimanı\'nın yolcu kapasitesini 2025 yılı sonuna kadar yüzde 40 artırmayı hedefliyor. Bu kapsamda yeni terminal binası ve apron genişletme çalışmaları başlatılıyor.</p><p>Yapılacak yatırımların toplam değerinin 500 milyon Euro olması bekleniyor. Projenin tamamlanmasıyla havalimanının yıllık kapasitesi 40 milyondan 56 milyon yolcuya çıkacak.</p>',
    'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=800&q=80',
    2, 'Havacılık Masası', 1, 0, 3210
  );

  insertNews.run(
    'İstanbul\'da Yeni 5 Yıldızlı Otel Açıldı',
    'istanbul-yeni-5-yildizli-otel-acildi',
    'Boğaz manzaralı lüks otel, 350 oda kapasitesiyle hizmet vermeye başladı.',
    '<p>Boğaz\'ın eşsiz manzarasına sahip yeni lüks otel kapılarını açtı. 350 oda kapasitesiyle hizmet verecek olan tesis, dünya standartlarında SPA, konferans salonu ve restoranlarıyla öne çıkıyor.</p><p>Otelin genel müdürü, "İstanbul\'un tarihi dokusuna saygı gösteren modern mimarimizle misafirlerimize unutulmaz bir deneyim yaşatmayı hedefliyoruz" dedi.</p>',
    'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800&q=80',
    1, 'Turizm Editörü', 1, 0, 2890
  );

  insertNews.run(
    'Türk Mutfağı Dünya Gastronomisinde Zirveye Oynuyor',
    'turk-mutfagi-dunya-gastronomisinde-zirveye-oynuyor',
    'UNESCO\'nun gastronomi şehirleri listesine giren Gaziantep, dünya mutfakları arasında fark yaratıyor.',
    '<p>UNESCO\'nun gastronomi şehirleri listesine giren Gaziantep, baklavası ve kebaplarıyla dünya mutfakları arasında fark yaratıyor. Türk mutfağı dünya genelinde artan bir ilgiyle karşılanıyor.</p><p>Son yıllarda yurt dışında açılan Türk restoranlarının sayısı yüzde 35 artış gösterirken, yabancı turistlerin ülkemize ziyaretlerinde gastronomi deneyimini ön planda tuttuğu görülüyor.</p>',
    'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=800&q=80',
    4, 'Gastronomi Editörü', 0, 0, 1876
  );

  insertNews.run(
    'Kapadokya\'da Turist Rekoru Kırıldı',
    'kapadokya-turist-rekoru-kirildi',
    'Peri bacaları ve sıcak hava balonlarıyla ünlü Kapadokya, bu yıl rekor sayıda turist ağırladı.',
    '<p>Türkiye\'nin eşsiz doğal güzelliklerinden Kapadokya, bu yıl rekor sayıda turist ağırladı. Nevşehir Kültür ve Turizm İl Müdürlüğü\'nün açıkladığı verilere göre bölgeye gelen turist sayısı geçen yıla kıyasla yüzde 28 arttı.</p><p>Özellikle balon turlarına olan talep her geçen yıl katlanarak artmaya devam ediyor. Bölgedeki tesis sayısı da bu artışa paralel olarak yükseliyor.</p>',
    'https://images.unsplash.com/photo-1570939274717-7eda259b50ed?w=800&q=80',
    3, 'Destinasyon Editörü', 0, 1, 3450
  );

  insertNews.run(
    'Akdeniz Kruvaziyer Sezonu Başladı',
    'akdeniz-kruvaziyer-sezonu-basladi',
    'Bu yıl Akdeniz rotalarında 180\'den fazla gemi sefer yapacak, Türk limanları yoğun ziyaretçi bekliyor.',
    '<p>Akdeniz kruvaziyer sezonu resmen başladı. Bu yıl bölgede sefer yapacak gemi sayısı 180\'i aşarken, Türkiye\'nin kruvaziyer limanları yoğun bir sezon hazırlığında.</p><p>İstanbul, Kuşadası ve Bodrum başta olmak üzere Türk limanlarının bu yıl 5 milyonun üzerinde kruvaziyer yolcusu ağırlaması bekleniyor.</p>',
    'https://images.unsplash.com/photo-1548574505-5e239809ee19?w=800&q=80',
    6, 'Kruvaziyer Masası', 0, 0, 1234
  );

  insertNews.run(
    'Turizm Sektöründe Dijital Dönüşüm Hız Kazanıyor',
    'turizm-sektorunde-dijital-donusum-hiz-kazaniyor',
    'Yapay zeka ve büyük veri teknolojileri, turizm işletmelerinin verimliliğini artırıyor.',
    '<p>Turizm sektöründe dijital dönüşüm hız kazanırken, yapay zeka ve büyük veri teknolojilerinin kullanımı giderek yaygınlaşıyor. Otel ve seyahat acentelerinin dijital yatırımları son iki yılda ikiye katlandı.</p><p>Sektör temsilcileri, dijitalleşmenin müşteri memnuniyetini artırırken operasyonel maliyetleri de düşürdüğünü belirtiyor.</p>',
    'https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&q=80',
    7, 'Teknoloji Editörü', 0, 0, 987
  );

  insertNews.run(
    'İzmir\'de Uluslararası Turizm Kongresi Düzenlenecek',
    'izmirde-uluslararasi-turizm-kongresi-duzenlenecek',
    '50 ülkeden 3.000\'den fazla turizm profesyonelini buluşturacak kongre Mayıs ayında gerçekleşecek.',
    '<p>50 ülkeden 3.000\'den fazla turizm profesyonelini buluşturacak Uluslararası Turizm Kongresi, Mayıs ayında İzmir\'de gerçekleştirilecek. Kongrede sürdürülebilir turizm, dijital dönüşüm ve destinasyon yönetimi gibi konular ele alınacak.</p><p>İzmir Büyükşehir Belediyesi\'nin ev sahipliği yapacağı etkinlik, şehrin MICE turizm potansiyelini de ön plana çıkaracak.</p>',
    'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&q=80',
    5, 'Kongre Masası', 0, 0, 654
  );
}

// Varsayılan köşe yazarları
const columnistCount = db.prepare('SELECT COUNT(*) as c FROM columnists').get();
if (columnistCount.c === 0) {
  const insertCol = db.prepare('INSERT INTO columnists (name, title, bio, photo) VALUES (?, ?, ?, ?)');
  insertCol.run('Ahmet Yılmaz', 'Turizm Ekonomisti', 'Turizm ekonomisi ve sektör analizleri üzerine 15 yıldır yazılar kaleme alan deneyimli bir ekonomist.', 'https://randomuser.me/api/portraits/men/32.jpg');
  insertCol.run('Selin Kaya', 'Seyahat Yazarı', 'Dünyanın dört bir yanını gezen, destinasyon analizleri ve seyahat trendleri üzerine uzmanlaşmış gazeteci.', 'https://randomuser.me/api/portraits/women/44.jpg');
  insertCol.run('Murat Demir', 'Otelcilik Uzmanı', 'Otelcilik ve konaklama sektörünün içinden biri olarak sektörel gelişmeleri ve geleceğini yorumluyor.', 'https://randomuser.me/api/portraits/men/55.jpg');
}

module.exports = db;
