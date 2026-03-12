import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from './src/server';
import request from 'supertest';

async function run() {
    try {
        console.log('Starting MongoMemoryServer...');
        const mongoServer = await MongoMemoryServer.create();
        const mongoUri = mongoServer.getUri();
        console.log('MongoURI:', mongoUri);

        console.log('Connecting to Mongoose...');
        await mongoose.connect(mongoUri);
        console.log('Connected to Mongoose');

        console.log('Sending request to /health...');
        const response = await request(app).get('/health');
        console.log('Health check status:', response.status);
        console.log('Health check body:', response.body);

        console.log('Disconnecting...');
        await mongoose.disconnect();
        await mongoServer.stop();
        console.log('Done.');
    } catch (error) {
        console.error('Error:', error);
    }
}

run();
