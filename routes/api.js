const express = require('express');
const router = express.Router();
const db = require('../database/db');
const slugify = require('slugify');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Multer config
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../public/uploads');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, Date.now() + ext);
  }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// Auth middleware
const requireAdmin = (req, res, next) => {
  if (req.session && req.session.user) return next();
  res.status(401).json({ error: 'Yetkisiz erişim' });
};

// === PUBLIC API ===

// Tüm kategoriler
router.get('/categories', (req, res) => {
  const cats = db.prepare('SELECT * FROM categories ORDER BY name').all();
  res.json(cats);
});

// Ana sayfa haberleri
router.get('/news', (req, res) => {
  const { category, limit = 20, offset = 0, featured, breaking, search } = req.query;
  let query = `
    SELECT n.*, c.name as category_name, c.slug as category_slug, c.color as category_color
    FROM news n LEFT JOIN categories c ON n.category_id = c.id
    WHERE 1=1
  `;
  const params = [];

  if (category) { query += ' AND c.slug = ?'; params.push(category); }
  if (featured === '1') { query += ' AND n.is_featured = 1'; }
  if (breaking === '1') { query += ' AND n.is_breaking = 1'; }
  if (search) { query += ' AND (n.title LIKE ? OR n.summary LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }

  query += ' ORDER BY n.published_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), parseInt(offset));

  const news = db.prepare(query).all(...params);
  const total = db.prepare('SELECT COUNT(*) as c FROM news').get().c;
  res.json({ news, total });
});

// Tekil haber
router.get('/news/:slug', (req, res) => {
  const news = db.prepare(`
    SELECT n.*, c.name as category_name, c.slug as category_slug, c.color as category_color
    FROM news n LEFT JOIN categories c ON n.category_id = c.id
    WHERE n.slug = ?
  `).get(req.params.slug);

  if (!news) return res.status(404).json({ error: 'Haber bulunamadı' });

  // Görüntülenme sayısını artır
  db.prepare('UPDATE news SET view_count = view_count + 1 WHERE id = ?').run(news.id);

  // İlgili haberler
  const related = db.prepare(`
    SELECT n.*, c.name as category_name, c.color as category_color
    FROM news n LEFT JOIN categories c ON n.category_id = c.id
    WHERE n.category_id = ? AND n.id != ?
    ORDER BY n.published_at DESC LIMIT 4
  `).all(news.category_id, news.id);

  res.json({ news, related });
});

// Ayarlar
router.get('/settings', (req, res) => {
  const settings = db.prepare('SELECT * FROM settings').all();
  const obj = {};
  settings.forEach(s => obj[s.key] = s.value);
  res.json(obj);
});

// Köşe yazarları (public)
router.get('/columnists', (req, res) => {
  const columnists = db.prepare('SELECT * FROM columnists ORDER BY name').all();
  const result = columnists.map(c => {
    const latest = db.prepare(`
      SELECT n.title, n.slug, n.summary, n.published_at
      FROM news n WHERE n.columnist_id = ?
      ORDER BY n.published_at DESC LIMIT 1
    `).get(c.id);
    return { ...c, latest };
  });
  res.json(result);
});

// Köşe yazısı haberleri (public)
router.get('/columns', (req, res) => {
  const { limit = 10, offset = 0 } = req.query;
  const news = db.prepare(`
    SELECT n.*, c.name as category_name, c.color as category_color,
           col.name as columnist_name, col.photo as columnist_photo, col.title as columnist_title
    FROM news n
    LEFT JOIN categories c ON n.category_id = c.id
    LEFT JOIN columnists col ON n.columnist_id = col.id
    WHERE n.columnist_id IS NOT NULL
    ORDER BY n.published_at DESC LIMIT ? OFFSET ?
  `).all(parseInt(limit), parseInt(offset));
  const total = db.prepare('SELECT COUNT(*) as c FROM news WHERE columnist_id IS NOT NULL').get().c;
  res.json({ news, total });
});

// === ADMIN API ===

// Login
router.post('/admin/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Kullanıcı adı veya şifre hatalı' });
  }
  req.session.user = { id: user.id, username: user.username, full_name: user.full_name, role: user.role };
  res.json({ success: true, user: req.session.user });
});

