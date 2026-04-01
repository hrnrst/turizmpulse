feat: TurizmPulse haber portalı — ilk sürüm
Modern bir turizm & seyahat haber portalı. Express.js + SQLite tabanlı
full-stack uygulama; haber yönetimi, köşe yazıları ve zengin admin paneli içerir.

Özellikler:
- Anasayfa: otomatik geçişli featured haber slaytı, son haberler grid'i,
  köşe yazarı kartları, en çok okunanlar ve son haberler sidebar widget'ları
- Kategori sayfaları ve haber detay sayfası (ilgili haberler ile)
- Son dakika haber bandı (kayan yazı)
- Haber arama
- Admin paneli: dashboard istatistikleri, haber ekle/düzenle/sil,
  köşe yazarı yönetimi, kategori yönetimi, site ayarları, şifre değiştirme
- Görsel yükleme (dosya veya URL)
- İçerik editörü (rich text toolbar)
- Session tabanlı kimlik doğrulama (bcrypt)

Teknoloji:
- Backend: Node.js, Express.js, better-sqlite3, bcryptjs, multer, slugify
- Frontend: Vanilla HTML/CSS/JS (Inter font, CSS değişkenleri)
- DB: SQLite (kategoriler, haberler, köşe yazarları, kullanıcılar, ayarlar)
