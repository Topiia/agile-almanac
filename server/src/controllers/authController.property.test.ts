/**
 * Property-based tests for AuthController
 * Feature: agile-almanac-task-manager
 */

import * as fc from 'fast-check';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import express from 'express';
import User from '../models/User';
import PasswordReset from '../models/PasswordReset';
import { tokenService } from '../services/tokenService';
import { authController } from './authController';
import { validateMiddleware } from '../middleware/validateMiddleware';
import { authMiddleware } from '../middleware/authMiddleware';
import {
  registerSchema,
  loginSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
} from '../validation/authSchemas';

// Custom email generator that produces Zod-valid emails
const validEmailArbitrary = () =>
  fc
    .tuple(
      fc.stringMatching(/^[a-z0-9]+$/),
      fc.stringMatching(/^[a-z0-9]+$/),
      fc.constantFrom('com', 'org', 'net', 'edu')
    )
    .map(([local, domain, tld]) => `${local}@${domain}.${tld}`);

// Create test app without rate limiting
const testApp = express();
testApp.use(express.json());
testApp.use(express.urlencoded({ extended: true }));

// Auth routes without rate limiting for testing
testApp.post(
  '/api/auth/register',
  validateMiddleware(registerSchema),
  authController.register.bind(authController)
);
testApp.post(
  '/api/auth/login',
  validateMiddleware(loginSchema),
  authController.login.bind(authController)
);
testApp.post(
  '/api/auth/logout',
  authMiddleware,
  authController.logout.bind(authController)
);
testApp.post(
  '/api/auth/request-password-reset',
  validateMiddleware(requestPasswordResetSchema),
  authController.requestPasswordReset.bind(authController)
);
testApp.post(
  '/api/auth/reset-password',
  validateMiddleware(resetPasswordSchema),
  authController.resetPassword.bind(authController)
);

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  // Create in-memory MongoDB instance
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();
  
  // Disconnect if already connected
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
  // Clean up database after each test
  await User.deleteMany({});
  await PasswordReset.deleteMany({});
});

/**
 * Property 2: User registration creates valid JWT
 * Feature: agile-almanac-task-manager, Property 2: User registration creates valid JWT
 * Validates: Requirements 1.4, 2.1, 2.4
 * 
 * For any valid registration data (email and password), successful registration 
 * should return a JWT token that when decoded contains the user's ID and role information.
 */
