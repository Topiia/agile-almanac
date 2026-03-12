/**
 * Property-based tests for UserController
 * Feature: agile-almanac-task-manager
 */

import * as fc from 'fast-check';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import express from 'express';
import User from '../models/User';
import { tokenService } from '../services/tokenService';
import { userController } from './userController';
import { authMiddleware } from '../middleware/authMiddleware';
import { validateMiddleware } from '../middleware/validateMiddleware';
import { updateProfileSchema } from '../validation/userSchemas';

// Custom generator for valid names (non-empty after trim and sanitization)
const validNameArbitrary = () =>
  fc.string({ minLength: 1, maxLength: 50 })
    .filter(s => {
      // Remove $ characters (sanitization)
      const sanitized = s.replace(/\$/g, '');
      return sanitized.trim().length > 0;
    });

// Custom generator for valid emails (that pass Zod validation)
const validEmailArbitrary = () =>
  fc
    .tuple(
      fc.stringMatching(/^[a-z0-9]+$/),
      fc.stringMatching(/^[a-z0-9]+$/),
      fc.constantFrom('com', 'org', 'net', 'edu')
    )
    .map(([local, domain, tld]) => `${local}@${domain}.${tld}`);

// Create test app
const testApp = express();
testApp.use(express.json());
testApp.use(express.urlencoded({ extended: true }));

// User routes
testApp.get(
  '/api/users/profile',
  authMiddleware,
  userController.getProfile.bind(userController)
);
testApp.put(
  '/api/users/profile',
  authMiddleware,
  validateMiddleware(updateProfileSchema),
  userController.updateProfile.bind(userController)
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
});

/**
 * Property 8: Profile responses exclude password hash
 * Feature: agile-almanac-task-manager, Property 8: Profile responses exclude password hash
 * Validates: Requirements 4.1
 * 
 * For any authenticated user requesting their profile, the response should contain 
 * user data but never include the password hash field.
 */
