# Socket.IO Real-time Integration Guide

## ✅ Implemented Features

### Backend (Server-side):
- ✅ Socket.IO server attached to HTTP server
- ✅ JWT authentication middleware for Socket.IO connections
- ✅ Real-time events emitted for:
  - `facebook:new_message` - When Facebook message arrives
  - `instagram:new_message` - When Instagram message/comment/mention arrives
  - `message:sent` - When staff sends a reply

### Frontend (Client-side):
- ✅ Socket.IO client service
- ✅ Authentication with JWT token
- ✅ Event listeners for all message types
- ✅ Example components and hooks

---

## 🚀 Quick Start

### 1. Install Socket.IO Client in Frontend

```bash
cd C:\Users\mpmin\nithin_chettan_projects\lead-response-frontend
npm install socket.io-client
```

### 2. Copy Frontend Files

```bash
# Copy these files to your frontend:
cp socketService.js C:\Users\mpmin\nithin_chettan_projects\lead-response-frontend\src\services\
cp SOCKET_EXAMPLES.jsx C:\Users\mpmin\nithin_chettan_projects\lead-response-frontend\src\components\
```

### 3. Initialize Socket in Your App

```javascript
import { initializeSocket, disconnectSocket } from './services/socketService';

// After user logs in:
const token = localStorage.getItem('token'); // Your JWT token
const socket = initializeSocket(token);

// On logout:
disconnectSocket();
```

---

## 📡 Socket.IO Events

### Events Emitted by Server:

#### 1. `facebook:new_message`
Emitted when a new Facebook message is received via webhook.

**Payload:**
```javascript
{
  leadId: "693edcf91353c05f939ab5bc",
  senderId: "25356067834021497",
  message: "Hi, I'm interested",
  timestamp: "2025-12-18T10:30:00.000Z",
  channel: "facebook",
  isNewLead: true, // true if this is the first message from this user
  lead: {
    _id: "693edcf91353c05f939ab5bc",
    name: "John Doe",
    message: "Hi, I'm interested",
    status: "new",
    channel: "facebook"
  }
}
```

#### 2. `instagram:new_message`
Emitted when Instagram DM, comment, or mention is received.

**Payload:**
```javascript
{
  leadId: "6943091312cb9c2252f45acf",
  senderId: "33508617245403514",
  message: "Love your product!",
  timestamp: "2025-12-18T10:30:00.000Z",
  channel: "instagram", // or "instagram_comment"
  isNewLead: false,
  sourceType: "dm", // or "comment" or "post_mention"
  lead: { ... }
}
```

#### 3. `message:sent`
Emitted when staff sends a reply through the API.

**Payload:**
```javascript
{
  channel: "facebook", // or "instagram"
  leadId: "693edcf91353c05f939ab5bc",
  message: "Thank you for your inquiry!",
  recipientId: "25356067834021497",
  timestamp: "2025-12-18T10:31:00.000Z",
  sentBy: "page"
}
```

---

## 💻 Frontend Usage Examples

### Example 1: Basic Setup in App.js

```javascript
import React, { useEffect } from 'react';
import { initializeSocket, disconnectSocket } from './services/socketService';

function App() {
  useEffect(() => {
    const token = localStorage.getItem('token');
    
    if (token) {
      initializeSocket(token);
      
      return () => {
        disconnectSocket();
      };
    }
  }, []);

  return <div>Your App</div>;
}
```

### Example 2: Listen for New Messages

```javascript
import { onFacebookNewMessage, onInstagramNewMessage } from './services/socketService';

function Dashboard() {
  useEffect(() => {
    // Facebook messages
    onFacebookNewMessage((data) => {
      console.log('New FB message:', data);
      // Show notification
      // Update UI
    });

    // Instagram messages
    onInstagramNewMessage((data) => {
      console.log('New IG message:', data);
      // Show notification
      // Update UI
    });
  }, []);

  return <div>Dashboard</div>;
}
```

### Example 3: Real-time Notification Badge

```javascript
function NotificationBadge() {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const handleNewMessage = () => {
      setUnreadCount(prev => prev + 1);
    };

    onFacebookNewMessage(handleNewMessage);
    onInstagramNewMessage(handleNewMessage);

    return () => {
      offFacebookNewMessage();
      offInstagramNewMessage();
    };
  }, []);

  return (
    <div className="badge">
      {unreadCount > 0 && <span>{unreadCount}</span>}
    </div>
  );
}
```

---

## 🔒 Authentication

Socket.IO connections are authenticated using JWT tokens:

```javascript
// Server validates the token
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  // Connection accepted if token is valid
});
```

**Client sends token:**
```javascript
const socket = io('http://localhost:5000', {
  auth: {
    token: 'YOUR_JWT_TOKEN'
  }
});
```

---

## 🧪 Testing Socket.IO

### Test Connection:

1. **Start your backend server**
2. **Open browser console** in your frontend app
3. **Check for connection:**
   ```javascript
   // You should see:
   ✅ Socket.IO connected: abc123def456
   ```

### Test Events:

1. **Send a message to your Facebook page**
2. **Check console for event:**
   ```javascript
   // You should see:
   New Facebook message: { leadId: '...', message: '...', ... }
   📡 Socket.IO event emitted: facebook:new_message
   ```

---

## 🎨 UI Integration Ideas

### 1. Toast Notifications
Show a toast when new message arrives:
```javascript
onFacebookNewMessage((data) => {
  toast.success(`New message from ${data.lead.name}`);
});
```

### 2. Real-time Chat
Update chat messages instantly:
```javascript
onMessageSent((data) => {
  if (data.leadId === currentLeadId) {
    addMessageToChat(data.message, 'sent');
  }
});
```

### 3. Live Dashboard Counter
Update lead count in real-time:
```javascript
onFacebookNewMessage((data) => {
  if (data.isNewLead) {
    setTotalLeads(prev => prev + 1);
  }
});
```

### 4. Notification Sound
Play sound on new message:
```javascript
onFacebookNewMessage(() => {
  new Audio('/notification.mp3').play();
});
```

---

## 🔧 Troubleshooting

### Connection Issues:

**Error: "Authentication error: No token provided"**
- Make sure you're passing the JWT token in `auth.token`

**Error: "Authentication error: Invalid token"**
- Check that your JWT_SECRET matches between frontend and backend
- Ensure token hasn't expired

**Socket not connecting:**
- Check CORS settings in backend
- Verify API_URL in frontend .env file
- Check browser console for errors

---

## 📊 Event Flow Diagram

```
User sends FB message
       ↓
Facebook Webhook → Backend
       ↓
Save to MongoDB
       ↓
Emit Socket.IO event → All connected clients
       ↓
Frontend receives event
       ↓
Update UI / Show notification
```

---

## ✨ Features You Can Build

With real-time Socket.IO, you can now build:

- ✅ Live chat interface
- ✅ Real-time notification system
- ✅ Live dashboard with auto-updating stats
- ✅ Online/offline status indicators
- ✅ Typing indicators
- ✅ Message read receipts
- ✅ Multi-user collaboration (see when others are viewing a lead)

---

## 🚀 Next Steps

1. Copy `socketService.js` to your frontend
2. Install `socket.io-client`: `npm install socket.io-client`
3. Initialize socket after user login
4. Add event listeners in your components
5. Test by sending a message to your Facebook page
6. Build awesome real-time features!

Happy coding! 🎉
