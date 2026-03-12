import 'dotenv/config';
import express, { Application } from 'express';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
import { connectDatabase } from './config/database';
import { initializeSocketIO } from './services/socketService';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware';
import { generalRateLimiter } from './middleware/rateLimitMiddleware';
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import workspaceRoutes from './routes/workspaceRoutes';
import taskRoutes from './routes/taskRoutes';

const app: Application = express();
const httpServer = createServer(app);
const PORT = process.env.PORT || 5000;

// Security Middleware
app.use(helmet());

// CORS Configuration - support multiple origins
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map(origin => origin.trim())
  : ['http://localhost:3000'];

app.use(cors({
  origin: (origin, callback) => {
    // Allow whitelisted origins - return the specific origin
    if (origin && allowedOrigins.includes(origin)) {
      return callback(null, origin); // Return the specific origin, not true
    }

    // Handle requests with no origin (mobile apps, curl, Postman)
    if (!origin) {
      // In development, allow all no-origin requests for testing
      if (process.env.NODE_ENV === 'development') {
        return callback(null, true);
      }

      // In production, reject no-origin requests unless they have an API key
      // TODO: Implement API key middleware for non-browser clients
      return callback(
        new Error('Origin header required in production, or provide valid API key'),
        false
      );
    }

    // Reject all other origins
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true
}));

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Apply global rate limiting (protects all endpoints)
app.use(generalRateLimiter);

// Health check route
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/workspaces', workspaceRoutes);
app.use('/api', taskRoutes);

// Error handling middleware (must be after routes)
app.use(notFoundHandler);
app.use(errorHandler);

// Start server function
export const startServer = async () => {
  try {
    // Connect to database
    await connectDatabase();

    // Initialize Socket.IO
    initializeSocketIO(httpServer);

    httpServer.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Only start server if this file is run directly
if (require.main === module) {
  startServer();
}

export default app;
export { httpServer };