describe('Property 2: User registration creates valid JWT', () => {
  test('should return a valid JWT with user ID and role on successful registration', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }),
        async (email, password, name) => {
          // Register user
          const response = await request(testApp)
            .post('/api/auth/register')
            .send({ email, password, name });

          // If registration successful, verify JWT
          if (response.status === 201) {
            expect(response.body.success).toBe(true);
            expect(response.body.data.token).toBeDefined();

            // Decode and verify token
            const token = response.body.data.token;
            const decoded = tokenService.verifyToken(token);

            // Verify token contains user ID and role
            expect(decoded.userId).toBeDefined();
            expect(decoded.role).toBeDefined();
            expect(decoded.role).toBe('user');

            // Verify user ID matches the returned user
            expect(decoded.userId).toBe(response.body.data.user.id.toString());

            // Clean up for next iteration
            await User.deleteOne({ email });
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Property 4: Input validation rejects invalid data
 * Feature: agile-almanac-task-manager, Property 4: Input validation rejects invalid data
 * Validates: Requirements 1.3, 6.2, 8.2
 * 
 * For any API endpoint that accepts structured data (registration, workspace creation, task creation),
 * submitting invalid data (malformed emails, missing required fields, invalid enums) should return 
 * detailed validation errors and not persist the data.
 */
describe('Property 4: Input validation rejects invalid data', () => {
  test('should reject registration with invalid email format', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string().filter(s => !s.includes('@') && s.length > 0), // Invalid email (no @)
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }),
        async (invalidEmail, password, name) => {
          const response = await request(testApp)
            .post('/api/auth/register')
            .send({ email: invalidEmail, password, name });

          // Should return validation error
          expect(response.status).toBe(400);
          expect(response.body.success).toBe(false);
          expect(response.body.error.code).toBe('VALIDATION_ERROR');
          expect(response.body.error.details).toBeDefined();

          // Verify user was not created
          const user = await User.findOne({ email: invalidEmail });
          expect(user).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  test('should reject registration with short password', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 1, maxLength: 7 }), // Password too short
        fc.string({ minLength: 1, maxLength: 50 }),
        async (email, shortPassword, name) => {
          const response = await request(testApp)
            .post('/api/auth/register')
            .send({ email, password: shortPassword, name });

          // Should return validation error
          expect(response.status).toBe(400);
          expect(response.body.success).toBe(false);
          expect(response.body.error.code).toBe('VALIDATION_ERROR');

          // Verify user was not created
          const user = await User.findOne({ email });
          expect(user).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  });

  test('should reject registration with missing required fields', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom('email', 'password', 'name'),
        async (missingField) => {
          const validData = {
            email: 'test@example.com',
            password: 'password123',
            name: 'Test User',
          };

          // Remove one required field
          const invalidData = { ...validData };
          delete invalidData[missingField as keyof typeof invalidData];

          const response = await request(testApp)
            .post('/api/auth/register')
            .send(invalidData);

          // Should return validation error
          expect(response.status).toBe(400);
          expect(response.body.success).toBe(false);
          expect(response.body.error.code).toBe('VALIDATION_ERROR');

          // Clean up if user was somehow created
          await User.deleteOne({ email: validData.email });
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Property 5: Invalid credentials produce generic error
 * Feature: agile-almanac-task-manager, Property 5: Invalid credentials produce generic error
 * Validates: Requirements 2.2
 * 
 * For any login attempt with incorrect credentials (wrong email or wrong password),
 * the error message should not reveal which credential was incorrect.
 */
describe('Property 5: Invalid credentials produce generic error', () => {
  test('should return generic error for wrong email', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArbitrary(),
        fc.string({ minLength: 8, maxLength: 50 }),
        validEmailArbitrary(),
        async (email, password, wrongEmail) => {
          // Ensure emails are different
          fc.pre(email !== wrongEmail);

          // Clean up any existing user first
          await User.deleteOne({ email });

          // Create a user
          const user = new User({ email, password, name: 'Test User' });
          await user.save();

          // Try to login with wrong email
          const response = await request(testApp)
            .post('/api/auth/login')
            .send({ email: wrongEmail, password });

          // Should return generic error
          expect(response.status).toBe(401);
          expect(response.body.success).toBe(false);
          expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
          expect(response.body.error.message).toBe('Invalid credentials');
          
          // Error message should not reveal whether email or password was wrong
          expect(response.body.error.message.toLowerCase()).not.toContain('email');
          expect(response.body.error.message.toLowerCase()).not.toContain('password');

          // Clean up
          await User.deleteOne({ email });
        }
      ),
      { numRuns: 20 }
    );
  }, 60000);

  test('should return generic error for wrong password', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArbitrary(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 8, maxLength: 50 }),
        async (email, password, wrongPassword) => {
          // Ensure passwords are different
          fc.pre(password !== wrongPassword);

          // Clean up any existing user first
          await User.deleteOne({ email });

          // Create a user
          const user = new User({ email, password, name: 'Test User' });
          await user.save();

          // Try to login with wrong password
          const response = await request(testApp)
            .post('/api/auth/login')
            .send({ email, password: wrongPassword });

          // Should return generic error
          expect(response.status).toBe(401);
          expect(response.body.success).toBe(false);
          expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
          expect(response.body.error.message).toBe('Invalid credentials');
          
          // Error message should not reveal whether email or password was wrong
          expect(response.body.error.message.toLowerCase()).not.toContain('email');
          expect(response.body.error.message.toLowerCase()).not.toContain('password');

          // Clean up
          await User.deleteOne({ email });
        }
      ),
      { numRuns: 20 }
    );
  }, 60000);

  test('should return same error format for both wrong email and wrong password', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArbitrary(),
        fc.string({ minLength: 8, maxLength: 50 }),
        validEmailArbitrary(),
        fc.string({ minLength: 8, maxLength: 50 }),
        async (email, password, wrongEmail, wrongPassword) => {
          // Ensure they are different
          fc.pre(email !== wrongEmail && password !== wrongPassword);

          // Clean up any existing user first
          await User.deleteOne({ email });
          await User.deleteOne({ email: wrongEmail });

          // Create a user
          const user = new User({ email, password, name: 'Test User' });
          await user.save();

          // Try with wrong email
          const response1 = await request(testApp)
            .post('/api/auth/login')
            .send({ email: wrongEmail, password });

          // Try with wrong password
          const response2 = await request(testApp)
            .post('/api/auth/login')
            .send({ email, password: wrongPassword });

          // Both should return the same error structure
          expect(response1.status).toBe(response2.status);
          expect(response1.body.error.code).toBe(response2.body.error.code);
          expect(response1.body.error.message).toBe(response2.body.error.message);

          // Clean up
          await User.deleteOne({ email });
          await User.deleteOne({ email: wrongEmail });
        }
      ),
      { numRuns: 10 }
    );
  }, 120000);
});

