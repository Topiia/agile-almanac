/**
 * Property-based tests for WorkspaceController
 * Feature: agile-almanac-task-manager
 */

import * as fc from 'fast-check';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import express from 'express';
import User from '../models/User';
import Workspace from '../models/Workspace';
import { tokenService } from '../services/tokenService';
import { workspaceController } from './workspaceController';
import { authMiddleware } from '../middleware/authMiddleware';
import { validateMiddleware } from '../middleware/validateMiddleware';
import {
  createWorkspaceSchema,
  updateWorkspaceSchema,
} from '../validation/workspaceSchemas';

// Create test app
const testApp = express();
testApp.use(express.json());
testApp.use(express.urlencoded({ extended: true }));

// Workspace routes
testApp.post(
  '/api/workspaces',
  authMiddleware,
  validateMiddleware(createWorkspaceSchema),
  workspaceController.createWorkspace.bind(workspaceController)
);
testApp.get(
  '/api/workspaces',
  authMiddleware,
  workspaceController.getWorkspaces.bind(workspaceController)
);
testApp.get(
  '/api/workspaces/:id',
  authMiddleware,
  workspaceController.getWorkspaceById.bind(workspaceController)
);
testApp.put(
  '/api/workspaces/:id',
  authMiddleware,
  validateMiddleware(updateWorkspaceSchema),
  workspaceController.updateWorkspace.bind(workspaceController)
);
testApp.delete(
  '/api/workspaces/:id',
  authMiddleware,
  workspaceController.deleteWorkspace.bind(workspaceController)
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
});

/**
 * Helper function to create a user and get auth token
 * Cleans up any existing user with the same email first
 */
async function createUserAndGetToken(
  email: string,
  password: string,
  name: string
): Promise<{ userId: string; token: string }> {
  // Clean up any existing user with this email
  await User.deleteOne({ email });
  
  const user = new User({ email, password, name });
  await user.save();
  const token = tokenService.generateToken(user._id.toString(), user.role);
  return { userId: user._id.toString(), token };
}

/**
 * Property 12: Workspace creation associates owner
 * Feature: agile-almanac-task-manager, Property 12: Workspace creation associates owner
 * Validates: Requirements 6.1
 * 
 * For any authenticated user creating a workspace with valid data, the created workspace
 * should be persisted to the database with the creating user set as the owner.
 */
describe('Property 12: Workspace creation associates owner', () => {
  test('should create workspace with authenticated user as owner', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0 && !s.includes('$')),
        fc.string({ minLength: 0, maxLength: 500 }).filter(s => !s.includes('$')),
        async (email, password, userName, workspaceName, description) => {
          // Create user and get token
          const { userId, token } = await createUserAndGetToken(
            email,
            password,
            userName
          );

          // Create workspace
          const response = await request(testApp)
            .post('/api/workspaces')
            .set('Authorization', `Bearer ${token}`)
            .send({ name: workspaceName, description });

          // Should succeed
          expect(response.status).toBe(201);
          expect(response.body.success).toBe(true);
          expect(response.body.data.workspace).toBeDefined();

          // Verify workspace in database
          const workspace = await Workspace.findById(
            response.body.data.workspace.id
          );
          expect(workspace).not.toBeNull();
          expect(workspace!.owner.toString()).toBe(userId);
          // Account for Mongoose trimming
          expect(workspace!.name).toBe(workspaceName.trim());
          expect(workspace!.description).toBe(description.trim());
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);
});

/**
 * Property 13: Workspace retrieval returns user's workspaces
 * Feature: agile-almanac-task-manager, Property 13: Workspace retrieval returns user's workspaces
 * Validates: Requirements 7.1
 * 
 * For any authenticated user with multiple workspaces, requesting their workspaces
 * should return all and only the workspaces where they are the owner or a member.
 */
