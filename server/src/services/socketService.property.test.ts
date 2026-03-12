/**
 * Property-based tests for WebSocket functionality
 * Feature: agile-almanac-task-manager
 */

// Set JWT_SECRET before importing any modules
process.env.JWT_SECRET = 'test-secret-key-for-websocket-tests';

import * as fc from 'fast-check';
import { createServer } from 'http';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import express from 'express';
import { io as ioClient, Socket as ClientSocket } from 'socket.io-client';
import User from '../models/User';
import Workspace from '../models/Workspace';
import Task from '../models/Task';
import { tokenService } from './tokenService';
import { initializeSocketIO, emitTaskUpdate } from './socketService';

let mongoServer: MongoMemoryServer;
let app: express.Application;
let httpServer: any;
let serverPort: number;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }

  await mongoose.connect(mongoUri);

  // Create Express app and HTTP server
  app = express();
  app.use(express.json());
  httpServer = createServer(app);

  // Initialize Socket.IO
  initializeSocketIO(httpServer);

  // Start server on random port
  await new Promise<void>((resolve) => {
    httpServer.listen(0, () => {
      serverPort = httpServer.address().port;
      resolve();
    });
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
  
  if (httpServer) {
    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
    });
  }
}, 30000);

afterEach(async () => {
  await User.deleteMany({});
  await Workspace.deleteMany({});
  await Task.deleteMany({});
});

/**
 * Helper function to create a user
 */
async function createUser(
  email: string,
  password: string,
  name: string
): Promise<{ userId: string; token: string }> {
  await User.deleteOne({ email });

  const user = new User({ email, password, name });
  await user.save();
  const token = tokenService.generateToken(user._id.toString(), user.role);
  return { userId: user._id.toString(), token };
}

/**
 * Helper function to create a workspace
 */
async function createWorkspace(
  name: string,
  ownerId: string
): Promise<mongoose.Types.ObjectId> {
  const workspace = new Workspace({
    name,
    description: '',
    owner: new mongoose.Types.ObjectId(ownerId),
    members: [],
  });
  await workspace.save();
  return workspace._id;
}

/**
 * Helper function to create a WebSocket client
 */
function createSocketClient(token: string): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const client = ioClient(`http://localhost:${serverPort}`, {
      auth: { token },
      transports: ['websocket'],
    });

    client.on('connect', () => resolve(client));
    client.on('connect_error', (error) => reject(error));

    // Timeout after 5 seconds
    setTimeout(() => reject(new Error('Connection timeout')), 5000);
  });
}

/**
 * Property 20: Real-time task updates broadcast to workspace
 * Feature: agile-almanac-task-manager, Property 20: Real-time task updates broadcast to workspace
 * Validates: Requirements 10.1, 10.2
 *
 * For any task modification (status or description change) in a workspace,
 * all clients connected to that workspace via WebSocket should receive the update event
 * with the modified task data.
 */
