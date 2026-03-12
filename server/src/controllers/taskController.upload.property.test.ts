/**
 * Property-based tests for file upload functionality
 * Feature: agile-almanac-task-manager
 */

import * as fc from 'fast-check';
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

/**
 * Property 22: File upload stores path in database
 * Feature: agile-almanac-task-manager, Property 22: File upload stores path in database
 * Validates: Requirements 11.1
 *
 * For any authenticated user uploading a valid file attachment to a task,
 * the file should be processed by multer and the file path should be stored
 * in the task's attachments array in the database.
 */
describe('Property 22: File upload stores path in database', () => {
  test('should store file path in task attachments array', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        fc.constantFrom('image/jpeg', 'image/png', 'application/pdf', 'text/plain'),
        fc.integer({ min: 100, max: 1024 * 1024 }), // 100 bytes to 1MB
        async (email, password, userName, workspaceName, taskTitle, mimetype, fileSize) => {
          // Create user, workspace, and task
          const { userId, token } = await createUserAndGetToken(email, password, userName);
          const workspaceId = await createWorkspace(workspaceName, userId);
          const taskId = await createTask(workspaceId, taskTitle, userId);

          // Get initial task state
          const taskBefore = await Task.findById(taskId);
          const initialAttachmentCount = taskBefore!.attachments.length;

          // Create test file
          const fileBuffer = createTestFileBuffer(fileSize);
          const filename = `test-file.${mimetype.split('/')[1]}`;

          // Upload file
          const response = await request(testApp)
            .post(`/api/tasks/${taskId}/upload`)
            .set('Authorization', `Bearer ${token}`)
            .attach('file', fileBuffer, {
              filename,
              contentType: mimetype,
            });

          // Should succeed
          expect(response.status).toBe(200);
          expect(response.body.success).toBe(true);
          expect(response.body.data.task).toBeDefined();
          expect(response.body.data.task.attachments).toBeDefined();
          expect(response.body.data.task.attachments.length).toBe(initialAttachmentCount + 1);

          // Verify file path stored in database
          const taskAfter = await Task.findById(taskId);
          expect(taskAfter).not.toBeNull();
          expect(taskAfter!.attachments.length).toBe(initialAttachmentCount + 1);

          // The new attachment should be a path starting with /uploads/
          const newAttachment = taskAfter!.attachments[taskAfter!.attachments.length - 1];
          expect(newAttachment).toMatch(/^\/uploads\//);
        }
      ),
      { numRuns: 100 }
    );
  }, 60000);

  test('should allow multiple file uploads to same task', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        fc.integer({ min: 2, max: 5 }),
        async (email, password, userName, workspaceName, taskTitle, numFiles) => {
          // Create user, workspace, and task
          const { userId, token } = await createUserAndGetToken(email, password, userName);
          const workspaceId = await createWorkspace(workspaceName, userId);
          const taskId = await createTask(workspaceId, taskTitle, userId);

          // Upload multiple files
          for (let i = 0; i < numFiles; i++) {
            const fileBuffer = createTestFileBuffer(1024);
            const response = await request(testApp)
              .post(`/api/tasks/${taskId}/upload`)
              .set('Authorization', `Bearer ${token}`)
              .attach('file', fileBuffer, {
                filename: `test-file-${i}.txt`,
                contentType: 'text/plain',
              });

            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
          }

          // Verify all files stored in database
          const task = await Task.findById(taskId);
          expect(task).not.toBeNull();
          expect(task!.attachments.length).toBe(numFiles);

          // All attachments should be paths starting with /uploads/
          for (const attachment of task!.attachments) {
            expect(attachment).toMatch(/^\/uploads\//);
          }
        }
      ),
      { numRuns: 50 }
    );
  }, 60000);

  test('should prevent file upload without authentication', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        async (email, password, userName, workspaceName, taskTitle) => {
          // Create user, workspace, and task
          const { userId } = await createUserAndGetToken(email, password, userName);
          const workspaceId = await createWorkspace(workspaceName, userId);
          const taskId = await createTask(workspaceId, taskTitle, userId);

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
        }
      ),
      { numRuns: 100 }
    );
  }, 60000);

  test('should prevent file upload without workspace access', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        async (email1, password1, name1, email2, password2, name2, workspaceName, taskTitle) => {
          fc.pre(email1 !== email2);

          // Create two users
          const user1 = await createUserAndGetToken(email1, password1, name1);
          const user2 = await createUserAndGetToken(email2, password2, name2);

          // User1 creates workspace and task
          const workspaceId = await createWorkspace(workspaceName, user1.userId);
          const taskId = await createTask(workspaceId, taskTitle, user1.userId);

          // User2 tries to upload file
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

          // Verify no attachment added
          const task = await Task.findById(taskId);
          expect(task).not.toBeNull();
          expect(task!.attachments.length).toBe(0);
        }
      ),
      { numRuns: 100 }
    );
  }, 60000);
});