// Logout
router.post('/admin/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

// Session check
router.get('/admin/me', (req, res) => {
  if (req.session && req.session.user) {
    res.json({ user: req.session.user });
  } else {
    res.status(401).json({ error: 'Giriş yapılmamış' });
  }
});

// Dashboard istatistikleri
router.get('/admin/stats', requireAdmin, (req, res) => {
  const totalNews = db.prepare('SELECT COUNT(*) as c FROM news').get().c;
  const totalViews = db.prepare('SELECT SUM(view_count) as s FROM news').get().s || 0;
  const totalCats = db.prepare('SELECT COUNT(*) as c FROM categories').get().c;
  const todayNews = db.prepare("SELECT COUNT(*) as c FROM news WHERE date(published_at) = date('now')").get().c;
  const recentNews = db.prepare(`
    SELECT n.*, c.name as category_name FROM news n
    LEFT JOIN categories c ON n.category_id = c.id
    ORDER BY n.created_at DESC LIMIT 5
  `).all();
  const topNews = db.prepare('SELECT * FROM news ORDER BY view_count DESC LIMIT 5').all();

  res.json({ totalNews, totalViews, totalCats, todayNews, recentNews, topNews });
});

// Haber ekle
router.post('/admin/news', requireAdmin, upload.single('image'), (req, res) => {
  const { title, summary, content, category_id, author, is_featured, is_breaking, image_url, columnist_id } = req.body;

  if (!title || !content) return res.status(400).json({ error: 'Başlık ve içerik zorunludur' });

  let slug = slugify(title, { lower: true, strict: true, locale: 'tr' });
  const existing = db.prepare('SELECT id FROM news WHERE slug = ?').get(slug);
  if (existing) slug = slug + '-' + Date.now();

  let image = image_url || null;
  if (req.file) image = '/uploads/' + req.file.filename;

  const result = db.prepare(`
    INSERT INTO news (title, slug, summary, content, image, category_id, author, is_featured, is_breaking, columnist_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(title, slug, summary || '', content, image, category_id || null, author || 'Editör',
    is_featured === '1' ? 1 : 0, is_breaking === '1' ? 1 : 0, columnist_id || null);

  res.json({ success: true, id: result.lastInsertRowid, slug });
});

// Haber güncelle
router.put('/admin/news/:id', requireAdmin, upload.single('image'), (req, res) => {
  const { title, summary, content, category_id, author, is_featured, is_breaking, image_url } = req.body;
  const { id } = req.params;

  const existing = db.prepare('SELECT * FROM news WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Haber bulunamadı' });

  let image = image_url || existing.image;
  if (req.file) image = '/uploads/' + req.file.filename;

  const { columnist_id } = req.body;
  db.prepare(`
    UPDATE news SET title=?, summary=?, content=?, image=?, category_id=?, author=?,
    is_featured=?, is_breaking=?, columnist_id=? WHERE id=?
  `).run(title, summary || '', content, image, category_id || null, author || 'Editör',
    is_featured === '1' ? 1 : 0, is_breaking === '1' ? 1 : 0, columnist_id || null, id);

  res.json({ success: true });
});

// Haber sil
router.delete('/admin/news/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM news WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// Admin haber listesi
router.get('/admin/news', requireAdmin, (req, res) => {
  const { search, category, page = 1 } = req.query;
  const limit = 15;
  const offset = (page - 1) * limit;
  let query = `SELECT n.*, c.name as category_name FROM news n LEFT JOIN categories c ON n.category_id = c.id WHERE 1=1`;
  const params = [];

  if (search) { query += ' AND (n.title LIKE ? OR n.summary LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  if (category) { query += ' AND n.category_id = ?'; params.push(category); }

  const total = db.prepare(query.replace('SELECT n.*, c.name as category_name', 'SELECT COUNT(*) as c')).get(...params).c;
  query += ' ORDER BY n.published_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const news = db.prepare(query).all(...params);
  res.json({ news, total, pages: Math.ceil(total / limit) });
});

// Kategori ekle/güncelle
router.post('/admin/categories', requireAdmin, (req, res) => {
  const { name, color } = req.body;
  if (!name) return res.status(400).json({ error: 'Kategori adı zorunludur' });
  const slug = slugify(name, { lower: true, strict: true, locale: 'tr' });
  const result = db.prepare('INSERT INTO categories (name, slug, color) VALUES (?, ?, ?)').run(name, slug, color || '#e63946');
  res.json({ success: true, id: result.lastInsertRowid });
});

router.delete('/admin/categories/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM categories WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// Ayar güncelle
router.put('/admin/settings', requireAdmin, (req, res) => {
  const { key, value } = req.body;
  db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value);
  res.json({ success: true });
});

// Şifre değiştir
router.post('/admin/change-password', requireAdmin, (req, res) => {
  const { current_password, new_password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.user.id);
  if (!bcrypt.compareSync(current_password, user.password)) {
    return res.status(400).json({ error: 'Mevcut şifre hatalı' });
  }
  const hash = bcrypt.hashSync(new_password, 10);
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hash, user.id);
  res.json({ success: true });
});

// Köşe yazarları admin CRUD
router.get('/admin/columnists', requireAdmin, (req, res) => {
  const columnists = db.prepare('SELECT * FROM columnists ORDER BY name').all();
  res.json(columnists);
});

router.post('/admin/columnists', requireAdmin, upload.single('photo'), (req, res) => {
  const { name, title, bio, photo_url } = req.body;
  if (!name) return res.status(400).json({ error: 'İsim zorunludur' });
  let photo = photo_url || null;
  if (req.file) photo = '/uploads/' + req.file.filename;
  const result = db.prepare('INSERT INTO columnists (name, title, bio, photo) VALUES (?, ?, ?, ?)').run(name, title || '', bio || '', photo);
  res.json({ success: true, id: result.lastInsertRowid });
});

router.put('/admin/columnists/:id', requireAdmin, upload.single('photo'), (req, res) => {
  const { name, title, bio, photo_url } = req.body;
  const existing = db.prepare('SELECT * FROM columnists WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Bulunamadı' });
  let photo = photo_url || existing.photo;
  if (req.file) photo = '/uploads/' + req.file.filename;
  db.prepare('UPDATE columnists SET name=?, title=?, bio=?, photo=? WHERE id=?').run(name, title || '', bio || '', photo, req.params.id);
  res.json({ success: true });
});

router.delete('/admin/columnists/:id', requireAdmin, (req, res) => {
  db.prepare('UPDATE news SET columnist_id = NULL WHERE columnist_id = ?').run(req.params.id);
  db.prepare('DELETE FROM columnists WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