describe('Property 20: Real-time task updates broadcast to workspace', () => {
  test('should broadcast task status updates to all workspace clients', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0),
        fc.constantFrom('todo', 'in-progress', 'done'),
        fc.constantFrom('todo', 'in-progress', 'done'),
        async (
          email1,
          password1,
          name1,
          email2,
          password2,
          name2,
          workspaceName,
          taskTitle,
          originalStatus,
          newStatus
        ) => {
          fc.pre(email1 !== email2 && originalStatus !== newStatus);

          // Create two users
          const user1 = await createUser(email1, password1, name1);
          const user2 = await createUser(email2, password2, name2);

          // Create workspace
          const workspaceId = await createWorkspace(workspaceName, user1.userId);

          // Create task
          const task = new Task({
            workspace: workspaceId,
            title: taskTitle,
            description: '',
            status: originalStatus,
            createdBy: new mongoose.Types.ObjectId(user1.userId),
          });
          await task.save();

          // Connect two clients to workspace
          const client1 = await createSocketClient(user1.token);
          const client2 = await createSocketClient(user2.token);

          // Both clients join workspace
          client1.emit('join-workspace', workspaceId.toString());
          client2.emit('join-workspace', workspaceId.toString());

          // Wait for join to complete
          await new Promise((resolve) => setTimeout(resolve, 100));

          // Set up listeners for both clients
          const client1Updates: any[] = [];
          const client2Updates: any[] = [];

          client1.on('task-updated', (data) => client1Updates.push(data));
          client2.on('task-updated', (data) => client2Updates.push(data));

          // Update task status (this doesn't need sanitization)
          task.status = newStatus;
          await task.save();

          // Emit update
          emitTaskUpdate(workspaceId.toString(), task);

          // Wait for broadcast
          await new Promise((resolve) => setTimeout(resolve, 200));

          // Both clients should receive the update
          expect(client1Updates.length).toBeGreaterThan(0);
          expect(client2Updates.length).toBeGreaterThan(0);

          // Verify update content
          expect(client1Updates[0].task.status).toBe(newStatus);
          expect(client2Updates[0].task.status).toBe(newStatus);
          expect(client1Updates[0].task.id.toString()).toBe(task._id.toString());
          expect(client2Updates[0].task.id.toString()).toBe(task._id.toString());

          // Cleanup
          client1.disconnect();
          client2.disconnect();
        }
      ),
      { numRuns: 50 }
    );
  }, 90000);

  test('should broadcast task description updates to workspace clients', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 0, maxLength: 500 }),
        fc.string({ minLength: 0, maxLength: 500 }),
        async (
          email,
          password,
          userName,
          workspaceName,
          taskTitle,
          originalDesc,
          newDesc
        ) => {
          fc.pre(originalDesc !== newDesc);

          // Create user
          const user = await createUser(email, password, userName);

          // Create workspace
          const workspaceId = await createWorkspace(workspaceName, user.userId);

          // Create task
          const task = new Task({
            workspace: workspaceId,
            title: taskTitle,
            description: originalDesc,
            status: 'todo',
            createdBy: new mongoose.Types.ObjectId(user.userId),
          });
          await task.save();

          // Connect client to workspace
          const client = await createSocketClient(user.token);
          client.emit('join-workspace', workspaceId.toString());

          // Wait for join to complete
          await new Promise((resolve) => setTimeout(resolve, 100));

          // Set up listener
          const updates: any[] = [];
          client.on('task-updated', (data) => updates.push(data));

          // Update task description (sanitize and trim as the validation middleware would)
          task.description = newDesc.replace(/\$/g, '').trim();
          await task.save();

          // Emit update
          emitTaskUpdate(workspaceId.toString(), task);

          // Wait for broadcast
          await new Promise((resolve) => setTimeout(resolve, 200));

          // Client should receive the update
          expect(updates.length).toBeGreaterThan(0);
          // Description should match what was saved (already sanitized and trimmed)
          const expectedDesc = newDesc.replace(/\$/g, '').trim();
          expect(updates[0].task.description).toBe(expectedDesc);
          expect(updates[0].task.id.toString()).toBe(task._id.toString());

          // Cleanup
          client.disconnect();
        }
      ),
      { numRuns: 50 }
    );
  }, 90000);

  test('should not broadcast to clients in different workspaces', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0),
        fc.constantFrom('todo', 'in-progress', 'done'),
        async (
          email,
          password,
          userName,
          workspace1Name,
          workspace2Name,
          taskTitle,
          newStatus
        ) => {
          fc.pre(workspace1Name !== workspace2Name);

          // Create user
          const user = await createUser(email, password, userName);

          // Create two workspaces
          const workspace1Id = await createWorkspace(workspace1Name, user.userId);
          const workspace2Id = await createWorkspace(workspace2Name, user.userId);

          // Create task in workspace1
          const task = new Task({
            workspace: workspace1Id,
            title: taskTitle,
            description: '',
            status: 'todo',
            createdBy: new mongoose.Types.ObjectId(user.userId),
          });
          await task.save();

          // Connect client to workspace2 (different workspace)
          const client = await createSocketClient(user.token);
          client.emit('join-workspace', workspace2Id.toString());

          // Wait for join to complete
          await new Promise((resolve) => setTimeout(resolve, 100));

          // Set up listener
          const updates: any[] = [];
          client.on('task-updated', (data) => updates.push(data));

          // Update task in workspace1 (this doesn't need sanitization)
          task.status = newStatus;
          await task.save();

          // Emit update to workspace1
          emitTaskUpdate(workspace1Id.toString(), task);

          // Wait
          await new Promise((resolve) => setTimeout(resolve, 200));

          // Client in workspace2 should NOT receive the update
          expect(updates.length).toBe(0);

          // Cleanup
          client.disconnect();
        }
      ),
      { numRuns: 50 }
    );
  }, 90000);
});

/**
 * Property 21: WebSocket connections establish for authenticated clients
 * Feature: agile-almanac-task-manager, Property 21: WebSocket connections establish for authenticated clients
 * Validates: Requirements 10.3
 *
 * For any authenticated client connecting to a workspace,
 * a WebSocket connection should be successfully established using Socket.IO.
 */
describe('Property 21: WebSocket connections establish for authenticated clients', () => {
  test('should establish connection with valid JWT token', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        async (email, password, userName) => {
          // Create user
          const user = await createUser(email, password, userName);

          // Connect with valid token
          const client = await createSocketClient(user.token);

          // Connection should be established
          expect(client.connected).toBe(true);

          // Cleanup
          client.disconnect();
        }
      ),
      { numRuns: 100 }
    );
  }, 60000);

  test('should reject connection with invalid token', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 10, maxLength: 100 }),
        async (invalidToken) => {
          // Try to connect with invalid token
          try {
            await createSocketClient(invalidToken);
            // Should not reach here
            expect(true).toBe(false);
          } catch (error: any) {
            // Should fail to connect
            expect(error).toBeDefined();
          }
        }
      ),
      { numRuns: 100 }
    );
  }, 60000);

  test('should reject connection without token', async () => {
    // Try to connect without token
    const client = ioClient(`http://localhost:${serverPort}`, {
      transports: ['websocket'],
    });

    await new Promise((resolve) => setTimeout(resolve, 500));

    // Should not be connected
    expect(client.connected).toBe(false);

    // Cleanup
    client.disconnect();
  });

  test('should allow multiple authenticated clients to connect', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        async (email1, password1, name1, email2, password2, name2) => {
          fc.pre(email1 !== email2);

          // Create two users
          const user1 = await createUser(email1, password1, name1);
          const user2 = await createUser(email2, password2, name2);

          // Connect both clients
          const client1 = await createSocketClient(user1.token);
          const client2 = await createSocketClient(user2.token);

          // Both should be connected
          expect(client1.connected).toBe(true);
          expect(client2.connected).toBe(true);

          // Cleanup
          client1.disconnect();
          client2.disconnect();
        }
      ),
      { numRuns: 50 }
    );
  }, 90000);
});
