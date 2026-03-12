const mongoose = require('mongoose');
const Task = require('./src/models/Task').default;
const Workspace = require('./src/models/Workspace').default;
const User = require('./src/models/User').default;
const dotenv = require('dotenv');

dotenv.config();

async function runTest() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    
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
  } catch(e) {
    console.log('Error:', e);
  } finally {
    process.exit(0);
  }
}

runTest();