describe('Property 8: Profile responses exclude password hash', () => {
  test('should never include password hash in profile response', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArbitrary(),
        fc.string({ minLength: 8, maxLength: 50 }),
        validNameArbitrary(),
        async (email, password, name) => {
          // Clean up any existing user with this email
          await User.deleteOne({ email });

          // Create a user
          const user = new User({ email, password, name });
          await user.save();

          // Generate token for authentication
          const token = tokenService.generateToken(user._id.toString(), user.role);

          // Request profile
          const response = await request(testApp)
            .get('/api/users/profile')
            .set('Authorization', `Bearer ${token}`);

          // Should succeed
          expect(response.status).toBe(200);
          expect(response.body.success).toBe(true);
          expect(response.body.data.user).toBeDefined();

          // Verify password is not in response
          expect(response.body.data.user.password).toBeUndefined();
          
          // Verify response doesn't contain password hash anywhere
          const responseString = JSON.stringify(response.body);
          expect(responseString).not.toContain(user.password);

          // Verify other fields are present
          expect(response.body.data.user.id).toBeDefined();
          expect(response.body.data.user.email).toBe(email.toLowerCase());
          expect(response.body.data.user.name).toBe(name.trim());
          expect(response.body.data.user.role).toBe('user');

          // Clean up
          await User.deleteOne({ _id: user._id });
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should exclude password even when user document has password field', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArbitrary(),
        fc.string({ minLength: 8, maxLength: 50 }),
        validNameArbitrary(),
        async (email, password, name) => {
          // Clean up any existing user with this email
          await User.deleteOne({ email });

          // Create a user
          const user = new User({ email, password, name });
          await user.save();

          // Verify password is stored in database (hashed)
          const storedUser = await User.findById(user._id);
          expect(storedUser?.password).toBeDefined();
          expect(storedUser?.password).not.toBe(password); // Should be hashed

          // Generate token
          const token = tokenService.generateToken(user._id.toString(), user.role);

          // Request profile
          const response = await request(testApp)
            .get('/api/users/profile')
            .set('Authorization', `Bearer ${token}`);

          // Password should not be in response
          expect(response.body.data.user.password).toBeUndefined();
          
          // Response should not contain the hashed password
          const responseString = JSON.stringify(response.body);
          expect(responseString).not.toContain(storedUser!.password);

          // Clean up
          await User.deleteOne({ _id: user._id });
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);
});

/**
 * Property 9: Profile updates persist to database
 * Feature: agile-almanac-task-manager, Property 9: Profile updates persist to database
 * Validates: Requirements 4.2
 * 
 * For any authenticated user updating valid profile fields, the changes should be 
 * persisted to the database and reflected in subsequent profile requests.
 */
describe('Property 9: Profile updates persist to database', () => {
  test('should persist name updates to database', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArbitrary(),
        fc.string({ minLength: 8, maxLength: 50 }),
        validNameArbitrary(),
        validNameArbitrary(),
        async (email, password, originalName, newName) => {
          // Ensure names are different (after trimming)
          fc.pre(originalName.trim() !== newName.trim());

          // Clean up any existing user with this email
          await User.deleteOne({ email });

          // Create a user
          const user = new User({ email, password, name: originalName });
          await user.save();

          // Generate token
          const token = tokenService.generateToken(user._id.toString(), user.role);

          // Update profile
          const updateResponse = await request(testApp)
            .put('/api/users/profile')
            .set('Authorization', `Bearer ${token}`)
            .send({ name: newName });

          // Sanitize the expected name (remove $ characters)
          const sanitizedNewName = newName.replace(/\$/g, '').trim();

          // Should succeed
          expect(updateResponse.status).toBe(200);
          expect(updateResponse.body.success).toBe(true);
          expect(updateResponse.body.data.user.name).toBe(sanitizedNewName);

          // Verify change persisted in database
          const updatedUser = await User.findById(user._id);
          expect(updatedUser?.name).toBe(sanitizedNewName);

          // Verify subsequent profile request reflects change
          const profileResponse = await request(testApp)
            .get('/api/users/profile')
            .set('Authorization', `Bearer ${token}`);

          expect(profileResponse.status).toBe(200);
          expect(profileResponse.body.data.user.name).toBe(sanitizedNewName);

          // Clean up
          await User.deleteOne({ _id: user._id });
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should persist email updates to database', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArbitrary(),
        validEmailArbitrary(),
        fc.string({ minLength: 8, maxLength: 50 }),
        validNameArbitrary(),
        async (originalEmail, newEmail, password, name) => {
          // Ensure emails are different
          fc.pre(originalEmail.toLowerCase() !== newEmail.toLowerCase());

          // Clean up any existing users with these emails
          await User.deleteMany({ email: { $in: [originalEmail, newEmail] } });

          // Create a user
          const user = new User({ email: originalEmail, password, name });
          await user.save();

          // Generate token
          const token = tokenService.generateToken(user._id.toString(), user.role);

          // Update profile
          const updateResponse = await request(testApp)
            .put('/api/users/profile')
            .set('Authorization', `Bearer ${token}`)
            .send({ email: newEmail });

          // Should succeed
          expect(updateResponse.status).toBe(200);
          expect(updateResponse.body.success).toBe(true);
          expect(updateResponse.body.data.user.email).toBe(newEmail.toLowerCase());

          // Verify change persisted in database
          const updatedUser = await User.findById(user._id);
          expect(updatedUser?.email).toBe(newEmail.toLowerCase());

          // Verify subsequent profile request reflects change
          const profileResponse = await request(testApp)
            .get('/api/users/profile')
            .set('Authorization', `Bearer ${token}`);

          expect(profileResponse.status).toBe(200);
          expect(profileResponse.body.data.user.email).toBe(newEmail.toLowerCase());

          // Clean up
          await User.deleteOne({ _id: user._id });
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should persist both name and email updates simultaneously', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArbitrary(),
        validEmailArbitrary(),
        fc.string({ minLength: 8, maxLength: 50 }),
        validNameArbitrary(),
        validNameArbitrary(),
        async (originalEmail, newEmail, password, originalName, newName) => {
          // Ensure values are different
          fc.pre(originalEmail.toLowerCase() !== newEmail.toLowerCase());
          fc.pre(originalName.trim() !== newName.trim());

          // Clean up any existing users
          await User.deleteMany({ email: { $in: [originalEmail, newEmail] } });

          // Create a user
          const user = new User({ email: originalEmail, password, name: originalName });
          await user.save();

          // Generate token
          const token = tokenService.generateToken(user._id.toString(), user.role);

          // Update both fields
          const updateResponse = await request(testApp)
            .put('/api/users/profile')
            .set('Authorization', `Bearer ${token}`)
            .send({ email: newEmail, name: newName });

          // Sanitize the expected name (remove $ characters)
          const sanitizedNewName = newName.replace(/\$/g, '').trim();

          // Should succeed
          expect(updateResponse.status).toBe(200);
          expect(updateResponse.body.success).toBe(true);
          expect(updateResponse.body.data.user.email).toBe(newEmail.toLowerCase());
          expect(updateResponse.body.data.user.name).toBe(sanitizedNewName);

          // Verify changes persisted in database
          const updatedUser = await User.findById(user._id);
          expect(updatedUser?.email).toBe(newEmail.toLowerCase());
          expect(updatedUser?.name).toBe(sanitizedNewName);

          // Clean up
          await User.deleteOne({ _id: user._id });
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);
});

/**
 * Property 10: Authorization prevents cross-user access
 * Feature: agile-almanac-task-manager, Property 10: Authorization prevents cross-user access
 * Validates: Requirements 4.3, 7.4, 9.4
 * 
 * For any two distinct users A and B, user A should not be able to modify or delete 
 * resources (profiles, workspaces, tasks) owned by user B.
 */
describe('Property 10: Authorization prevents cross-user access', () => {
  test('should prevent user A from accessing user B profile with user A token', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArbitrary(),
        validEmailArbitrary(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 8, maxLength: 50 }),
        validNameArbitrary(),
        validNameArbitrary(),
        async (emailA, emailB, passwordA, passwordB, nameA, nameB) => {
          // Ensure users are different
          fc.pre(emailA.toLowerCase() !== emailB.toLowerCase());

          // Clean up any existing users
          await User.deleteMany({ email: { $in: [emailA, emailB] } });

          // Create two users
          const userA = new User({ email: emailA, password: passwordA, name: nameA });
          await userA.save();

          const userB = new User({ email: emailB, password: passwordB, name: nameB });
          await userB.save();

          // Generate token for user A
          const tokenA = tokenService.generateToken(userA._id.toString(), userA.role);

          // User A requests their own profile (should succeed)
          const profileResponseA = await request(testApp)
            .get('/api/users/profile')
            .set('Authorization', `Bearer ${tokenA}`);

          expect(profileResponseA.status).toBe(200);
          expect(profileResponseA.body.data.user.email).toBe(emailA.toLowerCase());

          // The profile endpoint returns the authenticated user's profile
          // So user A can only see their own profile, not user B's
          // This is enforced by the authMiddleware which attaches the authenticated user's ID

          // Verify user A's token only gives access to user A's data
          expect(profileResponseA.body.data.user.id).toBe(userA._id.toString());
          expect(profileResponseA.body.data.user.id).not.toBe(userB._id.toString());

          // Clean up
          await User.deleteMany({ _id: { $in: [userA._id, userB._id] } });
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should prevent user A from updating user B profile', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArbitrary(),
        validEmailArbitrary(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 8, maxLength: 50 }),
        validNameArbitrary(),
        validNameArbitrary(),
        validNameArbitrary(),
        async (emailA, emailB, passwordA, passwordB, nameA, nameB, maliciousName) => {
          // Ensure users are different and names are different
          fc.pre(emailA.toLowerCase() !== emailB.toLowerCase());
          fc.pre(nameB.trim() !== maliciousName.trim());

          // Clean up any existing users
          await User.deleteMany({ email: { $in: [emailA, emailB] } });

          // Create two users
          const userA = new User({ email: emailA, password: passwordA, name: nameA });
          await userA.save();

          const userB = new User({ email: emailB, password: passwordB, name: nameB });
          await userB.save();

          // Generate token for user A
          const tokenA = tokenService.generateToken(userA._id.toString(), userA.role);

          // User A tries to update profile (will update their own profile, not user B's)
          const updateResponse = await request(testApp)
            .put('/api/users/profile')
            .set('Authorization', `Bearer ${tokenA}`)
            .send({ name: maliciousName });

          // Sanitize the expected name (remove $ characters)
          const sanitizedMaliciousName = maliciousName.replace(/\$/g, '').trim();

          // Update should succeed but only affect user A
          expect(updateResponse.status).toBe(200);
          expect(updateResponse.body.data.user.id).toBe(userA._id.toString());

          // Verify user A's profile was updated
          const updatedUserA = await User.findById(userA._id);
          expect(updatedUserA?.name).toBe(sanitizedMaliciousName);

          // Verify user B's profile was NOT affected
          const unchangedUserB = await User.findById(userB._id);
          expect(unchangedUserB?.name).toBe(nameB.trim());
          expect(unchangedUserB?.name).not.toBe(sanitizedMaliciousName);

          // Clean up
          await User.deleteMany({ _id: { $in: [userA._id, userB._id] } });
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should enforce authorization through JWT token validation', async () => {
    await fc.assert(
      fc.asyncProperty(
        validEmailArbitrary(),
        fc.string({ minLength: 8, maxLength: 50 }),
        validNameArbitrary(),
        async (email, password, name) => {
          // Clean up any existing user with this email
          await User.deleteOne({ email });

          // Create a user
          const user = new User({ email, password, name });
          await user.save();

          // Try to access profile without token (should fail)
          const noTokenResponse = await request(testApp)
            .get('/api/users/profile');

          expect(noTokenResponse.status).toBe(401);
          expect(noTokenResponse.body.success).toBe(false);
          expect(noTokenResponse.body.error.code).toBe('UNAUTHORIZED');

          // Try to access profile with invalid token (should fail)
          const invalidTokenResponse = await request(testApp)
            .get('/api/users/profile')
            .set('Authorization', 'Bearer invalid-token');

          expect(invalidTokenResponse.status).toBe(401);
          expect(invalidTokenResponse.body.success).toBe(false);

          // Try to update profile without token (should fail)
          const noTokenUpdateResponse = await request(testApp)
            .put('/api/users/profile')
            .send({ name: 'New Name' });

          expect(noTokenUpdateResponse.status).toBe(401);

          // Clean up
          await User.deleteOne({ _id: user._id });
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);
});
