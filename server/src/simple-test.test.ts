// Set environment variables BEFORE importing app
process.env.JWT_SECRET = 'test-secret-key-must-be-at-least-32-chars-long-for-security';
process.env.NODE_ENV = 'test';

import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from './server';
import User from './models/User';

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const mongoUri = mongoServer.getUri();

    await mongoose.disconnect();
    await mongoose.connect(mongoUri);
});

afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
});

afterEach(async () => {
    await User.deleteMany({});
});

describe('Simple Registration Test', () => {
    it('should register a user', async () => {
        const userData = {
            email: 'test@example.com',
            password: 'TestPassword123!',
            name: 'Test User',
        };

        const response = await request(app)
            .post('/api/auth/register')
            .send(userData);

        console.log('Response status:', response.status);
        console.log('Response body:', JSON.stringify(response.body, null, 2));

        expect(response.status).toBe(201);
    });
});
