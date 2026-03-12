import * as fc from 'fast-check';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import User from './User';
import bcrypt from 'bcryptjs';

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();
  await mongoose.connect(mongoUri);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

afterEach(async () => {
  await User.deleteMany({});
});

describe('User Model - Password Hashing', () => {
  // Feature: agile-almanac-task-manager, Property 1: Password hashing on storage
  // For any user registration or password reset operation with a valid password,
  // the password stored in the database should be a bcrypt hash and not the plaintext password.
  // Validates: Requirements 1.1, 5.2
  test('Property 1: Password hashing on storage', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          email: fc.emailAddress(),
          password: fc.string({ minLength: 8, maxLength: 128 }).filter(s => s.trim().length >= 8),
          name: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          role: fc.constantFrom('user' as const, 'admin' as const),
        }),
        async (userData) => {
          // Store the plaintext password
          const plaintextPassword = userData.password;

          // Create and save user
          const user = new User(userData);
          await user.save();

          // Retrieve user from database
          const savedUser = await User.findById(user._id);
          
          if (!savedUser) {
            throw new Error('User not found after save');
          }

          // Property 1: Password in database should NOT be plaintext
          expect(savedUser.password).not.toBe(plaintextPassword);

          // Property 2: Password should be a valid bcrypt hash
          // Bcrypt hashes start with $2a$, $2b$, or $2y$ followed by cost factor
          const bcryptHashPattern = /^\$2[aby]\$\d{2}\$.{53}$/;
          expect(savedUser.password).toMatch(bcryptHashPattern);

          // Property 3: The hash should verify against the original password
          const isMatch = await bcrypt.compare(plaintextPassword, savedUser.password);
          expect(isMatch).toBe(true);

          // Property 4: The hash should NOT verify against a different password
          const wrongPassword = plaintextPassword + 'wrong';
          const isWrongMatch = await bcrypt.compare(wrongPassword, savedUser.password);
          expect(isWrongMatch).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  }, 60000); // 60 second timeout for property test with 100 runs

  test('Password is hashed on user creation', async () => {
    const plainPassword = 'testPassword123';
    const user = new User({
      email: 'test@example.com',
      password: plainPassword,
      name: 'Test User',
      role: 'user',
    });

    await user.save();

    // Password should be hashed
    expect(user.password).not.toBe(plainPassword);
    expect(user.password.length).toBeGreaterThan(plainPassword.length);
  });

  test('Password is hashed on password update', async () => {
    const user = new User({
      email: 'test@example.com',
      password: 'initialPassword123',
      name: 'Test User',
      role: 'user',
    });

    await user.save();
    const firstHash = user.password;

    // Update password
    user.password = 'newPassword456';
    await user.save();

    // New password should be hashed and different from first hash
    expect(user.password).not.toBe('newPassword456');
    expect(user.password).not.toBe(firstHash);
  });

  test('comparePassword method works correctly', async () => {
    const plainPassword = 'testPassword123';
    const user = new User({
      email: 'test@example.com',
      password: plainPassword,
      name: 'Test User',
      role: 'user',
    });

    await user.save();

    // Correct password should match
    const isMatch = await user.comparePassword(plainPassword);
    expect(isMatch).toBe(true);

    // Incorrect password should not match
    const isWrongMatch = await user.comparePassword('wrongPassword');
    expect(isWrongMatch).toBe(false);
  });
});
