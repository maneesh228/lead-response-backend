# Socket.IO Connection Fix

## Error
```
GET http://localhost:3001/socket.io/?EIO=4&transport=polling&t=z4jo2pu1&sid=KW6O7Ob2yxtI1Zi2AAAw 400 (Bad Request)
```

## Root Cause
The Socket.IO client is trying to connect to the wrong port OR not sending the JWT token correctly.

## Solution

### Step 1: Set Frontend Environment Variable
Create or update `.env` file in your **frontend project root**:

```env
REACT_APP_API_URL=http://localhost:3001
```

### Step 2: Verify Token is Being Passed
In your React component where you initialize the socket, make sure you're passing the token:

```javascript
import { initializeSocket } from './services/socketService';

// Get token from localStorage or your auth context
const token = localStorage.getItem('token');

if (token) {
  initializeSocket(token);
} else {
  console.error('No JWT token found - cannot connect to Socket.IO');
}
```

### Step 3: Check Token Format
The token should be your JWT token that you use for regular API requests. Test it:

```javascript
// In browser console
console.log('Token:', localStorage.getItem('token'));
```

It should look like: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`

### Step 4: Restart Frontend Development Server
After updating `.env`:

```bash
# Stop the frontend dev server (Ctrl+C)
# Then restart it
npm start
```

## Testing

### Test 1: Check Console Logs
Open browser DevTools → Console. You should see:
```
✅ Socket.IO connected: <socket-id>
```

### Test 2: Check Network Tab
Open DevTools → Network → Filter by "socket.io"
- Should see successful WebSocket upgrade (101 Switching Protocols)
- Or successful polling requests (200 OK)

## Common Issues

### Issue: "Authentication error: No token provided"
**Fix:** You're not passing the token to `initializeSocket()`

```javascript
// ❌ Wrong
initializeSocket();

// ✅ Correct
const token = localStorage.getItem('token');
initializeSocket(token);
```

### Issue: "Authentication error: Invalid token"
**Fix:** Token is expired or malformed
- Login again to get a fresh token
- Check if token exists: `console.log(localStorage.getItem('token'))`

### Issue: Still connecting to port 5000
**Fix:** Environment variable not loaded
- Delete `.env` and recreate it
- Restart development server
- Hard-coded fallback in socketService.js might need update

### Issue: CORS error
**Fix:** Frontend running on wrong port
- Backend expects frontend on `http://localhost:3000`
- Check your frontend dev server port
- If different, update backend's CORS settings in `index.js`

## Alternative: Hardcode for Testing

If environment variables aren't working, temporarily hardcode in `socketService.js`:

```javascript
// Line 18-19 in socketService.js
// const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';
const API_URL = 'http://localhost:3001'; // Hardcoded for testing
```

**Remember to revert this before production!**

## Verify Backend is Running

Check that backend server is running on port 3001:

```bash
# In PowerShell
Get-NetTCPConnection -LocalPort 3001 -State Listen -ErrorAction SilentlyContinue
```

Should show:
```
LocalAddress  LocalPort  RemoteAddress  RemotePort  State
------------  ---------  -------------  ----------  -----
0.0.0.0       3001       0.0.0.0        0           Listen
```

Or just visit: http://localhost:3001/ (should show "Lead Response Monitoring Backend Running")

## Debug Mode

Add more logging to see what's happening:

```javascript
// In your component where you initialize socket
const token = localStorage.getItem('token');
console.log('Initializing socket with token:', token ? 'Token exists' : 'NO TOKEN');
console.log('Token length:', token?.length);
console.log('API URL:', process.env.REACT_APP_API_URL);

const socket = initializeSocket(token);
```

## Still Not Working?

Share the following information:
1. Browser console logs (full output)
2. Frontend `.env` file contents
3. Result of: `localStorage.getItem('token')` in browser console
4. Frontend dev server port (shown when you run `npm start`)
