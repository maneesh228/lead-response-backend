// Socket.IO Client for Real-time Updates
// Place this file in: src/services/socketService.js

import { io } from 'socket.io-client';

let socket = null;

/**
 * Initialize Socket.IO connection
 * @param {string} token - JWT authentication token
 * @returns {Socket} Socket.IO client instance
 */
export const initializeSocket = (token) => {
  if (socket?.connected) {
    console.log('Socket already connected');
    return socket;
  }

  const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

  socket = io(API_URL, {
    auth: {
      token: token
    },
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionAttempts: 5
  });

  // Connection events
  socket.on('connect', () => {
    console.log('✅ Socket.IO connected:', socket.id);
  });

  socket.on('disconnect', (reason) => {
    console.log('❌ Socket.IO disconnected:', reason);
  });

  socket.on('connect_error', (error) => {
    console.error('Socket connection error:', error.message);
  });

  return socket;
};

/**
 * Disconnect Socket.IO
 */
export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
    console.log('Socket disconnected');
  }
};

/**
 * Get current socket instance
 * @returns {Socket|null}
 */
export const getSocket = () => {
  return socket;
};

/**
 * Subscribe to new Facebook messages
 * @param {Function} callback - Callback function called when new message arrives
 */
export const onFacebookNewMessage = (callback) => {
  if (!socket) {
    console.error('Socket not initialized');
    return;
  }
  
  socket.on('facebook:new_message', callback);
};

/**
 * Subscribe to new Instagram messages
 * @param {Function} callback - Callback function called when new message arrives
 */
export const onInstagramNewMessage = (callback) => {
  if (!socket) {
    console.error('Socket not initialized');
    return;
  }
  
  socket.on('instagram:new_message', callback);
};

/**
 * Subscribe to message sent events
 * @param {Function} callback - Callback function called when message is sent
 */
export const onMessageSent = (callback) => {
  if (!socket) {
    console.error('Socket not initialized');
    return;
  }
  
  socket.on('message:sent', callback);
};

/**
 * Unsubscribe from Facebook messages
 */
export const offFacebookNewMessage = () => {
  if (socket) {
    socket.off('facebook:new_message');
  }
};

/**
 * Unsubscribe from Instagram messages
 */
export const offInstagramNewMessage = () => {
  if (socket) {
    socket.off('instagram:new_message');
  }
};

/**
 * Unsubscribe from message sent events
 */
export const offMessageSent = () => {
  if (socket) {
    socket.off('message:sent');
  }
};

/**
 * Subscribe to leads updates (optional)
 */
export const subscribeToLeads = () => {
  if (socket) {
    socket.emit('subscribe:leads');
  }
};

/**
 * Unsubscribe from leads updates
 */
export const unsubscribeFromLeads = () => {
  if (socket) {
    socket.emit('unsubscribe:leads');
  }
};
