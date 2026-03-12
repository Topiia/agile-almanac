/**
 * Property-based tests for TaskController
 * Feature: agile-almanac-task-manager
 */

import * as fc from 'fast-check';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import express from 'express';
import User from '../models/User';
import Workspace from '../models/Workspace';
import Task from '../models/Task';
import { tokenService } from '../services/tokenService';
import { taskController } from './taskController';
import { authMiddleware } from '../middleware/authMiddleware';
import { validateMiddleware } from '../middleware/validateMiddleware';
import { createTaskSchema, updateTaskSchema } from '../validation/taskSchemas';

// Create test app
const testApp = express();
testApp.use(express.json());
testApp.use(express.urlencoded({ extended: true }));

// Task routes
testApp.post(
  '/api/workspaces/:workspaceId/tasks',
  authMiddleware,
  validateMiddleware(createTaskSchema),
  taskController.createTask.bind(taskController)
);
testApp.get(
  '/api/workspaces/:workspaceId/tasks',
  authMiddleware,
  taskController.getTasks.bind(taskController)
);
testApp.get(
  '/api/tasks/:id',
  authMiddleware,
  taskController.getTaskById.bind(taskController)
);
testApp.put(
  '/api/tasks/:id',
  authMiddleware,
  validateMiddleware(updateTaskSchema),
  taskController.updateTask.bind(taskController)
);
testApp.delete(
  '/api/tasks/:id',
  authMiddleware,
  taskController.deleteTask.bind(taskController)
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
  await Workspace.deleteMany({});
  await Task.deleteMany({});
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
 * Property 16: Task creation persists all fields
 * Feature: agile-almanac-task-manager, Property 16: Task creation persists all fields
 * Validates: Requirements 8.1, 8.3
 *
 * For any authenticated user creating a task with valid data in a workspace they have access to,
 * the task should be persisted with all specified fields (title, description, assignedTo, status, dueDate)
 * and associated with the correct workspace.
 */
describe('Property 16: Task creation persists all fields', () => {
  test('should persist all task fields to database', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        fc.string({ minLength: 0, maxLength: 2000 }),
        fc.constantFrom('todo', 'in-progress', 'done'),
        fc.option(fc.date({ min: new Date(), max: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000) })),
        async (
          email,
          password,
          userName,
          workspaceName,
          taskTitle,
          taskDescription,
          taskStatus,
          dueDate
        ) => {
          // Create user and workspace
          const { userId, token } = await createUserAndGetToken(email, password, userName);
          const workspaceId = await createWorkspace(workspaceName, userId);

          // Create task
          const taskData: any = {
            title: taskTitle,
            description: taskDescription,
            status: taskStatus,
          };

          if (dueDate && !isNaN(dueDate.getTime())) {
            taskData.dueDate = dueDate.toISOString();
          }

          const response = await request(testApp)
            .post(`/api/workspaces/${workspaceId}/tasks`)
            .set('Authorization', `Bearer ${token}`)
            .send(taskData);

          // Should succeed
          expect(response.status).toBe(201);
          expect(response.body.success).toBe(true);
          expect(response.body.data.task).toBeDefined();

          // Verify task in database
          const task = await Task.findById(response.body.data.task.id);
          expect(task).not.toBeNull();
          expect(task!.workspace.toString()).toBe(workspaceId.toString());
          // Title and description are sanitized ($ removed) then trimmed
          expect(task!.title).toBe(taskTitle.replace(/\$/g, '').trim());
          expect(task!.description).toBe(taskDescription.replace(/\$/g, '').trim());
          expect(task!.status).toBe(taskStatus);
          expect(task!.createdBy.toString()).toBe(userId);

          if (dueDate && !isNaN(dueDate.getTime())) {
            expect(task!.dueDate).toEqual(dueDate);
          } else {
            expect(task!.dueDate).toBeNull();
          }
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should associate task with assignedTo user when provided', async () => {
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
        async (
          email1,
          password1,
          name1,
          email2,
          password2,
          name2,
          workspaceName,
          taskTitle
        ) => {
          fc.pre(email1 !== email2);

          // Create two users
          const user1 = await createUserAndGetToken(email1, password1, name1);
          const user2 = await createUserAndGetToken(email2, password2, name2);

          // Create workspace
          const workspaceId = await createWorkspace(workspaceName, user1.userId);

          // Create task with assignedTo
          const response = await request(testApp)
            .post(`/api/workspaces/${workspaceId}/tasks`)
            .set('Authorization', `Bearer ${user1.token}`)
            .send({
              title: taskTitle,
              description: '',
              assignedTo: user2.userId,
            });

          // Should succeed
          expect(response.status).toBe(201);
          expect(response.body.success).toBe(true);

          // Verify assignedTo in database
          const task = await Task.findById(response.body.data.task.id);
          expect(task).not.toBeNull();
          expect(task!.assignedTo).not.toBeNull();
          expect(task!.assignedTo!.toString()).toBe(user2.userId);
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should prevent task creation in workspace without access', async () => {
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
        async (
          email1,
          password1,
          name1,
          email2,
          password2,
          name2,
          workspaceName,
          taskTitle
        ) => {
          fc.pre(email1 !== email2);

          // Create two users
          const user1 = await createUserAndGetToken(email1, password1, name1);
          const user2 = await createUserAndGetToken(email2, password2, name2);

          // User1 creates workspace
          const workspaceId = await createWorkspace(workspaceName, user1.userId);

          // User2 tries to create task in user1's workspace
          const response = await request(testApp)
            .post(`/api/workspaces/${workspaceId}/tasks`)
            .set('Authorization', `Bearer ${user2.token}`)
            .send({
              title: taskTitle,
              description: '',
            });

          // Should fail with 403
          expect(response.status).toBe(403);
          expect(response.body.success).toBe(false);
          expect(response.body.error.code).toBe('FORBIDDEN');
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);
});

/**
 * Property 17: Task retrieval returns workspace tasks
 * Feature: agile-almanac-task-manager, Property 17: Task retrieval returns workspace tasks
 * Validates: Requirements 9.1
 *
 * For any workspace with multiple tasks, requesting tasks for that workspace
 * should return all and only the tasks associated with that workspace.
 */
describe('Property 17: Task retrieval returns workspace tasks', () => {
  test('should return all tasks for workspace', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.array(
          fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
          { minLength: 1, maxLength: 5 }
        ),
        async (email, password, userName, workspaceName, taskTitles) => {
          // Create user and workspace
          const { userId, token } = await createUserAndGetToken(email, password, userName);
          const workspaceId = await createWorkspace(workspaceName, userId);

          // Create multiple tasks
          const createdTasks = [];
          for (const title of taskTitles) {
            const task = new Task({
              workspace: workspaceId,
              title,
              description: '',
              status: 'todo',
              createdBy: new mongoose.Types.ObjectId(userId),
            });
            await task.save();
            createdTasks.push(task);
          }

          // Get tasks
          const response = await request(testApp)
            .get(`/api/workspaces/${workspaceId}/tasks`)
            .set('Authorization', `Bearer ${token}`);

          // Should succeed
          expect(response.status).toBe(200);
          expect(response.body.success).toBe(true);
          expect(response.body.data.tasks).toBeDefined();

          // Should return all created tasks
          expect(response.body.data.tasks.length).toBe(createdTasks.length);

          // All returned tasks should belong to the workspace
          for (const task of response.body.data.tasks) {
            expect(task.workspace.toString()).toBe(workspaceId.toString());
          }
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should not return tasks from other workspaces', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        async (
          email,
          password,
          userName,
          workspace1Name,
          workspace2Name,
          task1Title,
          task2Title
        ) => {
          fc.pre(workspace1Name.trim() !== workspace2Name.trim());

          // Create user and two workspaces
          const { userId, token } = await createUserAndGetToken(email, password, userName);
          const workspace1Id = await createWorkspace(workspace1Name, userId);
          const workspace2Id = await createWorkspace(workspace2Name, userId);

          // Create task in workspace1
          const task1 = new Task({
            workspace: workspace1Id,
            title: task1Title,
            description: '',
            status: 'todo',
            createdBy: new mongoose.Types.ObjectId(userId),
          });
          await task1.save();

          // Create task in workspace2
          const task2 = new Task({
            workspace: workspace2Id,
            title: task2Title,
            description: '',
            status: 'todo',
            createdBy: new mongoose.Types.ObjectId(userId),
          });
          await task2.save();

          // Get tasks for workspace1
          const response = await request(testApp)
            .get(`/api/workspaces/${workspace1Id}/tasks`)
            .set('Authorization', `Bearer ${token}`);

          // Should succeed
          expect(response.status).toBe(200);
          expect(response.body.success).toBe(true);

          // Should only return task1
          expect(response.body.data.tasks.length).toBe(1);
          expect(response.body.data.tasks[0].id).toBe(task1._id.toString());
          expect(response.body.data.tasks[0].workspace.toString()).toBe(workspace1Id.toString());
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should prevent task retrieval without workspace access', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        async (email1, password1, name1, email2, password2, name2, workspaceName) => {
          fc.pre(email1 !== email2);

          // Create two users
          const user1 = await createUserAndGetToken(email1, password1, name1);
          const user2 = await createUserAndGetToken(email2, password2, name2);

          // User1 creates workspace
          const workspaceId = await createWorkspace(workspaceName, user1.userId);

          // User2 tries to get tasks
          const response = await request(testApp)
            .get(`/api/workspaces/${workspaceId}/tasks`)
            .set('Authorization', `Bearer ${user2.token}`);

          // Should fail with 403
          expect(response.status).toBe(403);
          expect(response.body.success).toBe(false);
          expect(response.body.error.code).toBe('FORBIDDEN');
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);
});

/**
 * Property 18: Task updates persist changes
 * Feature: agile-almanac-task-manager, Property 18: Task updates persist changes
 * Validates: Requirements 9.2
 *
 * For any authenticated user updating a task in a workspace they have access to with valid data,
 * the changes should be persisted to the database and reflected in subsequent task requests.
 */
describe('Property 18: Task updates persist changes', () => {
  test('should persist title and description updates', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        fc.string({ minLength: 0, maxLength: 2000 }),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        fc.string({ minLength: 0, maxLength: 2000 }),
        async (
          email,
          password,
          userName,
          workspaceName,
          originalTitle,
          originalDesc,
          newTitle,
          newDesc
        ) => {
          fc.pre(originalTitle.trim() !== newTitle.trim());

          // Create user and workspace
          const { userId, token } = await createUserAndGetToken(email, password, userName);
          const workspaceId = await createWorkspace(workspaceName, userId);

          // Create task
          const task = new Task({
            workspace: workspaceId,
            title: originalTitle,
            description: originalDesc,
            status: 'todo',
            createdBy: new mongoose.Types.ObjectId(userId),
          });
          await task.save();

          // Update task
          const response = await request(testApp)
            .put(`/api/tasks/${task._id}`)
            .set('Authorization', `Bearer ${token}`)
            .send({ title: newTitle, description: newDesc });

          // Should succeed
          expect(response.status).toBe(200);
          expect(response.body.success).toBe(true);
          // Title and description are sanitized ($ removed) then trimmed
          expect(response.body.data.task.title).toBe(newTitle.replace(/\$/g, '').trim());
          expect(response.body.data.task.description).toBe(newDesc.replace(/\$/g, '').trim());

          // Verify in database
          const updatedTask = await Task.findById(task._id);
          expect(updatedTask).not.toBeNull();
          expect(updatedTask!.title).toBe(newTitle.replace(/\$/g, '').trim());
          expect(updatedTask!.description).toBe(newDesc.replace(/\$/g, '').trim());
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should persist status updates', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        fc.constantFrom('todo', 'in-progress', 'done'),
        fc.constantFrom('todo', 'in-progress', 'done'),
        async (email, password, userName, workspaceName, taskTitle, originalStatus, newStatus) => {
          fc.pre(originalStatus !== newStatus);

          // Create user and workspace
          const { userId, token } = await createUserAndGetToken(email, password, userName);
          const workspaceId = await createWorkspace(workspaceName, userId);

          // Create task
          const task = new Task({
            workspace: workspaceId,
            title: taskTitle,
            description: '',
            status: originalStatus,
            createdBy: new mongoose.Types.ObjectId(userId),
          });
          await task.save();

          // Update status
          const response = await request(testApp)
            .put(`/api/tasks/${task._id}`)
            .set('Authorization', `Bearer ${token}`)
            .send({ status: newStatus });

          // Should succeed
          expect(response.status).toBe(200);
          expect(response.body.success).toBe(true);
          expect(response.body.data.task.status).toBe(newStatus);

          // Verify in database
          const updatedTask = await Task.findById(task._id);
          expect(updatedTask).not.toBeNull();
          expect(updatedTask!.status).toBe(newStatus);
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should prevent task update without workspace access', async () => {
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
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        async (
          email1,
          password1,
          name1,
          email2,
          password2,
          name2,
          workspaceName,
          originalTitle,
          newTitle
        ) => {
          fc.pre(email1 !== email2 && originalTitle.trim() !== newTitle.trim());

          // Create two users
          const user1 = await createUserAndGetToken(email1, password1, name1);
          const user2 = await createUserAndGetToken(email2, password2, name2);

          // User1 creates workspace and task
          const workspaceId = await createWorkspace(workspaceName, user1.userId);
          const task = new Task({
            workspace: workspaceId,
            title: originalTitle,
            description: '',
            status: 'todo',
            createdBy: new mongoose.Types.ObjectId(user1.userId),
          });
          await task.save();

          // User2 tries to update task
          const response = await request(testApp)
            .put(`/api/tasks/${task._id}`)
            .set('Authorization', `Bearer ${user2.token}`)
            .send({ title: newTitle });

          // Should fail with 403
          expect(response.status).toBe(403);
          expect(response.body.success).toBe(false);
          expect(response.body.error.code).toBe('FORBIDDEN');

          // Verify task unchanged in database
          const unchangedTask = await Task.findById(task._id);
          expect(unchangedTask).not.toBeNull();
          expect(unchangedTask!.title).toBe(originalTitle.trim());
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);
});

/**
 * Property 19: Task deletion removes from database
 * Feature: agile-almanac-task-manager, Property 19: Task deletion removes from database
 * Validates: Requirements 9.3
 *
 * For any task in a workspace, deleting the task should remove it from the database
 * such that subsequent queries do not return it.
 */
describe('Property 19: Task deletion removes from database', () => {
  test('should delete task from database', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 200 }).filter((s) => s.trim().length > 0 && s.replace(/\$/g, '').trim().length > 0),
        async (email, password, userName, workspaceName, taskTitle) => {
          // Create user and workspace
          const { userId, token } = await createUserAndGetToken(email, password, userName);
          const workspaceId = await createWorkspace(workspaceName, userId);

          // Create task
          const task = new Task({
            workspace: workspaceId,
            title: taskTitle,
            description: '',
            status: 'todo',
            createdBy: new mongoose.Types.ObjectId(userId),
          });
          await task.save();

          // Delete task
          const response = await request(testApp)
            .delete(`/api/tasks/${task._id}`)
            .set('Authorization', `Bearer ${token}`);

          // Should succeed
          expect(response.status).toBe(200);
          expect(response.body.success).toBe(true);

          // Verify task deleted from database
          const deletedTask = await Task.findById(task._id);
          expect(deletedTask).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should prevent task deletion without workspace access', async () => {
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
          const task = new Task({
            workspace: workspaceId,
            title: taskTitle,
            description: '',
            status: 'todo',
            createdBy: new mongoose.Types.ObjectId(user1.userId),
          });
          await task.save();

          // User2 tries to delete task
          const response = await request(testApp)
            .delete(`/api/tasks/${task._id}`)
            .set('Authorization', `Bearer ${user2.token}`);

          // Should fail with 403
          expect(response.status).toBe(403);
          expect(response.body.success).toBe(false);
          expect(response.body.error.code).toBe('FORBIDDEN');

          // Verify task still exists in database
          const existingTask = await Task.findById(task._id);
          expect(existingTask).not.toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);
});