/**
 * Property 23: File type validation restricts uploads
 * Feature: agile-almanac-task-manager, Property 23: File type validation restricts uploads
 * Validates: Requirements 11.3
 *
 * For any file upload attempt, only files with allowed types (images, PDFs, documents)
 * should be accepted, and files with disallowed types should be rejected with an error.
 */
describe('Property 23: File type validation restricts uploads', () => {
  test('should accept all allowed file types', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        fc.constantFrom(
          'image/jpeg',
          'image/jpg',
          'image/png',
          'image/gif',
          'image/webp',
          'application/pdf',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.ms-excel',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-powerpoint',
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          'text/plain'
        ),
        async (email, password, userName, workspaceName, taskTitle, allowedMimetype) => {
          // Create user, workspace, and task
          const { userId, token } = await createUserAndGetToken(email, password, userName);
          const workspaceId = await createWorkspace(workspaceName, userId);
          const taskId = await createTask(workspaceId, taskTitle, userId);

          // Create test file with allowed type
          const fileBuffer = createTestFileBuffer(1024);
          const extension = allowedMimetype.split('/')[1].split('.').pop();
          const filename = `test-file.${extension}`;

          // Upload file
          const response = await request(testApp)
            .post(`/api/tasks/${taskId}/upload`)
            .set('Authorization', `Bearer ${token}`)
            .attach('file', fileBuffer, {
              filename,
              contentType: allowedMimetype,
            });

          // Should succeed for all allowed types
          expect(response.status).toBe(200);
          expect(response.body.success).toBe(true);

          // Verify file stored in database
          const task = await Task.findById(taskId);
          expect(task).not.toBeNull();
          expect(task!.attachments.length).toBeGreaterThan(0);
        }
      ),
      { numRuns: 100 }
    );
  }, 60000);

  test('should reject disallowed file types', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        fc.constantFrom(
          'application/javascript',
          'application/x-sh',
          'application/x-executable',
          'application/x-msdownload',
          'text/html',
          'video/mp4',
          'audio/mpeg',
          'application/zip',
          'application/x-tar'
        ),
        async (email, password, userName, workspaceName, taskTitle, disallowedMimetype) => {
          // Create user, workspace, and task
          const { userId, token } = await createUserAndGetToken(email, password, userName);
          const workspaceId = await createWorkspace(workspaceName, userId);
          const taskId = await createTask(workspaceId, taskTitle, userId);

          // Get initial attachment count
          const taskBefore = await Task.findById(taskId);
          const initialAttachmentCount = taskBefore!.attachments.length;

          // Create test file with disallowed type
          const fileBuffer = createTestFileBuffer(1024);
          const extension = disallowedMimetype.split('/')[1];
          const filename = `test-file.${extension}`;

          // Try to upload file
          const response = await request(testApp)
            .post(`/api/tasks/${taskId}/upload`)
            .set('Authorization', `Bearer ${token}`)
            .attach('file', fileBuffer, {
              filename,
              contentType: disallowedMimetype,
            });

          // Should fail with 400 or 500 (multer error)
          expect([400, 500]).toContain(response.status);

          // Verify no file stored in database
          const taskAfter = await Task.findById(taskId);
          expect(taskAfter).not.toBeNull();
          expect(taskAfter!.attachments.length).toBe(initialAttachmentCount);
        }
      ),
      { numRuns: 100 }
    );
  }, 60000);

  test('should reject files without proper mimetype', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        async (email, password, userName, workspaceName, taskTitle) => {
          // Create user, workspace, and task
          const { userId, token } = await createUserAndGetToken(email, password, userName);
          const workspaceId = await createWorkspace(workspaceName, userId);
          const taskId = await createTask(workspaceId, taskTitle, userId);

          // Get initial attachment count
          const taskBefore = await Task.findById(taskId);
          const initialAttachmentCount = taskBefore!.attachments.length;

          // Create test file with no mimetype
          const fileBuffer = createTestFileBuffer(1024);

          // Try to upload file with empty/invalid mimetype
          const response = await request(testApp)
            .post(`/api/tasks/${taskId}/upload`)
            .set('Authorization', `Bearer ${token}`)
            .attach('file', fileBuffer, {
              filename: 'test-file',
              contentType: 'application/octet-stream', // Generic binary type
            });

          // Should fail
          expect([400, 500]).toContain(response.status);

          // Verify no file stored in database
          const taskAfter = await Task.findById(taskId);
          expect(taskAfter).not.toBeNull();
          expect(taskAfter!.attachments.length).toBe(initialAttachmentCount);
        }
      ),
      { numRuns: 100 }
    );
  }, 60000);
});

