import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createLogger } from './utils/logger.js';
import { initializeDatabase } from './data/database.js';
import businessRoutes from './routes/businesses.js';
import evaluationRoutes from './routes/evaluation.js';
import websiteRoutes from './routes/websites.js';
import deploymentRoutes from './routes/deployment.js';

// Load environment variables
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.BACKEND_PORT || 3001;
const logger = createLogger('Server');

// Middleware
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Static files for generated sites preview
app.use('/generated-sites', express.static(path.join(__dirname, '../generated-sites')));

// Request logging middleware
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    offlineMode: isOfflineMode(),
    version: '1.0.0'
  });
});

// Check if running in offline mode
function isOfflineMode() {
  const hasOpenAI = !!process.env.OPENAI_API_KEY;
  const hasAnthropic = !!process.env.ANTHROPIC_API_KEY;
  const forceOffline = process.env.OFFLINE_MODE === 'true';
  return forceOffline || (!hasOpenAI && !hasAnthropic);
}

// API Routes
app.use('/api/businesses', businessRoutes);
app.use('/api/evaluation', evaluationRoutes);
app.use('/api/websites', websiteRoutes);
app.use('/api/deployment', deploymentRoutes);

// System status endpoint
app.get('/api/status', (req, res) => {
  res.json({
    offlineMode: isOfflineMode(),
    aiProvider: process.env.AI_PROVIDER || 'openai',
    hasGoogleMapsKey: !!process.env.GOOGLE_MAPS_API_KEY,
    hasYelpKey: !!process.env.YELP_API_KEY,
    deployProvider: process.env.SITE_DEPLOY_PROVIDER || 'netlify',
    hasDeploymentCredentials: !!(process.env.NETLIFY_ACCESS_TOKEN || process.env.VERCEL_TOKEN)
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found', path: req.path });
});

// Initialize database and start server
async function startServer() {
  try {
    await initializeDatabase();
    logger.info('Database initialized successfully');

    app.listen(PORT, () => {
      logger.info(`Server running on http://localhost:${PORT}`);
      logger.info(`Offline mode: ${isOfflineMode()}`);
      if (isOfflineMode()) {
        logger.info('Running with seed data - no API keys required');
      }
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
