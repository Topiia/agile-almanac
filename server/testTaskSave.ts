import mongoose from 'mongoose';
import Task from './src/models/Task';
import dotenv from 'dotenv';

dotenv.config();

async function runTest() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/agile-almanac');
    
    // Create dummy objects
    const userObjectId = new mongoose.Types.ObjectId();
    const workspaceObjectId = new mongoose.Types.ObjectId();
    
    const task = new Task({
      workspace: workspaceObjectId,
      title: 'Test Task',
      description: 'Test Desc',
      assignedTo: null,
      status: 'todo',
      dueDate: new Date(),
      attachments: [],
      createdBy: userObjectId,
    });
    
    console.log('Validating task...');
    const err = task.validateSync();
    if(err) {
      console.log('Validation Error:', err);
    } else {
      console.log('Validation passed');
    }

    console.log('Trying to save task...');
    await task.save();
    console.log('Task saved successfully!');
  } catch(e) {
    console.log('Error creating task:', e);
  } finally {
    process.exit(0);
  }
}

runTest();
