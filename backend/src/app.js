const express = require('express');
const cors = require('cors');
const path = require('path');

const authRoutes = require('./routes/auth.routes');
const studentRoutes = require('./routes/student.routes');
const teacherRoutes = require('./routes/teacher.routes');
const adminRoutes = require('./routes/admin.routes');
const { apiLimiter } = require('./middleware/rateLimit');
const { sequelize } = require('./config/database');

const app = express();
const isProd = process.env.NODE_ENV === 'production';

// Trust reverse proxy (Nginx, Cloudflare, Caddy, Render, Heroku)
app.set('trust proxy', 1);
app.disable('x-powered-by');

// ── Security Headers (OWASP baseline) ───────────────────────
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
  if (isProd) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// ── Production-Ready CORS ────────────────────────────────────
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
  : [
      'http://localhost:5173',
      'http://localhost:3000',
      'http://localhost:5000',
      'http://127.0.0.1:5173',
      process.env.FRONTEND_URL,
    ].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (same-origin, server-to-server, mobile)
      if (!origin) return callback(null, true);
      if (!isProd || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('CORS: Ushbu manbadan so\'rovga ruxsat berilmagan'), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
  })
);

app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Global API rate limit
app.use('/api', apiLimiter);

// Static files (uploaded audio, docs) — xavfsiz sarlavhalar bilan
app.use(
  '/uploads',
  express.static(path.join(__dirname, '../uploads'), {
    dotfiles: 'deny',
    setHeaders: (res, filePath) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      const ext = path.extname(filePath).toLowerCase();
      if (!['.webm', '.ogg', '.mp3', '.m4a', '.mp4', '.wav', '.aac', '.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
        res.setHeader('Content-Disposition', 'attachment');
      }
    },
  })
);

// ── Routes ──────────────────────────────────────────────────
app.use('/api/auth',    authRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/teacher', teacherRoutes);
app.use('/api/admin',   adminRoutes);

// ── Health check ────────────────────────────────────────────
app.get('/api/health', async (req, res) => {
  try {
    await sequelize.authenticate();
    res.json({ status: 'OK', db: 'connected', uptime: Math.round(process.uptime()), timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'DEGRADED', db: 'disconnected', timestamp: new Date().toISOString() });
  }
});

// ── 404 handler ─────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Route topilmadi' });
});

// ── Global error handler ────────────────────────────────────
app.use((err, req, res, next) => {
  if (err?.message?.startsWith('CORS:')) {
    return res.status(403).json({ error: err.message });
  }
  if (err?.name === 'MulterError' || err?.message === 'Ushbu fayl formatiga ruxsat berilmagan') {
    return res.status(400).json({ error: err.message });
  }
  console.error('❌ Server xatosi:', isProd ? err.message : (err.stack || err.message));
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    error: isProd && status >= 500 ? 'Ichki server xatosi yuz berdi' : (err.message || 'Server xatosi'),
  });
});

module.exports = app;
