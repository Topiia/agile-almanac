import * as fc from 'fast-check';
import { Response, NextFunction } from 'express';
import { authMiddleware, AuthRequest } from './authMiddleware';
import { tokenService } from '../services/tokenService';
import User from '../models/User';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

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

describe('Protected Endpoints Property Tests', () => {
  /**
   * Feature: agile-almanac-task-manager, Property 6: Protected endpoints require authentication
   * Validates: Requirements 3.3, 6.3, 8.4, 11.5
   * 
   * For any protected API endpoint (profile, workspaces, tasks, logout), attempting to access 
   * without a valid JWT token should return a 401 unauthorized error.
   */
  test('Property 6: requests without valid JWT should be rejected with 401', async () => {
    // Generator for invalid tokens
    const invalidTokenGen = fc.oneof(
      fc.constant(undefined),
      fc.constant(''),
      fc.string().filter(s => s !== '' && !s.startsWith('Bearer ')),
      fc.constant('Bearer '),
      fc.constant('Bearer invalid-token'),
      fc.string().map(s => `Bearer ${s}`),
      fc.constant('InvalidPrefix token123')
    );

    await fc.assert(
      fc.asyncProperty(
        invalidTokenGen,
        async (authHeader) => {
          const req = {
            headers: {
              authorization: authHeader,
            },
          } as AuthRequest;

          const res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn().mockReturnThis(),
          } as unknown as Response;

          const next = jest.fn() as NextFunction;

          await authMiddleware(req, res, next);

          // Should return 401 status
          expect(res.status).toHaveBeenCalledWith(401);
          
          // Should return error response
          expect(res.json).toHaveBeenCalledWith(
            expect.objectContaining({
              success: false,
              error: expect.objectContaining({
                code: 'UNAUTHORIZED',
              }),
            })
          );

          // Should not call next()
          expect(next).not.toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Property 6: requests with valid JWT for non-existent user should be rejected', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string().filter(s => s.length > 0),
        fc.constantFrom('user', 'admin'),
        async (fakeUserId, role) => {
          // Generate a valid token for a non-existent user
          const token = tokenService.generateToken(fakeUserId, role);

          const req = {
            headers: {
              authorization: `Bearer ${token}`,
            },
          } as AuthRequest;

          const res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn().mockReturnThis(),
          } as unknown as Response;

          const next = jest.fn() as NextFunction;

          await authMiddleware(req, res, next);

          // Should return 401 status
          expect(res.status).toHaveBeenCalledWith(401);
          
          // Should not call next()
          expect(next).not.toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });

  test('Property 6: requests with valid JWT for existing user should be allowed', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string().filter(s => s.length >= 8),
        fc.string().filter(s => s.trim().length > 0),
        fc.constantFrom('user', 'admin'),
        async (email, password, name, role) => {
          // Create a real user
          const user = await User.create({
            email,
            password,
            name,
            role,
          });

          // Generate a valid token
          const token = tokenService.generateToken(user._id.toString(), user.role);

          const req = {
            headers: {
              authorization: `Bearer ${token}`,
            },
          } as AuthRequest;

          const res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn().mockReturnThis(),
          } as unknown as Response;

          const next = jest.fn() as NextFunction;

          await authMiddleware(req, res, next);

          // Should call next() without error
          expect(next).toHaveBeenCalled();
          
          // Should not call res.status or res.json
          expect(res.status).not.toHaveBeenCalled();
          expect(res.json).not.toHaveBeenCalled();

          // Should attach user to request
          expect(req.user).toBeDefined();
          expect(req.user?.userId).toBe(user._id.toString());
          expect(req.user?.role).toBe(user.role);

          // Clean up after each test
          await User.deleteOne({ _id: user._id });
        }
      ),
      { numRuns: 20 }
    );
  }, 30000);

  test('Property 6: missing Authorization header should be rejected', async () => {
    const req = {
      headers: {},
    } as AuthRequest;

    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    } as unknown as Response;

    const next = jest.fn() as NextFunction;

    await authMiddleware(req, res, next);

    // Should return 401 status
    expect(res.status).toHaveBeenCalledWith(401);
    
    // Should return error response
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          message: 'Authentication required',
          code: 'UNAUTHORIZED',
        }),
      })
    );

    // Should not call next()
    expect(next).not.toHaveBeenCalled();
  });
});
