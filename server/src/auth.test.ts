// CRITICAL: Set environment variables BEFORE importing app
// This ensures JWT_SECRET is set when server.ts and other modules load
process.env.JWT_SECRET = 'test-secret-key-must-be-at-least-32-chars-long-for-security';
process.env.NODE_ENV = 'test';

import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from './server';
import User from './models/User';
import PasswordReset from './models/PasswordReset';
import { emailService } from './services/emailService';

// Mock email service to avoid console logs and verify calls
jest.spyOn(emailService, 'sendPasswordResetEmail').mockImplementation(() => { });

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();

  // Disconnect existing connection if any (from server.ts import)
  await mongoose.disconnect();
  await mongoose.connect(mongoUri);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  await User.deleteMany({});
  await PasswordReset.deleteMany({});
  jest.clearAllMocks();
});

describe('Password Reset Flow', () => {
  const testUser = {
    name: 'Test User',
    email: 'test@example.com',
    password: 'TestPassword123!',
  };

  beforeEach(async () => {
    // Create a test user
    const res = await request(app).post('/api/auth/register').send(testUser);
    if (res.status !== 201) {
      console.error('Registration failed:', res.status, res.body);
    }
  });

  describe('1. Request Password Reset', () => {
    it('should send reset email for registered user', async () => {
      const response = await request(app)
        .post('/api/auth/request-password-reset')
        .send({ email: testUser.email });

      if (response.status !== 200) {
        console.error('Request Password Reset failed:', response.status, response.body);
      }

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.message).toContain('If the email exists');

      // Verify email service was called
      expect(emailService.sendPasswordResetEmail).toHaveBeenCalledTimes(1);
      expect(emailService.sendPasswordResetEmail).toHaveBeenCalledWith(
        testUser.email,
        expect.any(String)
      );

      // Verify token stored in DB
      const resetRecord = await PasswordReset.findOne({
        user: (await User.findOne({ email: testUser.email }))?._id,
      });
      expect(resetRecord).toBeTruthy();
      expect(resetRecord?.token).toHaveLength(64); // 32 bytes hex = 64 chars
      expect(resetRecord?.used).toBe(false);
    });

    it('should return success but not send email for non-existent user', async () => {
      const response = await request(app)
        .post('/api/auth/request-password-reset')
        .send({ email: 'nonexistent@example.com' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.message).toContain('If the email exists');

      // Verify email service was NOT called
      expect(emailService.sendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it('should handle invalid email format', async () => {
      const response = await request(app)
        .post('/api/auth/request-password-reset')
        .send({ email: 'invalid-email' });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('2. Reset Password with Token', () => {
    let validToken: string;

    beforeEach(async () => {
      // Generate a token for the test user
      await request(app)
        .post('/api/auth/request-password-reset')
        .send({ email: testUser.email });

      const resetRecord = await PasswordReset.findOne({});
      validToken = resetRecord!.token;
    });

    it('should successfully reset password with valid token', async () => {
      const newPassword = 'NewSecurePass123!';

      const response = await request(app)
        .post('/api/auth/reset-password')
        .send({
          token: validToken,
          newPassword: newPassword,
          confirmPassword: newPassword
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      // Verify login with new password works
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: testUser.email,
          password: newPassword
        });

      expect(loginResponse.status).toBe(200);
      expect(loginResponse.body.success).toBe(true);

      // Verify login with old password fails
      const oldLoginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password
        });

      expect(oldLoginResponse.status).toBe(401);
    });

    it('should reject invalid token', async () => {
      const response = await request(app)
        .post('/api/auth/reset-password')
        .send({
          token: 'invalid-token',
          newPassword: 'NewSecurePass123!',
          confirmPassword: 'NewSecurePass123!'
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_RESET_TOKEN');
    });

    it('should reject used token', async () => {
      // First use the token
      await request(app)
        .post('/api/auth/reset-password')
        .send({
          token: validToken,
          newPassword: 'NewSecurePass123!',
          confirmPassword: 'NewSecurePass123!'
        });

      // Try to use it again
      const response = await request(app)
        .post('/api/auth/reset-password')
        .send({
          token: validToken,
          newPassword: 'AnotherSecure123!',
          confirmPassword: 'AnotherSecure123!'
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_RESET_TOKEN');
    });

    it('should enforce password complexity - too short', async () => {
      const response = await request(app)
        .post('/api/auth/reset-password')
        .send({
          token: validToken,
          newPassword: 'Short1!',
          confirmPassword: 'Short1!'
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should enforce password complexity - missing uppercase', async () => {
      const response = await request(app)
        .post('/api/auth/reset-password')
        .send({
          token: validToken,
          newPassword: 'lowercase123!',
          confirmPassword: 'lowercase123!'
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should enforce password complexity - missing special character', async () => {
      const response = await request(app)
        .post('/api/auth/reset-password')
        .send({
          token: validToken,
          newPassword: 'NoSpecial123',
          confirmPassword: 'NoSpecial123'
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should reject mismatched passwords', async () => {
      const response = await request(app)
        .post('/api/auth/reset-password')
        .send({
          token: validToken,
          newPassword: 'ValidPassword123!',
          confirmPassword: 'DifferentPassword123!'
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('do not match');
    });
  });
});
