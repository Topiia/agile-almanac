import { io, Socket } from 'socket.io-client';
import { Task } from '../types';
import { store } from '../store';
import { logger } from '../utils/logger';

class SocketService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000; // Start with 1 second
  private maxReconnectDelay = 30000; // Max 30 seconds
  private isConnecting = false;
  private connectionListeners: Array<(connected: boolean) => void> = [];

  private currentToken: string | null = null;

  /**
   * Initialize WebSocket connection with JWT authentication
   */
  connect(): void {
    const state = store.getState();
    const token = state.auth.token;

    if (!token) {
      console.warn('Cannot connect to WebSocket: No authentication token');
      this.isConnecting = false;
      return;
    }

    // If already connected with the same token, do nothing
    if (this.socket?.connected && this.currentToken === token) {
      return;
    }

    // If connected with different token (or no token recorded), disconnect first
    if (this.socket && this.currentToken !== token) {
      console.log('Token changed, reconnecting WebSocket...');
      this.disconnect();
    }

    if (this.isConnecting) {
      return;
    }

    this.isConnecting = true;
    this.currentToken = token;

    // Get base URL and convert to WebSocket URL
    const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
    const socketUrl = apiBaseUrl.replace('/api', '').replace('http', 'ws');

    this.socket = io(socketUrl, {
      auth: {
        token,
      },
      reconnection: true,
      reconnectionAttempts: this.maxReconnectAttempts,
      reconnectionDelay: this.reconnectDelay,
      reconnectionDelayMax: this.maxReconnectDelay,
      timeout: 10000,
    });

    this.setupEventListeners();
    this.isConnecting = false;
  }

  /**
   * Set up Socket.IO event listeners
   */
  private setupEventListeners(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('WebSocket connected:', this.socket?.id);
      this.reconnectAttempts = 0;
      this.reconnectDelay = 1000;
      this.notifyConnectionListeners(true);
    });

    this.socket.on('disconnect', (reason) => {
      console.log('WebSocket disconnected:', reason);
      this.notifyConnectionListeners(false);

      // Handle reconnection with exponential backoff
      if (reason === 'io server disconnect') {
        // Server disconnected, manually reconnect
        this.handleReconnection();
      }
    });

    this.socket.on('connect_error', (error) => {
      logger.error('WebSocket connection error', { error });
      this.notifyConnectionListeners(false);
      this.handleReconnection();
    });

    this.socket.on('error', (error) => {
      logger.error('WebSocket error', { error });
    });
  }

  /**
   * Handle reconnection with exponential backoff
   */
  private handleReconnection(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      logger.error('Max reconnection attempts reached');
      return;
    }

    this.reconnectAttempts++;
    const delay = Math.min(
      this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1),
      this.maxReconnectDelay
    );

    console.log(`Attempting to reconnect in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);

    setTimeout(() => {
      if (this.socket && !this.socket.connected) {
        this.socket.connect();
      }
    }, delay);
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.reconnectAttempts = 0;
      this.reconnectDelay = 1000;
    }
  }

  /**
   * Join a workspace room to receive real-time updates
   */
  joinWorkspace(workspaceId: string): void {
    if (!this.socket?.connected) {
      console.warn('Cannot join workspace: Socket not connected');
      return;
    }

    this.socket.emit('join-workspace', workspaceId);
    console.log(`Joined workspace room: ${workspaceId}`);
  }

  /**
   * Leave a workspace room
   */
  leaveWorkspace(workspaceId: string): void {
    if (!this.socket?.connected) {
      return;
    }

    this.socket.emit('leave-workspace', workspaceId);
    console.log(`Left workspace room: ${workspaceId}`);
  }

  /**
   * Listen for task updates
   */
  onTaskUpdate(callback: (data: { task: Task }) => void): void {
    if (!this.socket) {
      console.warn('Cannot listen for task updates: Socket not initialized');
      return;
    }

    this.socket.on('task-updated', callback);
  }

  /**
   * Remove task update listener
   */
  offTaskUpdate(callback?: (data: { task: Task }) => void): void {
    if (!this.socket) return;

    if (callback) {
      this.socket.off('task-updated', callback);
    } else {
      this.socket.off('task-updated');
    }
  }

  /**
   * Add connection status listener
   */
  onConnectionChange(callback: (connected: boolean) => void): void {
    this.connectionListeners.push(callback);
  }

  /**
   * Remove connection status listener
   */
  offConnectionChange(callback: (connected: boolean) => void): void {
    this.connectionListeners = this.connectionListeners.filter(cb => cb !== callback);
  }

  /**
   * Notify all connection listeners
   */
  private notifyConnectionListeners(connected: boolean): void {
    this.connectionListeners.forEach(callback => callback(connected));
  }

  /**
   * Check if socket is connected
   */
  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  /**
   * Get socket instance (for advanced usage)
   */
  getSocket(): Socket | null {
    return this.socket;
  }
}

// Export singleton instance
const socketService = new SocketService();
export default socketService;
