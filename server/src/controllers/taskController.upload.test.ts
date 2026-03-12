/**
 * Unit tests for file upload edge cases
 * Feature: agile-almanac-task-manager
 */

import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import express from 'express';
import path from 'path';
import fs from 'fs';
import User from '../models/User';
import Workspace from '../models/Workspace';
import Task from '../models/Task';
import { tokenService } from '../services/tokenService';
import { taskController } from './taskController';
import { authMiddleware } from '../middleware/authMiddleware';
import { uploadMiddleware } from '../middleware/uploadMiddleware';

// Create test app
const testApp = express();
testApp.use(express.json());
testApp.use(express.urlencoded({ extended: true }));

// File upload route
testApp.post(
  '/api/tasks/:id/upload',
  authMiddleware,
  uploadMiddleware.single('file'),
  taskController.uploadAttachment.bind(taskController)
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

  // Clean up uploaded files
  const uploadsDir = path.join(__dirname, '../../uploads');
  if (fs.existsSync(uploadsDir)) {
    const files = fs.readdirSync(uploadsDir);
    for (const file of files) {
      if (file !== '.gitkeep') {
        fs.unlinkSync(path.join(uploadsDir, file));
      }
    }
  }
});

afterEach(async () => {
  await User.deleteMany({});
  await Workspace.deleteMany({});
  await Task.deleteMany({});

  // Clean up uploaded files after each test
  const uploadsDir = path.join(__dirname, '../../uploads');
  if (fs.existsSync(uploadsDir)) {
    const files = fs.readdirSync(uploadsDir);
    for (const file of files) {
      if (file !== '.gitkeep') {
        fs.unlinkSync(path.join(uploadsDir, file));
      }
    }
  }
});

/**
 * Helper function to create a user and get auth token
 */
