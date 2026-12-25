import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import promBundle from 'express-prom-bundle';
import { createServer } from 'node:http';
import connectDB from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import foodRoutes from './routes/foodRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { seedInitialFoods } from './config/seedFoods.js';
import { initializeSocketServer } from './realtime/socketServer.js';

dotenv.config();

const app = express();
const requestMetrics = promBundle({
  includeMethod: true,
  includePath: false,
  includeStatusCode: true,
  includeUp: false,
  metricsPath: /^\/metrics(?:\?.*)?\/?$/,
  metricType: 'histogram',
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(requestMetrics);

let initializationPromise;

export function initializeDatabase() {
  if (!initializationPromise) {
    initializationPromise = connectDB()
      .then(seedInitialFoods)
      .catch((error) => {
        initializationPromise = undefined;
        throw error;
      });
  }

  return initializationPromise;
}

// Ensure the database and initial menu are ready before handling any API request.
app.use('/api', async (req, res, next) => {
  try {
    await initializeDatabase();
    next();
  } catch (error) {
    console.error('MongoDB initialization error:', error);
    res.status(503).json({ message: 'Database service is unavailable.' });
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/foods', foodRoutes);
app.use('/api/admin', adminRoutes);

// Test route
app.get('/api', (req, res) => {
  res.json({ message: 'Foodie server is running!' });
});

// Export the HTTP server so both API requests and Socket.IO upgrades use the
// same Express application in local and serverless deployments.
const httpServer = createServer(app);
initializeSocketServer(httpServer);

export { app };
export default httpServer;