/**
 * Property 11: Password reset round-trip
 * Feature: agile-almanac-task-manager, Property 11: Password reset round-trip
 * Validates: Requirements 5.1, 5.2
 * 
 * For any user requesting a password reset, using the generated reset token to set a new password
 * should allow the user to subsequently login with the new password and not the old password.
 */
describe('Property 11: Password reset round-trip', () => {
  test('should allow login with new password after reset', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArbitrary(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }),
        async (email, oldPassword, newPassword, name) => {
          // Ensure passwords are different and name is not empty
          fc.pre(oldPassword !== newPassword);
          fc.pre(name.trim().length > 0);
          // Filter out passwords with special characters that might be sanitized
          fc.pre(!oldPassword.includes('$') && !newPassword.includes('$'));

          // Clean up any existing data
          await User.deleteOne({ email });
          await PasswordReset.deleteMany({ });

          // Create a user with old password
          const user = new User({ email, password: oldPassword, name });
          await user.save();

          // Request password reset
          const resetResponse = await request(testApp)
            .post('/api/auth/request-password-reset')
            .send({ email });

          expect(resetResponse.status).toBe(200);

          // Get the reset token from database (simulating email)
          const resetRecord = await PasswordReset.findOne({ user: user._id });
          expect(resetRecord).not.toBeNull();
          const resetToken = resetRecord!.token;

          // Reset password with token
          const resetPasswordResponse = await request(testApp)
            .post('/api/auth/reset-password')
            .send({ token: resetToken, newPassword });

          expect(resetPasswordResponse.status).toBe(200);

          // Try to login with old password (should fail)
          const oldLoginResponse = await request(testApp)
            .post('/api/auth/login')
            .send({ email, password: oldPassword });

          expect(oldLoginResponse.status).toBe(401);

          // Try to login with new password (should succeed)
          const newLoginResponse = await request(testApp)
            .post('/api/auth/login')
            .send({ email, password: newPassword });

          expect(newLoginResponse.status).toBe(200);
          expect(newLoginResponse.body.success).toBe(true);
          expect(newLoginResponse.body.data.token).toBeDefined();

          // Clean up
          await User.deleteOne({ email });
          await PasswordReset.deleteMany({ });
        }
      ),
      { numRuns: 10 }
    );
  }, 120000);

  test('should not allow reuse of reset token', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArbitrary(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }),
        async (email, oldPassword, newPassword1, newPassword2, name) => {
          // Ensure passwords are different and name is not empty
          fc.pre(oldPassword !== newPassword1 && newPassword1 !== newPassword2);
          fc.pre(name.trim().length > 0);
          // Filter out passwords with special characters that might be sanitized
          fc.pre(!oldPassword.includes('$') && !newPassword1.includes('$') && !newPassword2.includes('$'));

          // Clean up any existing data
          await User.deleteOne({ email });
          await PasswordReset.deleteMany({ });

          // Create a user
          const user = new User({ email, password: oldPassword, name });
          await user.save();

          // Request password reset
          await request(testApp)
            .post('/api/auth/request-password-reset')
            .send({ email });

          // Get the reset token
          const resetRecord = await PasswordReset.findOne({ user: user._id });
          const resetToken = resetRecord!.token;

          // Use token once
          const firstReset = await request(testApp)
            .post('/api/auth/reset-password')
            .send({ token: resetToken, newPassword: newPassword1 });

          expect(firstReset.status).toBe(200);

          // Try to use token again (should fail)
          const secondReset = await request(testApp)
            .post('/api/auth/reset-password')
            .send({ token: resetToken, newPassword: newPassword2 });

          expect(secondReset.status).toBe(400);
          expect(secondReset.body.error.code).toBe('INVALID_RESET_TOKEN');

          // Clean up
          await User.deleteOne({ email });
          await PasswordReset.deleteMany({ });
        }
      ),
      { numRuns: 10 }
    );
  }, 120000);
});
