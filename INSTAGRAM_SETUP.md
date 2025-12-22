# Instagram Messaging Setup Guide

## Prerequisites
✅ Facebook Developer App already created
✅ Facebook Page already connected
✅ Webhook already configured and verified

## Step 1: Connect Instagram Business Account to Facebook Page

1. **Convert to Business Account** (if not already):
   - Open Instagram app on mobile
   - Go to Settings > Account > Switch to Professional Account
   - Choose "Business" account type

2. **Link to Facebook Page**:
   - In Instagram: Settings > Account > Linked accounts > Facebook
   - OR in Facebook: Settings > Instagram > Connect Account
   - Select your Facebook Page (ID: 957156747470590)

## Step 2: Add Instagram Product to Your Facebook App

1. Go to [Facebook Developers](https://developers.facebook.com/apps)
2. Select your app
3. Click **Add Product** in left sidebar
4. Find **Instagram** and click **Set Up**
5. Click **Instagram Messaging** (not Instagram Basic Display)

## Step 3: Configure Instagram Webhook

1. In your app dashboard, go to **Instagram > Configuration**
2. Under **Webhooks**, you'll see it uses the same webhook as Messenger
3. Subscribe to these events:
   - ✅ messages
   - ✅ messaging_postbacks (optional, for button clicks)
   - ✅ message_reactions (optional)

4. **Important**: Make sure your ngrok is running and webhook URL is still active

## Step 4: Generate Instagram Access Token

1. Go to [Graph API Explorer](https://developers.facebook.com/tools/explorer/)
2. Select your app from dropdown
3. Add these permissions:
   - ✅ instagram_basic
   - ✅ instagram_manage_messages
   - ✅ pages_messaging
   - ✅ pages_read_engagement
   - ✅ pages_manage_metadata

4. Click **Generate Access Token**
5. Copy the token (it's the same as your Facebook Page token - they're unified)

## Step 5: Find Your Instagram Business Account ID

Run this in PowerShell:
```powershell
$pageId = "957156747470590"
$token = "YOUR_ACCESS_TOKEN"
Invoke-RestMethod -Uri "https://graph.facebook.com/v18.0/$pageId?fields=instagram_business_account&access_token=$token"
```

This returns your Instagram account ID. Save it in `.env`:
```
INSTAGRAM_ACCOUNT_ID=your_instagram_id_here
```

## Step 6: Test Instagram Integration

1. **Make sure server is running**:
   ```powershell
   npm run dev
   ```

2. **Send a test DM to your Instagram Business account** from another Instagram account

3. **Check server logs** - you should see:
   ```
   📨 Webhook POST received
   📩 Instagram event details: { ... }
   🔄 Starting auto-sync to database...
   ✅ Auto-sync completed: { channel: 'instagram' }
   ```

4. **Check database**:
   ```
   GET http://localhost:3001/api/facebook/enquiries
   ```
   You should see the Instagram message with `"channel": "instagram"`

## How It Works

The webhook automatically detects if a message is from Instagram or Facebook Messenger:

- **Instagram**: `entry.id` ≠ Facebook Page ID
- **Facebook**: `entry.id` = Facebook Page ID

Both use the same webhook endpoint (`/webhook`) and store messages in the same database with different `channel` values.

## Troubleshooting

### "Invalid OAuth access token"
- Generate a new token with instagram permissions
- Make sure you selected the correct app in Graph API Explorer

### No webhook events received
- Check if Instagram account is properly linked to Facebook Page
- Verify webhook subscriptions are enabled for Instagram
- Ensure ngrok is still running (URLs expire after ~2 hours on free plan)
- Test webhook verification: `GET https://your-ngrok-url/webhook?hub.mode=subscribe&hub.verify_token=my_verify_token_123&hub.challenge=test`

### Messages appear but with wrong channel
- The detection logic uses `entry.id !== PAGE_ID` to identify Instagram
- Check server logs to see what `entry.id` is being received
- You may need to adjust the detection logic if needed

## Current Status

✅ Database schema supports Instagram (`channel` enum includes "instagram")
✅ Webhook handler detects Instagram vs Facebook automatically
✅ Sync function accepts `channel` parameter
✅ Server logs show platform (Instagram/Facebook Messenger)
✅ API returns channel information for frontend filtering

## Next Steps

1. Complete Instagram Business account setup
2. Add Instagram product to Facebook app
3. Test with real Instagram DM
4. Update frontend to filter by channel
5. Consider adding Instagram-specific features (stories, comments, etc.)
