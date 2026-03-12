/**
 * Unit tests for WebSocket edge cases
 */

// Set JWT_SECRET before importing any modules
process.env.JWT_SECRET = 'test-secret-key-for-websocket-unit-tests';

import { createServer } from 'http';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import express from 'express';
import { io as ioClient } from 'socket.io-client';
import User from '../models/User';
import Workspace from '../models/Workspace';
import { tokenService } from './tokenService';
import { initializeSocketIO } from './socketService';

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

describe('WebSocket Edge Cases', () => {
  /**
   * Test unauthenticated WebSocket connections are rejected
   */
  test('should reject unauthenticated WebSocket connections', async () => {
    // Try to connect without token
    const client = ioClient(`http://localhost:${serverPort}`, {
      transports: ['websocket'],
    });

    // Wait for connection attempt
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Should not be connected
    expect(client.connected).toBe(false);

    // Cleanup
    client.disconnect();
  });

  test('should reject WebSocket connections with invalid token', async () => {
    const invalidToken = 'invalid-token-12345';

    // Try to connect with invalid token
    const client = ioClient(`http://localhost:${serverPort}`, {
      auth: { token: invalidToken },
      transports: ['websocket'],
    });

    // Wait for connection attempt
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Should not be connected
    expect(client.connected).toBe(false);

    // Cleanup
    client.disconnect();
  });

  /**
   * Test reconnection after connection loss
   */
  test('should handle reconnection after connection loss', async () => {
    // Create user
    const user = await createUser(
      'reconnect@test.com',
      'password123',
      'Reconnect User'
    );

    // Connect client
    const client = ioClient(`http://localhost:${serverPort}`, {
      auth: { token: user.token },
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 100,
      reconnectionAttempts: 3,
    });

    // Wait for initial connection
    await new Promise<void>((resolve) => {
      client.on('connect', () => resolve());
    });

    expect(client.connected).toBe(true);
    const initialSocketId = client.id;

    // Simulate connection loss by disconnecting
    client.disconnect();

    // Wait for disconnect
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(client.connected).toBe(false);

    // Reconnect
    client.connect();

    // Wait for reconnection
    await new Promise<void>((resolve) => {
      client.on('connect', () => resolve());
    });

    expect(client.connected).toBe(true);
    // Socket ID should be different after reconnection
    expect(client.id).not.toBe(initialSocketId);

    // Cleanup
    client.disconnect();
  }, 10000);

  /**
   * Test clients only receive updates for their workspace rooms
   */
  test('should ensure clients only receive updates for their workspace rooms', async () => {
    // Create user
    const user = await createUser(
      'workspace-isolation@test.com',
      'password123',
      'Isolation User'
    );

    // Create two workspaces
    const workspace1Id = await createWorkspace('Workspace 1', user.userId);
    const workspace2Id = await createWorkspace('Workspace 2', user.userId);

    // Connect client
    const client = ioClient(`http://localhost:${serverPort}`, {
      auth: { token: user.token },
      transports: ['websocket'],
    });

    // Wait for connection
    await new Promise<void>((resolve) => {
      client.on('connect', () => resolve());
    });

    // Join workspace 1 only
    client.emit('join-workspace', workspace1Id.toString());

    // Wait for join to complete
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Set up listener for task updates
    const receivedUpdates: any[] = [];
    client.on('task-updated', (data) => {
      receivedUpdates.push(data);
    });

    // Simulate task update in workspace 1 (should receive)
    const { emitTaskUpdate } = require('./socketService');
    emitTaskUpdate(workspace1Id.toString(), {
      _id: new mongoose.Types.ObjectId(),
      workspace: workspace1Id,
      title: 'Task in Workspace 1',
      description: 'Should receive this',
      status: 'todo',
      createdBy: new mongoose.Types.ObjectId(user.userId),
    });

    // Wait for broadcast
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Should have received the update
    expect(receivedUpdates.length).toBe(1);
    expect(receivedUpdates[0].task.title).toBe('Task in Workspace 1');

    // Simulate task update in workspace 2 (should NOT receive)
    emitTaskUpdate(workspace2Id.toString(), {
      _id: new mongoose.Types.ObjectId(),
      workspace: workspace2Id,
      title: 'Task in Workspace 2',
      description: 'Should NOT receive this',
      status: 'todo',
      createdBy: new mongoose.Types.ObjectId(user.userId),
    });

    // Wait
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Should still only have 1 update (from workspace 1)
    expect(receivedUpdates.length).toBe(1);

    // Cleanup
    client.disconnect();
  }, 10000);

  test('should allow client to join multiple workspace rooms', async () => {
    // Create user
    const user = await createUser(
      'multi-workspace@test.com',
      'password123',
      'Multi Workspace User'
    );

    // Create two workspaces
    const workspace1Id = await createWorkspace('Workspace A', user.userId);
    const workspace2Id = await createWorkspace('Workspace B', user.userId);

    // Connect client
    const client = ioClient(`http://localhost:${serverPort}`, {
      auth: { token: user.token },
      transports: ['websocket'],
    });

    // Wait for connection
    await new Promise<void>((resolve) => {
      client.on('connect', () => resolve());
    });

    // Join both workspaces
    client.emit('join-workspace', workspace1Id.toString());
    client.emit('join-workspace', workspace2Id.toString());

    // Wait for joins to complete
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Set up listener for task updates
    const receivedUpdates: any[] = [];
    client.on('task-updated', (data) => {
      receivedUpdates.push(data);
    });

    // Emit updates to both workspaces
    const { emitTaskUpdate } = require('./socketService');
    
    emitTaskUpdate(workspace1Id.toString(), {
      _id: new mongoose.Types.ObjectId(),
      workspace: workspace1Id,
      title: 'Task in Workspace A',
      description: 'Update 1',
      status: 'todo',
      createdBy: new mongoose.Types.ObjectId(user.userId),
    });

    emitTaskUpdate(workspace2Id.toString(), {
      _id: new mongoose.Types.ObjectId(),
      workspace: workspace2Id,
      title: 'Task in Workspace B',
      description: 'Update 2',
      status: 'in-progress',
      createdBy: new mongoose.Types.ObjectId(user.userId),
    });

    // Wait for broadcasts
    await new Promise((resolve) => setTimeout(resolve, 300));

    // Should have received both updates
    expect(receivedUpdates.length).toBe(2);
    expect(receivedUpdates.some((u) => u.task.title === 'Task in Workspace A')).toBe(true);
    expect(receivedUpdates.some((u) => u.task.title === 'Task in Workspace B')).toBe(true);

    // Cleanup
    client.disconnect();
  }, 10000);

  test('should allow client to leave workspace room', async () => {
    // Create user
    const user = await createUser(
      'leave-workspace@test.com',
      'password123',
      'Leave Workspace User'
    );

    // Create workspace
    const workspaceId = await createWorkspace('Workspace to Leave', user.userId);

    // Connect client
    const client = ioClient(`http://localhost:${serverPort}`, {
      auth: { token: user.token },
      transports: ['websocket'],
    });

    // Wait for connection
    await new Promise<void>((resolve) => {
      client.on('connect', () => resolve());
    });

    // Join workspace
    client.emit('join-workspace', workspaceId.toString());

    // Wait for join to complete
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Set up listener for task updates
    const receivedUpdates: any[] = [];
    client.on('task-updated', (data) => {
      receivedUpdates.push(data);
    });

    // Leave workspace
    client.emit('leave-workspace', workspaceId.toString());

    // Wait for leave to complete
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Emit update to workspace
    const { emitTaskUpdate } = require('./socketService');
    emitTaskUpdate(workspaceId.toString(), {
      _id: new mongoose.Types.ObjectId(),
      workspace: workspaceId,
      title: 'Task after leaving',
      description: 'Should NOT receive this',
      status: 'todo',
      createdBy: new mongoose.Types.ObjectId(user.userId),
    });

    // Wait
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Should NOT have received the update
    expect(receivedUpdates.length).toBe(0);

    // Cleanup
    client.disconnect();
  }, 10000);
});
