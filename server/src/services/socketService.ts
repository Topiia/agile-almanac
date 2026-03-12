import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HTTPServer } from 'http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

interface JWTPayload {
  userId: string;
  role: string;
}

interface AuthenticatedSocket extends Socket {
  userId?: string;
  role?: string;
}

let io: SocketIOServer | null = null;

/**
 * Initialize Socket.IO server
 */
export const initializeSocketIO = (server: HTTPServer): SocketIOServer => {
  // Parse allowed origins from environment variable
  const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map(origin => origin.trim())
    : ['http://localhost:3000'];

  io = new SocketIOServer(server, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });

  // WebSocket authentication middleware
  io.use((socket: AuthenticatedSocket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');

      console.log('[WebSocket Auth] Token received:', token ? `${token.substring(0, 20)}...` : 'NO TOKEN');
      console.log('[WebSocket Auth] Handshake auth:', socket.handshake.auth);
      console.log('[WebSocket Auth] Headers authorization:', socket.handshake.headers.authorization);

      if (!token) {
        console.error('[WebSocket Auth] Error: No token provided');
        return next(new Error('Authentication error: No token provided'));
      }

      const jwtSecret = process.env.JWT_SECRET;
      if (!jwtSecret) {
        console.error('[WebSocket Auth] Error: JWT_SECRET not found in environment');
        return next(new Error('Server configuration error'));
      }

      console.log('[WebSocket Auth] Verifying token with secret:', jwtSecret ? 'SECRET EXISTS' : 'NO SECRET');
      const decoded = jwt.verify(token, jwtSecret) as JWTPayload;
      console.log('[WebSocket Auth] Token verified successfully. UserID:', decoded.userId, 'Role:', decoded.role);

      socket.userId = decoded.userId;
      socket.role = decoded.role;
      next();
    } catch (error) {
      console.error('[WebSocket Auth] Token verification failed:', error);
      console.error('[WebSocket Auth] Error message:', (error as Error).message);
      console.error('[WebSocket Auth] Error name:', (error as Error).name);
      next(new Error('Authentication error: Invalid token'));
    }
  });

  // Handle connections
  io.on('connection', (socket: AuthenticatedSocket) => {
    console.log(`Client connected: ${socket.id}, User: ${socket.userId}`);

    // Join workspace room
    socket.on('join-workspace', (workspaceId: string) => {
      if (mongoose.Types.ObjectId.isValid(workspaceId)) {
        socket.join(`workspace:${workspaceId}`);
        console.log(`User ${socket.userId} joined workspace ${workspaceId}`);
      }
    });

    // Leave workspace room
    socket.on('leave-workspace', (workspaceId: string) => {
      socket.leave(`workspace:${workspaceId}`);
      console.log(`User ${socket.userId} left workspace ${workspaceId}`);
    });

    // Handle disconnection
    socket.on('disconnect', () => {
      console.log(`Client disconnected: ${socket.id}`);
    });
  });

  return io;
};

/**
 * Get Socket.IO instance
 */
export const getIO = (): SocketIOServer => {
  if (!io) {
    throw new Error('Socket.IO not initialized');
  }
  return io;
};

/**
 * Emit task update to workspace room
 */
export const emitTaskUpdate = (workspaceId: string, task: any): void => {
  if (!io) {
    console.warn('Socket.IO not initialized, cannot emit task update');
    return;
  }

  io.to(`workspace:${workspaceId}`).emit('task-updated', {
    task: {
      _id: task._id,
      workspace: task.workspace,
      title: task.title,
      description: task.description,
      assignedTo: task.assignedTo,
      status: task.status,
      dueDate: task.dueDate,
      attachments: task.attachments,
      createdBy: task.createdBy,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    },
  });
};
