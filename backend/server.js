import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

import { getJwtSecret } from './config/jwt.js';
import { connectDB } from './config/db.js';
import { seedDatabase } from './services/seedService.js';
import { initPlaybackMode } from './services/playbackAuthService.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/authRoutes.js';
import songRoutes from './routes/songRoutes.js';
import artistRoutes from './routes/artistRoutes.js';
import albumRoutes from './routes/albumRoutes.js';
import playlistRoutes from './routes/playlistRoutes.js';
import favouriteRoutes from './routes/favouriteRoutes.js';
import userRoutes from './routes/userRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

// Fast-fail configuration check: verify JWT configuration safely at startup
try {
  getJwtSecret();
} catch (cfgErr) {
  console.error(`[VASUFY Startup Error] ${cfgErr.message}`);
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 5001;
const isProduction = process.env.NODE_ENV === 'production';

// Database Connection
connectDB().then(async (conn) => {
  if (conn) {
    // Seed essential catalog data if empty
    await seedDatabase();
    await initPlaybackMode();
  }
});

// Security Headers (Helmet)
// Disables HTML CSP because API server returns JSON; crossOriginResourcePolicy allows media in /uploads to load on frontend
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// CORS Policy Configuration
const configuredClientUrls = (process.env.CLIENT_URL || '')
  .split(',')
  .map((u) => u.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...configuredClientUrls,
];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, postman, server-to-server)
      if (!origin) return callback(null, true);
      const normalizedOrigin = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(origin) || allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }
      if (isProduction) {
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
      // Permissive only in local development to avoid blocking custom dev ports
      return callback(null, true);
    },
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Serve uploaded media files locally
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Root & Health Check Endpoints
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'VASUFY API Server – Music Without Limits',
    version: '1.0.0',
    docs: '/api/health',
  });
});

app.get('/api/health', (req, res) => {
  const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res.json({
    success: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: Math.round(process.uptime()),
    database: {
      status: dbStatus,
      name: mongoose.connection.name || 'vasufy',
    },
    services: {
      jamendo: 'active',
      storage: process.env.R2_ACCOUNT_ID ? 'cloudflare_r2' : 'local_storage',
    },
  });
});

// Mount Resource Routes
app.use('/api/auth', authRoutes);
app.use('/api/songs', songRoutes);
app.use('/api/tracks', songRoutes); // Compatibility alias
app.use('/api/artists', artistRoutes);
app.use('/api/albums', albumRoutes);
app.use('/api/playlists', playlistRoutes);
app.use('/api/favourites', favouriteRoutes);
app.use('/api/favorites', favouriteRoutes); // Spelling alias
app.use('/api/users', userRoutes);
app.use('/api/admin', adminRoutes);

// Error Handling
app.use(notFound);
app.use(errorHandler);

const server = app.listen(PORT, () => {
  console.log(`[VASUFY Backend] Server running on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
  console.log(`[VASUFY Backend] Health endpoint: http://127.0.0.1:${PORT}/api/health`);
});

// Graceful Shutdown
let isShuttingDown = false;
const gracefulShutdown = (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`\n[VASUFY Backend] Received ${signal}. Starting graceful shutdown...`);

  // Force shutdown if cleanup hangs after 10 seconds
  const forceExitTimer = setTimeout(() => {
    console.error('[VASUFY Backend] Forcefully shutting down after timeout.');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  server.close(async (err) => {
    if (err) {
      console.error('[VASUFY Backend] Error closing HTTP server:', err);
      process.exit(1);
    }
    console.log('[VASUFY Backend] HTTP server closed.');

    try {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close(false);
        console.log('[VASUFY Backend] MongoDB connection closed.');
      }
      console.log('[VASUFY Backend] Graceful shutdown completed.');
      process.exit(0);
    } catch (dbErr) {
      console.error('[VASUFY Backend] Error closing database connection:', dbErr);
      process.exit(1);
    }
  });
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

export default app;