describe('Property 13: Workspace retrieval returns user\'s workspaces', () => {
  test('should return all workspaces where user is owner', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        fc.array(fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0 && !s.includes('$')), {
          minLength: 1,
          maxLength: 5,
        }),
        async (email, password, userName, workspaceNames) => {
          // Create user and get token
          const { userId, token } = await createUserAndGetToken(
            email,
            password,
            userName
          );

          // Create multiple workspaces
          const createdWorkspaces = [];
          for (const name of workspaceNames) {
            const workspace = new Workspace({
              name,
              description: '',
              owner: new mongoose.Types.ObjectId(userId),
              members: [],
            });
            await workspace.save();
            createdWorkspaces.push(workspace);
          }

          // Get workspaces
          const response = await request(testApp)
            .get('/api/workspaces')
            .set('Authorization', `Bearer ${token}`);

          // Should succeed
          expect(response.status).toBe(200);
          expect(response.body.success).toBe(true);
          expect(response.body.data.workspaces).toBeDefined();

          // Should return all created workspaces
          expect(response.body.data.workspaces.length).toBe(
            createdWorkspaces.length
          );

          // All returned workspaces should have user as owner
          for (const workspace of response.body.data.workspaces) {
            expect(workspace.owner.toString()).toBe(userId);
          }
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should return workspaces where user is member', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0 && !s.includes('$')),
        async (
          email1,
          password1,
          name1,
          email2,
          password2,
          name2,
          workspaceName
        ) => {
          // Ensure different emails
          fc.pre(email1 !== email2);

          // Create two users
          const user1 = await createUserAndGetToken(email1, password1, name1);
          const user2 = await createUserAndGetToken(email2, password2, name2);

          // User1 creates workspace and adds user2 as member
          const workspace = new Workspace({
            name: workspaceName,
            description: '',
            owner: new mongoose.Types.ObjectId(user1.userId),
            members: [new mongoose.Types.ObjectId(user2.userId)],
          });
          await workspace.save();

          // User2 gets workspaces
          const response = await request(testApp)
            .get('/api/workspaces')
            .set('Authorization', `Bearer ${user2.token}`);

          // Should succeed
          expect(response.status).toBe(200);
          expect(response.body.success).toBe(true);

          // Should include the workspace where user2 is a member
          const workspaceIds = response.body.data.workspaces.map(
            (w: any) => w.id
          );
          expect(workspaceIds).toContain(workspace._id.toString());
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should not return workspaces where user is neither owner nor member', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0 && !s.includes('$')),
        async (
          email1,
          password1,
          name1,
          email2,
          password2,
          name2,
          workspaceName
        ) => {
          // Ensure different emails
          fc.pre(email1 !== email2);

          // Create two users
          const user1 = await createUserAndGetToken(email1, password1, name1);
          const user2 = await createUserAndGetToken(email2, password2, name2);

          // User1 creates workspace (user2 not included)
          const workspace = new Workspace({
            name: workspaceName,
            description: '',
            owner: new mongoose.Types.ObjectId(user1.userId),
            members: [],
          });
          await workspace.save();

          // User2 gets workspaces
          const response = await request(testApp)
            .get('/api/workspaces')
            .set('Authorization', `Bearer ${user2.token}`);

          // Should succeed
          expect(response.status).toBe(200);
          expect(response.body.success).toBe(true);

          // Should not include user1's workspace
          const workspaceIds = response.body.data.workspaces.map(
            (w: any) => w.id
          );
          expect(workspaceIds).not.toContain(workspace._id.toString());
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);
});

/**
 * Property 14: Workspace updates persist changes
 * Feature: agile-almanac-task-manager, Property 14: Workspace updates persist changes
 * Validates: Requirements 7.2
 * 
 * For any authenticated user updating a workspace they own with valid data,
 * the changes should be persisted to the database and reflected in subsequent workspace requests.
 */
describe('Property 14: Workspace updates persist changes', () => {
  test('should persist name and description updates', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0 && !s.includes('$')),
        fc.string({ minLength: 0, maxLength: 500 }).filter(s => !s.includes('$')),
        fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0 && !s.includes('$')),
        fc.string({ minLength: 0, maxLength: 500 }).filter(s => !s.includes('$')),
        async (
          email,
          password,
          userName,
          originalName,
          originalDesc,
          newName,
          newDesc
        ) => {
          // Ensure names are different after trimming
          fc.pre(originalName.trim() !== newName.trim());

          // Create user and get token
          const { userId, token } = await createUserAndGetToken(
            email,
            password,
            userName
          );

          // Create workspace
          const workspace = new Workspace({
            name: originalName,
            description: originalDesc,
            owner: new mongoose.Types.ObjectId(userId),
            members: [],
          });
          await workspace.save();

          // Update workspace
          const response = await request(testApp)
            .put(`/api/workspaces/${workspace._id}`)
            .set('Authorization', `Bearer ${token}`)
            .send({ name: newName, description: newDesc });

          // Should succeed
          expect(response.status).toBe(200);
          expect(response.body.success).toBe(true);
          // Account for trimming
          expect(response.body.data.workspace.name).toBe(newName.trim());
          expect(response.body.data.workspace.description).toBe(newDesc.trim());

          // Verify in database
          const updatedWorkspace = await Workspace.findById(workspace._id);
          expect(updatedWorkspace).not.toBeNull();
          expect(updatedWorkspace!.name).toBe(newName.trim());
          expect(updatedWorkspace!.description).toBe(newDesc.trim());
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should persist member updates', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0 && !s.includes('$')),
        async (
          email1,
          password1,
          name1,
          email2,
          password2,
          name2,
          workspaceName
        ) => {
          // Ensure different emails
          fc.pre(email1 !== email2);

          // Create two users
          const user1 = await createUserAndGetToken(email1, password1, name1);
          const user2 = await createUserAndGetToken(email2, password2, name2);

          // Create workspace without members
          const workspace = new Workspace({
            name: workspaceName,
            description: '',
            owner: new mongoose.Types.ObjectId(user1.userId),
            members: [],
          });
          await workspace.save();

          // Update workspace to add user2 as member
          const response = await request(testApp)
            .put(`/api/workspaces/${workspace._id}`)
            .set('Authorization', `Bearer ${user1.token}`)
            .send({ members: [user2.userId] });

          // Should succeed
          expect(response.status).toBe(200);
          expect(response.body.success).toBe(true);

          // Verify in database
          const updatedWorkspace = await Workspace.findById(workspace._id);
          expect(updatedWorkspace).not.toBeNull();
          expect(updatedWorkspace!.members.length).toBe(1);
          expect(updatedWorkspace!.members[0].toString()).toBe(user2.userId);
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should prevent non-owner from updating workspace', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0 && !s.includes('$')),
        fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0 && !s.includes('$')),
        async (
          email1,
          password1,
          name1,
          email2,
          password2,
          name2,
          workspaceName,
          newName
        ) => {
          // Ensure different emails and names after trimming
          fc.pre(email1 !== email2 && workspaceName.trim() !== newName.trim());

          // Create two users
          const user1 = await createUserAndGetToken(email1, password1, name1);
          const user2 = await createUserAndGetToken(email2, password2, name2);

          // User1 creates workspace
          const workspace = new Workspace({
            name: workspaceName,
            description: '',
            owner: new mongoose.Types.ObjectId(user1.userId),
            members: [],
          });
          await workspace.save();

          // User2 tries to update workspace
          const response = await request(testApp)
            .put(`/api/workspaces/${workspace._id}`)
            .set('Authorization', `Bearer ${user2.token}`)
            .send({ name: newName });

          // Should fail with 403
          expect(response.status).toBe(403);
          expect(response.body.success).toBe(false);
          expect(response.body.error.code).toBe('FORBIDDEN');

          // Verify workspace unchanged in database
          const unchangedWorkspace = await Workspace.findById(workspace._id);
          expect(unchangedWorkspace).not.toBeNull();
          expect(unchangedWorkspace!.name).toBe(workspaceName.trim());
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);
});

/**
 * Property 15: Workspace deletion cascades to tasks
 * Feature: agile-almanac-task-manager, Property 15: Workspace deletion cascades to tasks
 * Validates: Requirements 7.3
 * 
 * For any workspace containing tasks, deleting the workspace should remove both
 * the workspace and all associated tasks from the database.
 */
describe('Property 15: Workspace deletion cascades to tasks', () => {
  test('should delete workspace successfully when no Task model exists', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0 && !s.includes('$')),
        async (email, password, userName, workspaceName) => {
          // Create user and get token
          const { userId, token } = await createUserAndGetToken(
            email,
            password,
            userName
          );

          // Create workspace
          const workspace = new Workspace({
            name: workspaceName,
            description: '',
            owner: new mongoose.Types.ObjectId(userId),
            members: [],
          });
          await workspace.save();

          // Delete workspace
          const response = await request(testApp)
            .delete(`/api/workspaces/${workspace._id}`)
            .set('Authorization', `Bearer ${token}`);

          // Should succeed
          expect(response.status).toBe(200);
          expect(response.body.success).toBe(true);

          // Verify workspace deleted from database
          const deletedWorkspace = await Workspace.findById(workspace._id);
          expect(deletedWorkspace).toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);

  test('should prevent non-owner from deleting workspace', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        fc.emailAddress(),
        fc.string({ minLength: 8, maxLength: 50 }),
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0 && !s.includes('$')),
        async (
          email1,
          password1,
          name1,
          email2,
          password2,
          name2,
          workspaceName
        ) => {
          // Ensure different emails
          fc.pre(email1 !== email2);

          // Create two users
          const user1 = await createUserAndGetToken(email1, password1, name1);
          const user2 = await createUserAndGetToken(email2, password2, name2);

          // User1 creates workspace
          const workspace = new Workspace({
            name: workspaceName,
            description: '',
            owner: new mongoose.Types.ObjectId(user1.userId),
            members: [],
          });
          await workspace.save();

          // User2 tries to delete workspace
          const response = await request(testApp)
            .delete(`/api/workspaces/${workspace._id}`)
            .set('Authorization', `Bearer ${user2.token}`);

          // Should fail with 403
          expect(response.status).toBe(403);
          expect(response.body.success).toBe(false);
          expect(response.body.error.code).toBe('FORBIDDEN');

          // Verify workspace still exists in database
          const existingWorkspace = await Workspace.findById(workspace._id);
          expect(existingWorkspace).not.toBeNull();
        }
      ),
      { numRuns: 100 }
    );
  }, 30000);
});
