/**
 * Unit tests for AuthController edge cases
 */

import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import express from 'express';
import User from '../models/User';
import PasswordReset from '../models/PasswordReset';
import { authController } from './authController';
import { validateMiddleware } from '../middleware/validateMiddleware';
import { authRateLimiter } from '../middleware/rateLimitMiddleware';
import {
  registerSchema,
  loginSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
} from '../validation/authSchemas';



// Create test app
const testApp = express();
testApp.use(express.json());
testApp.use(express.urlencoded({ extended: true }));

// Auth routes with rate limiting for rate limit tests
testApp.post(
  '/api/auth/register',
  authRateLimiter,
  validateMiddleware(registerSchema),
  authController.register.bind(authController)
);
testApp.post(
  '/api/auth/login',
  authRateLimiter,
  validateMiddleware(loginSchema),
  authController.login.bind(authController)
);

// Create separate app without rate limiting for other tests
const testAppNoRateLimit = express();
testAppNoRateLimit.use(express.json());
testAppNoRateLimit.use(express.urlencoded({ extended: true }));

testAppNoRateLimit.post(
  '/api/auth/request-password-reset',
  validateMiddleware(requestPasswordResetSchema),
  authController.requestPasswordReset.bind(authController)
);
testAppNoRateLimit.post(
  '/api/auth/reset-password',
  validateMiddleware(resetPasswordSchema),
  authController.resetPassword.bind(authController)
);

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();
  
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  
  await mongoose.connect(mongoUri);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

afterEach(async () => {
  await User.deleteMany({});
  await PasswordReset.deleteMany({});
});

describe('Authentication Edge Cases', () => {
  describe('Duplicate email registration', () => {
    test('should return specific error when registering with existing email', async () => {
      const userData = {
        email: 'test@example.com',
        password: 'password123',
        name: 'Test User',
      };

      // Register first user
      await request(testApp)
        .post('/api/auth/register')
        .send(userData);

      // Try to register again with same email
      const response = await request(testApp)
        .post('/api/auth/register')
        .send(userData);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('USER_EXISTS');
      expect(response.body.error.message).toContain('already exists');
    });
  });

  describe('Rate limiting', () => {
    test('should block excessive login attempts', async () => {
      const loginData = {
        email: 'test@example.com',
        password: 'wrongpassword',
      };

      // Make 5 login attempts (the limit)
      for (let i = 0; i < 5; i++) {
        await request(testApp)
          .post('/api/auth/login')
          .send(loginData);
      }

      // 6th attempt should be rate limited
      const response = await request(testApp)
        .post('/api/auth/login')
        .send(loginData);

      expect(response.status).toBe(429);
      expect(response.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    });
  });

  describe('Password reset tokens', () => {
    test('should reject expired reset tokens', async () => {
      const user = new User({
        email: 'test@example.com',
        password: 'password123',
        name: 'Test User',
      });
      await user.save();

      // Create an expired token (expired 1 hour ago)
      const expiredToken = new PasswordReset({
        user: user._id,
        token: 'expired-token-123',
        expiresAt: new Date(Date.now() - 60 * 60 * 1000),
        used: false,
      });
      await expiredToken.save();

      const response = await request(testAppNoRateLimit)
        .post('/api/auth/reset-password')
        .send({
          token: 'expired-token-123',
          newPassword: 'newpassword123',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_RESET_TOKEN');
    });

    test('should reject invalid reset tokens', async () => {
      const response = await request(testAppNoRateLimit)
        .post('/api/auth/reset-password')
        .send({
          token: 'non-existent-token',
          newPassword: 'newpassword123',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_RESET_TOKEN');
    });

    test('should reject already used reset tokens', async () => {
      const user = new User({
        email: 'test@example.com',
        password: 'password123',
        name: 'Test User',
      });
      await user.save();

      // Create a used token
      const usedToken = new PasswordReset({
        user: user._id,
        token: 'used-token-123',
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        used: true,
      });
      await usedToken.save();

      const response = await request(testAppNoRateLimit)
        .post('/api/auth/reset-password')
        .send({
          token: 'used-token-123',
          newPassword: 'newpassword123',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_RESET_TOKEN');
    });
  });
});
