# Facebook Access Token Error - Fix Guide

## ❌ Error:
```json
{
    "message": "Error validating access token: The session is invalid because the user logged out.",
    "type": "OAuthException",
    "code": 190,
    "error_subcode": 467
}
```

## 🔍 Root Cause:
Your Facebook Access Token has **expired** or become **invalid**. This happens when:
- User access token expired (short-lived tokens last 1-2 hours)
- User changed password
- User logged out of Facebook
- Token was revoked
- App permissions were removed

## ✅ Solutions:

### Option 1: Get a Long-Lived Page Access Token (Recommended)

#### Step 1: Get a User Access Token
1. Go to [Facebook Graph API Explorer](https://developers.facebook.com/tools/explorer/)
2. Select your App from the dropdown
3. Click "Generate Access Token"
4. Grant these permissions:
   - `pages_show_list`
   - `pages_messaging`
   - `pages_read_engagement`
   - `pages_manage_metadata`
   - `instagram_basic`
   - `instagram_manage_messages`
   - `instagram_manage_comments`

5. Copy the **User Access Token** (short-lived)

#### Step 2: Exchange for Long-Lived User Token
Run this in your browser or Postman:

```
https://graph.facebook.com/v18.0/oauth/access_token?grant_type=fb_exchange_token&client_id=YOUR_APP_ID&client_secret=YOUR_APP_SECRET&fb_exchange_token=SHORT_LIVED_USER_TOKEN
```

**Replace:**
- `YOUR_APP_ID` - Your Facebook App ID
- `YOUR_APP_SECRET` - Your Facebook App Secret
- `SHORT_LIVED_USER_TOKEN` - Token from Step 1

You'll get a response like:
```json
{
  "access_token": "LONG_LIVED_USER_TOKEN",
  "token_type": "bearer",
  "expires_in": 5183944
}
```

#### Step 3: Get Your Page ID
```
https://graph.facebook.com/v18.0/me/accounts?access_token=LONG_LIVED_USER_TOKEN
```

Find your page in the response and note the `id` and `access_token` (this is the Page Access Token).

#### Step 4: Get Long-Lived Page Access Token
The Page Access Token from Step 3 is already long-lived and **never expires** as long as:
- The app is not deleted
- The user doesn't remove app permissions
- The page admin status isn't removed

#### Step 5: Update Your .env File
```env
FACEBOOK_PAGE_ID=YOUR_PAGE_ID_HERE
FACEBOOK_ACCESS_TOKEN=LONG_LIVED_PAGE_TOKEN_HERE
```

---

### Option 2: Quick Test with Graph API Explorer Token (Temporary - 1 hour)

1. Go to [Graph API Explorer](https://developers.facebook.com/tools/explorer/)
2. Select your app
3. Click "Generate Access Token"
4. Grant required permissions
5. Copy the token
6. Update `.env` file (only lasts 1-2 hours)

---

### Option 3: Use System User Token (Best for Production)

System User tokens **never expire** and are perfect for server-to-server communication.

#### Steps:
1. Go to [Meta Business Suite](https://business.facebook.com/)
2. Click **Business Settings** → **Users** → **System Users**
3. Click **Add** to create a new system user
4. Give it a name (e.g., "Lead Response Bot")
5. Assign **Admin** role
6. Click **Generate New Token**
7. Select your app
8. Choose these permissions:
   - `pages_messaging`
   - `pages_read_engagement`
   - `pages_manage_metadata`
   - `instagram_manage_messages`
   - `instagram_manage_comments`
9. Copy the token (it never expires!)
10. Update `.env` file

---

## 🧪 Test Your New Token

### Test in Terminal:
```bash
curl -X GET "https://graph.facebook.com/v18.0/YOUR_PAGE_ID?fields=id,name&access_token=YOUR_NEW_TOKEN"
```

### Test via Your API:
```bash
curl http://localhost:5000/api/facebook/test
```

---

## 🔐 Instagram Token Setup

For Instagram, you need to:

1. Connect your Instagram Business Account to your Facebook Page
2. Use the same Page Access Token
3. Get Instagram Account ID:

```
https://graph.facebook.com/v18.0/YOUR_PAGE_ID?fields=instagram_business_account&access_token=YOUR_PAGE_TOKEN
```

Update `.env`:
```env
INSTAGRAM_ACCOUNT_ID=your_ig_account_id
INSTAGRAM_ACCESS_TOKEN=same_as_facebook_token
```

---

## 🛡️ Token Security Best Practices

1. **Never commit tokens to Git**
   - Add `.env` to `.gitignore`
   
2. **Use environment variables**
   - Store tokens in `.env` file only
   
3. **Rotate tokens periodically**
   - Even long-lived tokens should be rotated for security
   
4. **Use System User for production**
   - More reliable than personal user tokens

---

## 📝 Updated .env Template

```env
# MongoDB
MONGO_URI=mongodb://localhost:27017/lead-response

# Server
PORT=5000
JWT_SECRET=your_jwt_secret_key

# Facebook/Instagram
FACEBOOK_PAGE_ID=your_page_id
FACEBOOK_ACCESS_TOKEN=your_long_lived_page_token
INSTAGRAM_ACCOUNT_ID=your_instagram_business_account_id
INSTAGRAM_ACCESS_TOKEN=your_long_lived_page_token

# Webhook
FACEBOOK_VERIFY_TOKEN=my_verify_token_123
```

---

## 🚨 Common Issues

### Issue: Token still fails after refresh
**Solution:** Check that your app has all required permissions approved

### Issue: "This endpoint requires the 'pages_messaging' permission"
**Solution:** Regenerate token with `pages_messaging` permission checked

### Issue: Instagram messages not working
**Solution:** Ensure Instagram account is connected to your Facebook Page and is a Business Account

---

## 📞 Quick Help Commands

### Check token validity:
```bash
curl "https://graph.facebook.com/v18.0/me?access_token=YOUR_TOKEN"
```

### Debug token:
```bash
curl "https://graph.facebook.com/v18.0/debug_token?input_token=YOUR_TOKEN&access_token=YOUR_APP_TOKEN"
```

### Get token info:
```bash
curl "https://graph.facebook.com/v18.0/oauth/access_token_info?access_token=YOUR_TOKEN"
```

---

## ✅ After Fixing

Once you've updated your token:

1. Restart your backend server
2. Test with: `GET http://localhost:5000/api/facebook/test`
3. Try sending a message again

Your send-message API should now work! 🎉