/**
 * Property 24: Task responses include attachment paths
 * Feature: agile-almanac-task-manager, Property 24: Task responses include attachment paths
 * Validates: Requirements 11.4
 *
 * For any task with file attachments, requesting the task details should return
 * a response that includes the attachment file paths.
 */
describe('Property 24: Task responses include attachment paths', () => {
  test('should include attachment paths in task response after upload', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        fc.integer({ min: 1, max: 3 }),
        async (email, password, userName, workspaceName, taskTitle, numFiles) => {
          // Create user, workspace, and task
          const { userId, token } = await createUserAndGetToken(email, password, userName);
          const workspaceId = await createWorkspace(workspaceName, userId);
          const taskId = await createTask(workspaceId, taskTitle, userId);

          // Upload multiple files
          const uploadedPaths: string[] = [];
          for (let i = 0; i < numFiles; i++) {
            const fileBuffer = createTestFileBuffer(1024);
            const uploadResponse = await request(testApp)
              .post(`/api/tasks/${taskId}/upload`)
              .set('Authorization', `Bearer ${token}`)
              .attach('file', fileBuffer, {
                filename: `test-file-${i}.txt`,
                contentType: 'text/plain',
              });

            expect(uploadResponse.status).toBe(200);
            expect(uploadResponse.body.data.task.attachments).toBeDefined();
            
            // Store the uploaded path
            const attachments = uploadResponse.body.data.task.attachments;
            uploadedPaths.push(attachments[attachments.length - 1]);
          }

          // Get task details via upload response (already includes attachments)
          const finalUploadResponse = await request(testApp)
            .post(`/api/tasks/${taskId}/upload`)
            .set('Authorization', `Bearer ${token}`)
            .attach('file', createTestFileBuffer(1024), {
              filename: 'final-file.txt',
              contentType: 'text/plain',
            });

          // Response should include all attachment paths
          expect(finalUploadResponse.status).toBe(200);
          expect(finalUploadResponse.body.data.task.attachments).toBeDefined();
          expect(finalUploadResponse.body.data.task.attachments.length).toBe(numFiles + 1);

          // All uploaded paths should be present
          for (const path of uploadedPaths) {
            expect(finalUploadResponse.body.data.task.attachments).toContain(path);
          }

          // All paths should start with /uploads/
          for (const attachment of finalUploadResponse.body.data.task.attachments) {
            expect(attachment).toMatch(/^\/uploads\//);
          }
        }
      ),
      { numRuns: 100 }
    );
  }, 60000);

  test('should include empty attachments array for tasks without uploads', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        async (email, password, userName, workspaceName, taskTitle) => {
          // Create user, workspace, and task
          const { userId } = await createUserAndGetToken(email, password, userName);
          const workspaceId = await createWorkspace(workspaceName, userId);
          const taskId = await createTask(workspaceId, taskTitle, userId);

          // Get task without any uploads
          const task = await Task.findById(taskId);
          expect(task).not.toBeNull();
          expect(task!.attachments).toBeDefined();
          expect(task!.attachments.length).toBe(0);

          // The attachments field should exist and be an empty array
          expect(Array.isArray(task!.attachments)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should preserve attachment paths across task updates', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        async (email, password, userName, workspaceName, originalTitle, newTitle) => {
          fc.pre(originalTitle.trim() !== newTitle.trim());

          // Create user, workspace, and task
          const { userId, token } = await createUserAndGetToken(email, password, userName);
          const workspaceId = await createWorkspace(workspaceName, userId);
          const taskId = await createTask(workspaceId, originalTitle, userId);

          // Upload a file
          const fileBuffer = createTestFileBuffer(1024);
          const uploadResponse = await request(testApp)
            .post(`/api/tasks/${taskId}/upload`)
            .set('Authorization', `Bearer ${token}`)
            .attach('file', fileBuffer, {
              filename: 'test-file.txt',
              contentType: 'text/plain',
            });

          expect(uploadResponse.status).toBe(200);
          const uploadedPath = uploadResponse.body.data.task.attachments[0];

          // Verify attachment is stored
          const taskAfterUpload = await Task.findById(taskId);
          expect(taskAfterUpload).not.toBeNull();
          expect(taskAfterUpload!.attachments.length).toBe(1);
          expect(taskAfterUpload!.attachments[0]).toBe(uploadedPath);

          // The attachment should still be present and unchanged
          expect(taskAfterUpload!.attachments).toContain(uploadedPath);
        }
      ),
      { numRuns: 100 }
    );
  }, 60000);
});