async function createUserAndGetToken(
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
 * Helper function to create a task
 */
async function createTask(
  workspaceId: mongoose.Types.ObjectId,
  title: string,
  userId: string
): Promise<mongoose.Types.ObjectId> {
  const task = new Task({
    workspace: workspaceId,
    title,
    description: '',
    status: 'todo',
    createdBy: new mongoose.Types.ObjectId(userId),
    attachments: [],
  });
  await task.save();
  return task._id;
}

/**
 * Helper function to create a test file buffer
 */
function createTestFileBuffer(size: number): Buffer {
  return Buffer.alloc(size, 'a');
}

describe('File Upload Edge Cases', () => {
  describe('Oversized files', () => {
    test('should reject files exceeding 5MB size limit', async () => {
      // Create user, workspace, and task
      const { userId, token } = await createUserAndGetToken(
        'test@example.com',
        'password123',
        'Test User'
      );
      const workspaceId = await createWorkspace('Test Workspace', userId);
      const taskId = await createTask(workspaceId, 'Test Task', userId);

      // Create a file larger than 5MB (5 * 1024 * 1024 bytes)
      const oversizedFileBuffer = createTestFileBuffer(6 * 1024 * 1024); // 6MB

      // Try to upload oversized file
      const response = await request(testApp)
        .post(`/api/tasks/${taskId}/upload`)
        .set('Authorization', `Bearer ${token}`)
        .attach('file', oversizedFileBuffer, {
          filename: 'large-file.txt',
          contentType: 'text/plain',
        });

      // Should fail with 400 or 500 (multer error)
      expect([400, 500]).toContain(response.status);

      // Verify no file stored in database
      const task = await Task.findById(taskId);
      expect(task).not.toBeNull();
      expect(task!.attachments.length).toBe(0);
    });

    test('should accept files just under 5MB size limit', async () => {
      // Create user, workspace, and task
      const { userId, token } = await createUserAndGetToken(
        'test2@example.com',
        'password123',
        'Test User 2'
      );
      const workspaceId = await createWorkspace('Test Workspace 2', userId);
      const taskId = await createTask(workspaceId, 'Test Task 2', userId);

      // Create a file just under 5MB (4.5MB to account for multipart overhead)
      const largeSizeFileBuffer = createTestFileBuffer(4.5 * 1024 * 1024); // 4.5MB

      // Upload file
      const response = await request(testApp)
        .post(`/api/tasks/${taskId}/upload`)
        .set('Authorization', `Bearer ${token}`)
        .attach('file', largeSizeFileBuffer, {
          filename: 'large-size-file.txt',
          contentType: 'text/plain',
        });

      // Should succeed
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      // Verify file stored in database
      const task = await Task.findById(taskId);
      expect(task).not.toBeNull();
      expect(task!.attachments.length).toBe(1);
    });
  });

  describe('Invalid file types', () => {
    test('should reject executable files', async () => {
      // Create user, workspace, and task
      const { userId, token } = await createUserAndGetToken(
        'test3@example.com',
        'password123',
        'Test User 3'
      );
      const workspaceId = await createWorkspace('Test Workspace 3', userId);
      const taskId = await createTask(workspaceId, 'Test Task 3', userId);

      // Try to upload executable file
      const fileBuffer = createTestFileBuffer(1024);
      const response = await request(testApp)
        .post(`/api/tasks/${taskId}/upload`)
        .set('Authorization', `Bearer ${token}`)
        .attach('file', fileBuffer, {
          filename: 'malicious.exe',
          contentType: 'application/x-msdownload',
        });

      // Should fail
      expect([400, 500]).toContain(response.status);

      // Verify no file stored in database
      const task = await Task.findById(taskId);
      expect(task).not.toBeNull();
      expect(task!.attachments.length).toBe(0);
    });

    test('should reject shell scripts', async () => {
      // Create user, workspace, and task
      const { userId, token } = await createUserAndGetToken(
        'test4@example.com',
        'password123',
        'Test User 4'
      );
      const workspaceId = await createWorkspace('Test Workspace 4', userId);
      const taskId = await createTask(workspaceId, 'Test Task 4', userId);

      // Try to upload shell script
      const fileBuffer = createTestFileBuffer(1024);
      const response = await request(testApp)
        .post(`/api/tasks/${taskId}/upload`)
        .set('Authorization', `Bearer ${token}`)
        .attach('file', fileBuffer, {
          filename: 'script.sh',
          contentType: 'application/x-sh',
        });

      // Should fail
      expect([400, 500]).toContain(response.status);

      // Verify no file stored in database
      const task = await Task.findById(taskId);
      expect(task).not.toBeNull();
      expect(task!.attachments.length).toBe(0);
    });

    test('should reject HTML files', async () => {
      // Create user, workspace, and task
      const { userId, token } = await createUserAndGetToken(
        'test5@example.com',
        'password123',
        'Test User 5'
      );
      const workspaceId = await createWorkspace('Test Workspace 5', userId);
      const taskId = await createTask(workspaceId, 'Test Task 5', userId);

      // Try to upload HTML file
      const fileBuffer = createTestFileBuffer(1024);
      const response = await request(testApp)
        .post(`/api/tasks/${taskId}/upload`)
        .set('Authorization', `Bearer ${token}`)
        .attach('file', fileBuffer, {
          filename: 'page.html',
          contentType: 'text/html',
        });

      // Should fail
      expect([400, 500]).toContain(response.status);

      // Verify no file stored in database
      const task = await Task.findById(taskId);
      expect(task).not.toBeNull();
      expect(task!.attachments.length).toBe(0);
    });
  });

  describe('Authentication requirements', () => {
    test('should reject upload without authentication token', async () => {
      // Create user, workspace, and task
      const { userId } = await createUserAndGetToken(
        'test6@example.com',
        'password123',
        'Test User 6'
      );
      const workspaceId = await createWorkspace('Test Workspace 6', userId);
      const taskId = await createTask(workspaceId, 'Test Task 6', userId);

      // Try to upload without token
      const fileBuffer = createTestFileBuffer(1024);
      const response = await request(testApp)
        .post(`/api/tasks/${taskId}/upload`)
        .attach('file', fileBuffer, {
          filename: 'test-file.txt',
          contentType: 'text/plain',
        });

      // Should fail with 401
      expect(response.status).toBe(401);

      // Verify no file stored in database
      const task = await Task.findById(taskId);
      expect(task).not.toBeNull();
      expect(task!.attachments.length).toBe(0);
    });

    test('should reject upload with invalid authentication token', async () => {
      // Create user, workspace, and task
      const { userId } = await createUserAndGetToken(
        'test7@example.com',
        'password123',
        'Test User 7'
      );
      const workspaceId = await createWorkspace('Test Workspace 7', userId);
      const taskId = await createTask(workspaceId, 'Test Task 7', userId);

      // Try to upload with invalid token
      const fileBuffer = createTestFileBuffer(1024);
      const response = await request(testApp)
        .post(`/api/tasks/${taskId}/upload`)
        .set('Authorization', 'Bearer invalid-token-12345')
        .attach('file', fileBuffer, {
          filename: 'test-file.txt',
          contentType: 'text/plain',
        });

      // Should fail with 401
      expect(response.status).toBe(401);

      // Verify no file stored in database
      const task = await Task.findById(taskId);
      expect(task).not.toBeNull();
      expect(task!.attachments.length).toBe(0);
    });

    test('should reject upload when user lacks workspace access', async () => {
      // Create two users
      const user1 = await createUserAndGetToken(
        'user1@example.com',
        'password123',
        'User 1'
      );
      const user2 = await createUserAndGetToken(
        'user2@example.com',
        'password123',
        'User 2'
      );

      // User1 creates workspace and task
      const workspaceId = await createWorkspace('User1 Workspace', user1.userId);
      const taskId = await createTask(workspaceId, 'User1 Task', user1.userId);

      // User2 tries to upload file to user1's task
      const fileBuffer = createTestFileBuffer(1024);
      const response = await request(testApp)
        .post(`/api/tasks/${taskId}/upload`)
        .set('Authorization', `Bearer ${user2.token}`)
        .attach('file', fileBuffer, {
          filename: 'test-file.txt',
          contentType: 'text/plain',
        });

      // Should fail with 403
      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('FORBIDDEN');

      // Verify no file stored in database
      const task = await Task.findById(taskId);
      expect(task).not.toBeNull();
      expect(task!.attachments.length).toBe(0);
    });
  });

  describe('Missing file scenarios', () => {
    test('should reject upload request without file attachment', async () => {
      // Create user, workspace, and task
      const { userId, token } = await createUserAndGetToken(
        'test8@example.com',
        'password123',
        'Test User 8'
      );
      const workspaceId = await createWorkspace('Test Workspace 8', userId);
      const taskId = await createTask(workspaceId, 'Test Task 8', userId);

      // Try to upload without attaching a file
      const response = await request(testApp)
        .post(`/api/tasks/${taskId}/upload`)
        .set('Authorization', `Bearer ${token}`);

      // Should fail with 400
      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('NO_FILE_UPLOADED');

      // Verify no file stored in database
      const task = await Task.findById(taskId);
      expect(task).not.toBeNull();
      expect(task!.attachments.length).toBe(0);
    });
  });

  describe('Invalid task scenarios', () => {
    test('should reject upload to non-existent task', async () => {
      // Create user
      const { token } = await createUserAndGetToken(
        'test9@example.com',
        'password123',
        'Test User 9'
      );

      // Try to upload to non-existent task
      const fakeTaskId = new mongoose.Types.ObjectId();
      const fileBuffer = createTestFileBuffer(1024);
      const response = await request(testApp)
        .post(`/api/tasks/${fakeTaskId}/upload`)
        .set('Authorization', `Bearer ${token}`)
        .attach('file', fileBuffer, {
          filename: 'test-file.txt',
          contentType: 'text/plain',
        });

      // Should fail with 404
      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('TASK_NOT_FOUND');
    });

    test('should reject upload with invalid task ID format', async () => {
      // Create user
      const { token } = await createUserAndGetToken(
        'test10@example.com',
        'password123',
        'Test User 10'
      );

      // Try to upload with invalid task ID
      const fileBuffer = createTestFileBuffer(1024);
      const response = await request(testApp)
        .post('/api/tasks/invalid-id-format/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', fileBuffer, {
          filename: 'test-file.txt',
          contentType: 'text/plain',
        });

      // Should fail with 400
      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_TASK_ID');
    });
  });
});
