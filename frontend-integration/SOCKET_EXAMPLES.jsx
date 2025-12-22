// Example: How to use Socket.IO for real-time updates
// Place this in your React components

import React, { useEffect, useState } from 'react';
import { 
  initializeSocket, 
  disconnectSocket,
  onFacebookNewMessage,
  onInstagramNewMessage,
  onMessageSent,
  offFacebookNewMessage,
  offInstagramNewMessage,
  offMessageSent
} from '../services/socketService';

// ========================================
// EXAMPLE 1: Initialize Socket.IO on Login
// ========================================

const App = () => {
  const [user, setUser] = useState(null);

  useEffect(() => {
    // Initialize socket when user logs in
    if (user?.token) {
      const socket = initializeSocket(user.token);
      
      // Cleanup on logout
      return () => {
        disconnectSocket();
      };
    }
  }, [user]);

  return <div>Your App</div>;
};

// ========================================
// EXAMPLE 2: Listen for New Messages in Dashboard
// ========================================

const Dashboard = () => {
  const [leads, setLeads] = useState([]);
  const [notification, setNotification] = useState(null);

  useEffect(() => {
    // Listen for new Facebook messages
    onFacebookNewMessage((data) => {
      console.log('New Facebook message:', data);
      
      // Show notification
      setNotification({
        type: 'facebook',
        message: `New message from ${data.lead.name}`,
        data: data
      });

      // Update leads list if it's a new lead
      if (data.isNewLead) {
        setLeads(prev => [data.lead, ...prev]);
      } else {
        // Update existing lead
        setLeads(prev => prev.map(lead => 
          lead._id === data.leadId 
            ? { ...lead, message: data.message }
            : lead
        ));
      }

      // Auto-hide notification after 5 seconds
      setTimeout(() => setNotification(null), 5000);
    });

    // Listen for new Instagram messages
    onInstagramNewMessage((data) => {
      console.log('New Instagram message:', data);
      
      setNotification({
        type: 'instagram',
        message: `New ${data.sourceType} from ${data.lead.name}`,
        data: data
      });

      if (data.isNewLead) {
        setLeads(prev => [data.lead, ...prev]);
      }
    });

    // Listen for sent messages
    onMessageSent((data) => {
      console.log('Message sent:', data);
      
      // Update the conversation with sent message
      setLeads(prev => prev.map(lead => 
        lead._id === data.leadId 
          ? { 
              ...lead, 
              lastMessage: data.message,
              lastMessageTime: data.timestamp 
            }
          : lead
      ));
    });

    // Cleanup listeners on unmount
    return () => {
      offFacebookNewMessage();
      offInstagramNewMessage();
      offMessageSent();
    };
  }, []);

  return (
    <div>
      {notification && (
        <div className="notification">
          <strong>{notification.type === 'facebook' ? '💬' : '📸'}</strong>
          {notification.message}
        </div>
      )}
      
      <div className="leads-list">
        {leads.map(lead => (
          <div key={lead._id}>
            <h3>{lead.name}</h3>
            <p>{lead.message}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

// ========================================
// EXAMPLE 3: Real-time Chat Component
// ========================================

const ChatComponent = ({ leadId }) => {
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    // Listen for new messages for this specific lead
    const handleNewMessage = (data) => {
      if (data.leadId === leadId) {
        setMessages(prev => [...prev, {
          text: data.message,
          from: 'customer',
          timestamp: data.timestamp
        }]);
      }
    };

    const handleSentMessage = (data) => {
      if (data.leadId === leadId) {
        setMessages(prev => [...prev, {
          text: data.message,
          from: 'me',
          timestamp: data.timestamp
        }]);
      }
    };

    onFacebookNewMessage(handleNewMessage);
    onInstagramNewMessage(handleNewMessage);
    onMessageSent(handleSentMessage);

    return () => {
      offFacebookNewMessage();
      offInstagramNewMessage();
      offMessageSent();
    };
  }, [leadId]);

  return (
    <div className="chat">
      {messages.map((msg, idx) => (
        <div key={idx} className={`message ${msg.from}`}>
          {msg.text}
        </div>
      ))}
    </div>
  );
};

// ========================================
// EXAMPLE 4: Notification Toast Component
// ========================================

const NotificationToast = () => {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const addToast = (type, data) => {
      const toast = {
        id: Date.now(),
        type,
        data,
        timestamp: new Date()
      };
      
      setToasts(prev => [...prev, toast]);
      
      // Auto-remove after 5 seconds
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== toast.id));
      }, 5000);
    };

    onFacebookNewMessage((data) => {
      addToast('facebook', data);
      // Play notification sound
      new Audio('/notification.mp3').play();
    });

    onInstagramNewMessage((data) => {
      addToast('instagram', data);
      new Audio('/notification.mp3').play();
    });

    return () => {
      offFacebookNewMessage();
      offInstagramNewMessage();
    };
  }, []);

  return (
    <div className="toast-container">
      {toasts.map(toast => (
        <div key={toast.id} className="toast">
          <span>{toast.type === 'facebook' ? '💬 Facebook' : '📸 Instagram'}</span>
          <p>New message from {toast.data.lead.name}</p>
          <small>{toast.data.message}</small>
        </div>
      ))}
    </div>
  );
};

// ========================================
// EXAMPLE 5: Custom Hook for Socket Events
// ========================================

const useSocketEvents = () => {
  const [newMessages, setNewMessages] = useState([]);

  useEffect(() => {
    const handleMessage = (data) => {
      setNewMessages(prev => [data, ...prev]);
    };

    onFacebookNewMessage(handleMessage);
    onInstagramNewMessage(handleMessage);

    return () => {
      offFacebookNewMessage();
      offInstagramNewMessage();
    };
  }, []);

  return { newMessages };
};

// Usage:
const MyComponent = () => {
  const { newMessages } = useSocketEvents();
  
  return (
    <div>
      <h2>New Messages: {newMessages.length}</h2>
    </div>
  );
};

export default App;
