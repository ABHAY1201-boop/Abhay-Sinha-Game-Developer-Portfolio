require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
// Maximum size for one uploaded media file. Default: 20 GB.
// IMPORTANT: an existing .env value overrides this default. Set MAX_UPLOAD_MB=20480
// in .env (or remove an older smaller value) and restart the server.
const parsedUploadLimit = Number.parseInt(process.env.MAX_UPLOAD_MB || '20480', 10);
const MAX_UPLOAD_MB = Number.isFinite(parsedUploadLimit) && parsedUploadLimit > 0 ? parsedUploadLimit : 20480;
const ROOT = __dirname;
// Set PORTFOLIO_DATA_DIR to a mounted persistent volume in production (e.g. /var/data).
const DATA_DIR = process.env.PORTFOLIO_DATA_DIR ? path.resolve(process.env.PORTFOLIO_DATA_DIR) : ROOT;
const STORE = path.join(DATA_DIR, 'data', 'store.json');
const UPLOADS = path.join(DATA_DIR, 'uploads');
const JWT_SECRET = process.env.JWT_SECRET;
if (process.env.NODE_ENV === 'production') {
  if (!JWT_SECRET || JWT_SECRET.length < 32) throw new Error('Production requires JWT_SECRET with at least 32 characters.');
  if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 16) throw new Error('Production requires ADMIN_PASSWORD with at least 16 characters.');
}
fs.mkdirSync(path.dirname(STORE), { recursive: true });
fs.mkdirSync(UPLOADS, { recursive: true });
if (!fs.existsSync(STORE)) fs.writeFileSync(STORE, JSON.stringify({ projects: [], messages: [], settings: {} }, null, 2));

function readStore() { return JSON.parse(fs.readFileSync(STORE, 'utf8')); }
function writeStore(data) { fs.writeFileSync(STORE, JSON.stringify(data, null, 2)); }
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(UPLOADS));
app.use(express.static(path.join(ROOT, 'public')));

const contactLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many submissions. Please try again later.' } });
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: 'draft-7', legacyHeaders: false });
function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  try { req.admin = jwt.verify(token, JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Authentication required.' }); }
}
const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, UPLOADS),
  filename: (_, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '-')}`)
});
const upload = multer({ storage, limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024 }, fileFilter: (_, file, cb) => {
  const ok = /^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm|quicktime)|application\/pdf)$/.test(file.mimetype);
  cb(ok ? null : new Error('Only images, MP4/WebM/MOV videos, and PDF files are allowed.'), ok);
}});

app.get('/api/health', (_, res) => res.json({ status: 'ok', service: 'Abhay Sinha Portfolio API', maxUploadMB: MAX_UPLOAD_MB, maxUploadGB: Number((MAX_UPLOAD_MB / 1024).toFixed(2)) }));
app.get('/api/projects', (_, res) => res.json(readStore().projects.filter(p => p.visible !== false)));
app.get('/api/admin/projects', auth, (_, res) => res.json(readStore().projects));
app.get('/api/settings', (_, res) => {
  const settings = { ...(readStore().settings || {}) };
  // Never guess which project a video belongs to from upload timestamps.
  // Only return explicitly assigned, independently persisted showcase settings.
  for (const key of ['rhythmParryVideo', 'offensiveParryVideo']) {
    const value = settings[key];
    if (value && (!value.startsWith('/uploads/') || !fs.existsSync(path.join(UPLOADS, path.basename(value))))) {
      delete settings[key];
    }
  }
  res.json(settings);
});
app.post('/api/contact', contactLimiter, (req, res) => {
  const { name, email, subject = '', message, website = '' } = req.body || {};
  if (website) return res.status(400).json({ error: 'Invalid submission.' }); // honeypot
  if (!name || !email || !message || !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Please provide a valid name, email and message.' });
  const store = readStore();
  store.messages.unshift({ id: Date.now().toString(36), name: String(name).slice(0,100), email: String(email).slice(0,160), subject: String(subject).slice(0,160), message: String(message).slice(0,5000), createdAt: new Date().toISOString(), read: false });
  writeStore(store);
  res.status(201).json({ message: 'Thanks — your message has been received.' });
});
app.post('/api/admin/login', loginLimiter, async (req, res) => {
  const { username, password } = req.body || {};
  const expectedUser = process.env.ADMIN_USERNAME || 'admin';
  const expectedPass = process.env.ADMIN_PASSWORD || 'change-this-password-before-deployment';
  if (username !== expectedUser || !await bcrypt.compare(String(password || ''), await bcrypt.hash(expectedPass, 10))) return res.status(401).json({ error: 'Invalid credentials.' });
  const token = jwt.sign({ username }, JWT_SECRET, { expiresIn: '8h' });
  res.json({ token, username });
});
app.get('/api/admin/messages', auth, (_, res) => res.json(readStore().messages));
app.patch('/api/admin/messages/:id', auth, (req, res) => {
  const s = readStore(); const m = s.messages.find(x => x.id === req.params.id);
  if (!m) return res.status(404).json({ error: 'Message not found.' });
  m.read = !!req.body.read; writeStore(s); res.json(m);
});
app.delete('/api/admin/messages/:id', auth, (req, res) => {
  const s = readStore(); s.messages = s.messages.filter(x => x.id !== req.params.id); writeStore(s); res.status(204).end();
});
app.post('/api/admin/projects', auth, (req, res) => {
  const { title, slug, summary = '', description = '', status = 'Prototype', visible = true } = req.body || {};
  if (!title || !slug) return res.status(400).json({ error: 'Title and slug are required.' });
  const s = readStore(); const p = { id: Date.now().toString(36), title, slug, summary, description, status, visible: !!visible, media: [], updatedAt: new Date().toISOString() };
  s.projects.push(p); writeStore(s); res.status(201).json(p);
});
app.put('/api/admin/projects/:id', auth, (req, res) => {
  const s = readStore(); const p = s.projects.find(x => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: 'Project not found.' });
  Object.assign(p, req.body, { id: p.id, updatedAt: new Date().toISOString() }); writeStore(s); res.json(p);
});
app.delete('/api/admin/projects/:id', auth, (req, res) => {
  const s = readStore(); s.projects = s.projects.filter(x => x.id !== req.params.id); writeStore(s); res.status(204).end();
});
app.post('/api/admin/upload', auth, upload.single('media'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Choose a file to upload.' });
  const url = `/uploads/${req.file.filename}`;
  const projectKey = req.body.project === 'offensiveParryVideo' ? 'offensiveParryVideo' : 'rhythmParryVideo';
  if (req.file.mimetype.startsWith('video/')) { const store = readStore(); store.settings = { ...(store.settings || {}), [projectKey]: url }; writeStore(store); }
  res.status(201).json({ url, filename: req.file.originalname, mimetype: req.file.mimetype, size: req.file.size, project: projectKey });
});
app.put('/api/admin/settings', auth, (req, res) => {
  const s = readStore(); s.settings = { ...(s.settings || {}), ...req.body }; writeStore(s); res.json(s.settings);
});
app.use((err, req, res, next) => {
  console.error(err);
  if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: `This file exceeds the configured ${MAX_UPLOAD_MB} MB upload limit. Set MAX_UPLOAD_MB=20480 in .env and restart the server to allow files up to 20 GB.` });
  }
  res.status(400).json({ error: err.message || 'Request failed.' });
});
app.get('*', (req, res) => res.sendFile(path.join(ROOT, 'public', 'index.html')));
app.listen(PORT, '0.0.0.0', () => console.log(`Portfolio listening on port ${PORT} | Data directory: ${DATA_DIR} | Maximum upload: ${MAX_UPLOAD_MB} MB (${(MAX_UPLOAD_MB / 1024).toFixed(2)} GB)`));
