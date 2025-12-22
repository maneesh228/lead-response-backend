require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const connectDB = require("./db/connect");
const Lead = require("./models/Lead");
const Staff = require("./models/Staff");
const Response = require("./models/Response");
const Score = require("./models/Score");
const authenticateToken = require("./middleware/auth");
const { 
  getFacebookEnquiries, 
  getInstagramEnquiries,
  getConversationMessages, 
  getFacebookLeadAds, 
  getFormLeads, 
  syncFacebookEnquiriesToDB,
  syncInstagramEnquiriesToDB,
  sendFacebookMessage,
  sendInstagramMessage
} = require("./facebook");

const app = express();
const server = http.createServer(app);

// Socket.IO setup with CORS
const io = new Server(server, {
  cors: {
    origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// Socket.IO authentication middleware
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  
  if (!token) {
    return next(new Error('Authentication error: No token provided'));
  }
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.userId = decoded.id;
    socket.userEmail = decoded.email;
    socket.userRole = decoded.role;
    next();
  } catch (err) {
    return next(new Error('Authentication error: Invalid token'));
  }
});

// Socket.IO connection handler
io.on('connection', (socket) => {
  console.log(`✅ User connected: ${socket.userEmail} (${socket.id})`);
  
  // Join user to their own room
  socket.join(`user:${socket.userId}`);
  
  // Handle disconnection
  socket.on('disconnect', () => {
    console.log(`❌ User disconnected: ${socket.userEmail} (${socket.id})`);
  });
  
  // Optional: Handle custom events from client
  socket.on('subscribe:leads', () => {
    socket.join('leads');
    console.log(`📬 ${socket.userEmail} subscribed to leads updates`);
  });
  
  socket.on('unsubscribe:leads', () => {
    socket.leave('leads');
    console.log(`📪 ${socket.userEmail} unsubscribed from leads updates`);
  });
});

// Make io accessible in routes
app.set('io', io);

// Middleware - CORS must be first
const corsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = ['http://localhost:3000', 'http://127.0.0.1:3000'];
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin || allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['Content-Length', 'X-JSON'],
  optionsSuccessStatus: 200
};

app.use(cors(corsOptions));
app.use(express.json());

// Connect to MongoDB
connectDB();

// ============ HOME ROUTE ============

app.get("/", (req, res) => {
  res.send("Lead Response Monitoring Backend Running");
});

// ============ FACEBOOK INTEGRATION ============

// Test Facebook connection
app.get("/api/facebook/test", async (req, res) => {
  const axios = require("axios");
  const PAGE_ID = process.env.FACEBOOK_PAGE_ID;
  const ACCESS_TOKEN = process.env.FACEBOOK_ACCESS_TOKEN;
  
  if (!PAGE_ID || !ACCESS_TOKEN) {
    return res.status(400).json({ 
      success: false,
      error: "Facebook credentials not configured in .env file" 
    });
  }
  
  try {
    // Test basic page access
    const response = await axios.get(
      `https://graph.facebook.com/v18.0/${PAGE_ID}?fields=id,name,access_token&access_token=${ACCESS_TOKEN}`
    );
    
    res.json({
      success: true,
      message: "Facebook connection successful",
      page: {
        id: response.data.id,
        name: response.data.name
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.response?.data?.error?.message || error.message,
      details: error.response?.data
    });
  }
});

// Helper endpoint to get Page Access Token from User Access Token
app.get("/api/facebook/get-page-token", async (req, res) => {
  const axios = require("axios");
  const USER_TOKEN = req.query.userToken || process.env.FACEBOOK_ACCESS_TOKEN;
  
  if (!USER_TOKEN) {
    return res.status(400).json({ 
      success: false,
      error: "Provide userToken as query parameter or set FACEBOOK_ACCESS_TOKEN in .env" 
    });
  }
  
  try {
    // Get all pages the user manages
    const response = await axios.get(
      `https://graph.facebook.com/v18.0/me/accounts?access_token=${USER_TOKEN}`
    );
    
    if (!response.data.data || response.data.data.length === 0) {
      return res.json({
        success: false,
        message: "No pages found. Make sure you have admin access to a Facebook Page."
      });
    }
    
    // Return all pages with their tokens
    const pages = response.data.data.map(page => ({
      id: page.id,
      name: page.name,
      access_token: page.access_token,
      category: page.category
    }));
    
    res.json({
      success: true,
      message: "Found pages! Copy the access_token for your page and update .env file",
      pages: pages,
      instructions: [
        "1. Find your page in the list above",
        "2. Copy the 'access_token' value",
        "3. Update your .env file:",
        "   FACEBOOK_PAGE_ID=<page_id>",
        "   FACEBOOK_ACCESS_TOKEN=<access_token>",
        "4. Restart your server"
      ]
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.response?.data?.error?.message || error.message,
      details: error.response?.data,
      hint: "If you get a token error, go to https://developers.facebook.com/tools/explorer/ and generate a new User Access Token with 'pages_show_list' permission"
    });
  }
});

// Sync Facebook enquiries to database
app.post("/api/facebook/sync", async (req, res) => {
  try {
    const result = await syncFacebookEnquiriesToDB(Lead);
    res.json(result);
  } catch (error) {
    console.error("Sync error:", error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Debug endpoint to check lead data
app.get("/api/leads/:leadId/debug", async (req, res) => {
  try {
    const lead = await Lead.findById(req.params.leadId);
    if (!lead) {
      return res.status(404).json({ error: "Lead not found" });
    }
    
    res.json({
      leadId: lead._id,
      name: lead.name,
      channel: lead.channel,
      facebookData: lead.facebookData,
      hasSenderId: !!lead.facebookData?.senderId,
      senderId: lead.facebookData?.senderId,
      allMessagesCount: lead.allMessages?.length || 0,
      firstMessage: lead.allMessages?.[0]
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all enquiries from database (formatted)
app.get("/api/facebook/enquiries", async (req, res) => {
  try {
    const enquiries = await Lead.find({ channel: "facebook" })
      .sort({ createdAt: -1 })
      .lean();
    
    // Format for frontend
    const formattedEnquiries = enquiries.map(lead => ({
      _id: lead._id,
      name: lead.name,
      email: lead.email,
      phone: lead.phone,
      message: lead.message, // Latest message
      status: lead.status,
      createdAt: lead.createdAt,
      channel: lead.channel,
      facebookData: {
        conversationId: lead.facebookData?.conversationId,
        senderId: lead.facebookData?.senderId, // Important for sending replies
        link: lead.facebookData?.link,
      },
      formData: {
        conversationId: lead.facebookData?.conversationId,
        senderId: lead.facebookData?.senderId, // Important for sending replies
        link: lead.facebookData?.link,
        channel: lead.channel,
        messageCount: lead.allMessages?.length || 0,
        allMessages: lead.allMessages || [] // All messages in conversation
      }
    }));
    
    res.json(formattedEnquiries);
  } catch (error) {
    console.error("Error fetching enquiries from DB:", error);
    res.status(500).json({ error: "Failed to fetch enquiries" });
  }
});

// Get enquiries directly from Facebook (old endpoint)
app.get("/api/facebook/enquiries/direct", async (req, res) => {
  const enquiries = await getFacebookEnquiries();
  if (!enquiries) {
    return res.status(500).json({ error: "Failed to fetch Facebook enquiries" });
  }

  try {
    // Transform Facebook data to match your format
    const formattedEnquiries = [];
    
    if (enquiries.data && Array.isArray(enquiries.data)) {
      for (const conversation of enquiries.data) {
        // Extract participant info and messages
        const messages = conversation.messages?.data || [];
        const participants = conversation.participants?.data || [];
        
        // Get the first message and participant
        const firstMessage = messages[0];
        const customer = participants.find(p => p.id !== process.env.FACEBOOK_PAGE_ID);
        
        if (firstMessage) {
          const enquiry = {
            _id: conversation.id,
            name: customer?.name || "Unknown",
            email: customer?.email || "",
            phone: customer?.phone || "",
            message: firstMessage.message || "",
            status: "new",
            createdAt: firstMessage.created_time || conversation.updated_time,
            formData: {
              conversationId: conversation.id,
              link: conversation.link,
              allMessages: messages.map(m => ({
                id: m.id,
                message: m.message,
                from: m.from?.id,
                created_time: m.created_time
              }))
            }
          };
          
          formattedEnquiries.push(enquiry);
        }
      }
    }
    
    res.json(formattedEnquiries);
  } catch (error) {
    console.error("Error formatting enquiries:", error);
    res.status(500).json({ error: "Failed to format enquiries data" });
  }
});

// Sync Instagram enquiries from Instagram API to database
app.post("/api/instagram/sync", async (req, res) => {
  try {
    const result = await syncInstagramEnquiriesToDB(Lead);
    res.json(result);
  } catch (error) {
    console.error("Instagram sync error:", error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Send reply to Facebook message
app.post("/api/facebook/send-message", async (req, res) => {
  try {
    const { recipientId, message, leadId } = req.body;
    const io = req.app.get('io');
    
    console.log("📤 Send message request:", { recipientId, message: message?.substring(0, 50), leadId });
    
    if (!recipientId || !message) {
      return res.status(400).json({ 
        success: false, 
        error: "recipientId and message are required" 
      });
    }
    
    // Validate recipientId format (should be a numeric string or PSID)
    if (!recipientId.toString().trim()) {
      return res.status(400).json({
        success: false,
        error: "Invalid recipientId format"
      });
    }
    
    // Send the message via Facebook API
    console.log("🔄 Calling sendFacebookMessage with recipientId:", recipientId);
    const result = await sendFacebookMessage(recipientId, message);
    
    console.log("📨 Send result:", result);
    
    if (result.success && leadId) {
      // Save the sent message to the database
      const lead = await Lead.findById(leadId);
      if (lead) {
        lead.allMessages.unshift({
          messageId: result.data.message_id,
          message: message,
          from: process.env.FACEBOOK_PAGE_ID,
          createdAt: new Date(),
          isFromPage: true
        });
        await lead.save();
        console.log("✅ Message saved to database");
        
        // Emit Socket.IO event for message sent
        io.emit('message:sent', {
          channel: 'facebook',
          leadId: lead._id,
          message: message,
          recipientId: recipientId,
          timestamp: new Date(),
          sentBy: 'page'
        });
        
        console.log("📡 Socket.IO event emitted: message:sent");
      }
    }
    
    res.json(result);
  } catch (error) {
    console.error("❌ Error sending Facebook message:", error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Send reply to Instagram message
app.post("/api/instagram/send-message", async (req, res) => {
  try {
    const { recipientId, message, leadId } = req.body;
    const io = req.app.get('io');
    
    if (!recipientId || !message) {
      return res.status(400).json({ 
        success: false, 
        error: "recipientId and message are required" 
      });
    }
    
    // Send the message via Instagram API
    const result = await sendInstagramMessage(recipientId, message);
    
    if (result.success && leadId) {
      // Save the sent message to the database
      const lead = await Lead.findById(leadId);
      if (lead) {
        lead.allMessages.unshift({
          messageId: result.data.message_id,
          message: message,
          from: process.env.INSTAGRAM_ACCOUNT_ID || process.env.FACEBOOK_PAGE_ID,
          createdAt: new Date(),
          isFromPage: true
        });
        await lead.save();
        
        // Emit Socket.IO event for message sent
        io.emit('message:sent', {
          channel: 'instagram',
          leadId: lead._id,
          message: message,
          recipientId: recipientId,
          timestamp: new Date(),
          sentBy: 'page'
        });
        
        console.log("📡 Socket.IO event emitted: message:sent (Instagram)");
      }
    }
    
    res.json(result);
  } catch (error) {
    console.error("Error sending Instagram message:", error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Get Instagram enquiries directly from Instagram API
app.get("/api/instagram/enquiries/direct", async (req, res) => {
  const enquiries = await getInstagramEnquiries();
  if (!enquiries) {
    return res.status(500).json({ error: "Failed to fetch Instagram enquiries" });
  }

  try {
    // Transform Instagram data to match format
    const formattedEnquiries = [];
    
    if (enquiries.data && Array.isArray(enquiries.data)) {
      for (const conversation of enquiries.data) {
        const messages = conversation.messages?.data || [];
        const participants = conversation.participants?.data || [];
        
        const firstMessage = messages[0];
        const customer = participants.find(p => p.id !== process.env.INSTAGRAM_ACCOUNT_ID);
        
        if (firstMessage) {
          const enquiry = {
            _id: conversation.id,
            name: customer?.username || "Instagram User",
            email: "",
            phone: "",
            message: firstMessage.message || "",
            status: "new",
            createdAt: firstMessage.created_time || conversation.updated_time,
            formData: {
              conversationId: conversation.id,
              allMessages: messages.map(m => ({
                id: m.id,
                message: m.message,
                from: m.from?.id,
                created_time: m.created_time
              }))
            }
          };
          
          formattedEnquiries.push(enquiry);
        }
      }
    }
    
    res.json(formattedEnquiries);
  } catch (error) {
    console.error("Error formatting Instagram enquiries:", error);
    res.status(500).json({ error: "Failed to format Instagram enquiries data" });
  }
});

// Get Instagram enquiries from database (filtered by channel)
app.get("/api/instagram/enquiries", async (req, res) => {
  try {
    // Get all Instagram-related leads (DMs, comments, mentions)
    const instagramLeads = await Lead.find({ 
      channel: { $regex: /^instagram/ } 
    })
      .sort({ receivedAt: -1 })
      .lean();
    
    const formattedEnquiries = instagramLeads.map(lead => ({
      id: lead._id,
      name: lead.name,
      email: lead.email,
      phone: lead.phone,
      message: lead.message,
      channel: lead.channel,
      sourceType: lead.sourceType,
      status: lead.status,
      receivedAt: lead.receivedAt,
      allMessages: lead.allMessages || [],
      conversationId: lead.facebookData?.conversationId,
      senderId: lead.facebookData?.senderId,
      link: lead.facebookData?.link,
      postId: lead.facebookData?.postId,
      commentId: lead.facebookData?.commentId,
      permalink: lead.facebookData?.permalink,
      messageCount: lead.allMessages?.length || 0,
      lastMessageTime: lead.allMessages?.[0]?.createdAt || lead.receivedAt
    }));
    
    res.json({
      success: true,
      count: formattedEnquiries.length,
      data: formattedEnquiries
    });
  } catch (error) {
    console.error("Error fetching Instagram enquiries:", error);
    res.status(500).json({ 
      success: false, 
      error: "Failed to fetch Instagram enquiries" 
    });
  }
});

// Get messages from a specific conversation
app.get("/api/facebook/conversation/:conversationId", async (req, res) => {
  const messages = await getConversationMessages(req.params.conversationId);
  if (messages) {
    res.json(messages);
  } else {
    res.status(500).json({ error: "Failed to fetch conversation messages" });
  }
});

// Get all Lead Ad forms
app.get("/api/facebook/lead-forms", async (req, res) => {
  const forms = await getFacebookLeadAds();
  if (forms) {
    res.json(forms);
  } else {
    res.status(500).json({ error: "Failed to fetch lead forms" });
  }
});

// Get leads from a specific form
app.get("/api/facebook/form/:formId/leads", async (req, res) => {
  const leads = await getFormLeads(req.params.formId);
  if (leads) {
    res.json(leads);
  } else {
    res.status(500).json({ error: "Failed to fetch form leads" });
  }
});

// ============ FACEBOOK WEBHOOK ============

// Webhook verification (for Facebook to verify your endpoint)
app.get("/webhook", (req, res) => {
  const VERIFY_TOKEN = process.env.FACEBOOK_VERIFY_TOKEN || "my_verify_token_123";
  
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  
  console.log("Webhook verification request received:", { mode, token });
  
  if (mode && token) {
    if (mode === "subscribe" && token === VERIFY_TOKEN) {
      console.log("✅ WEBHOOK_VERIFIED");
      res.status(200).send(challenge);
    } else {
      console.log("❌ Webhook verification failed - token mismatch");
      res.sendStatus(403);
    }
  } else {
    console.log("❌ Webhook verification failed - missing params");
    res.sendStatus(400);
  }
});

// Webhook to receive messages and auto-sync to database
app.post("/webhook", async (req, res) => {
  console.log("📨 Webhook POST received");
  console.log("Body:", JSON.stringify(req.body, null, 2));
  
  const body = req.body;
  const io = req.app.get('io');
  
  // Respond quickly to Facebook (required within 20 seconds)
  res.status(200).send("EVENT_RECEIVED");
  
  if (body.object === "page" || body.object === "instagram") {
    console.log(`✅ Valid ${body.object} event received`);
    
    // Process each entry asynchronously
    for (const entry of body.entry) {
      // Handle Instagram comments/mentions
      if (entry.changes) {
        console.log("📸 Instagram comment/mention event detected");
        
        for (const change of entry.changes) {
          if (change.field === "comments") {
            await handleInstagramComment(change.value, io);
          } else if (change.field === "mentions") {
            await handleInstagramMention(change.value, io);
          }
        }
        continue;
      }
      
      // Handle Messenger/Instagram DMs
      const webhookEvent = entry.messaging?.[0];
      
      if (!webhookEvent) {
        console.log("⚠️ No messaging event found");
        continue;
      }
      
      // Detect if this is Instagram or Facebook Messenger
      const isInstagram = entry.id !== process.env.FACEBOOK_PAGE_ID;
      const platform = isInstagram ? "Instagram" : "Facebook Messenger";
      
      console.log(`📩 ${platform} event details:`, {
        sender: webhookEvent.sender?.id,
        recipient: webhookEvent.recipient?.id,
        timestamp: webhookEvent.timestamp,
        message: webhookEvent.message?.text,
        hasMessage: !!webhookEvent.message,
        platform: platform
      });
      
      // Save Instagram/Facebook DM directly from webhook
      if (webhookEvent.message) {
        try {
          console.log("💾 Saving message to database...");
          const channel = isInstagram ? "instagram" : "facebook";
          await handleDirectMessage(webhookEvent, channel, entry.id, io);
        } catch (error) {
          console.error("❌ Error saving message:", error);
        }
      }
    }
  } else {
    console.log("⚠️ Not a page/instagram event, ignoring");
  }
});

// Helper function to handle direct messages from webhook
async function handleDirectMessage(webhookEvent, channel, pageOrIgId, io) {
  try {
    const senderId = webhookEvent.sender?.id;
    const messageText = webhookEvent.message?.text || webhookEvent.message?.attachments?.[0]?.type || "";
    const messageId = webhookEvent.message?.mid;
    const timestamp = webhookEvent.timestamp;
    
    if (!senderId || !messageId) {
      console.log("⚠️ Missing sender or message ID");
      return;
    }
    
    // Check if lead exists for this sender
    let lead = await Lead.findOne({ 
      'facebookData.senderId': senderId,
      channel: channel 
    });
    
    let isNewLead = false;
    
    if (lead) {
      // Check if this message already exists
      const messageExists = lead.allMessages.some(msg => msg.messageId === messageId);
      
      if (!messageExists) {
        console.log("📝 Appending new message to existing conversation");
        lead.allMessages.unshift({
          messageId: messageId,
          message: messageText,
          from: senderId,
          createdAt: new Date(timestamp),
          isFromPage: false
        });
        lead.message = messageText; // Update latest message
        lead.receivedAt = new Date(timestamp);
        await lead.save();
        console.log("✅ Message appended to existing lead");
      } else {
        console.log("ℹ️ Message already exists, skipping");
        return; // Don't emit event for duplicate messages
      }
    } else {
      // Create new lead
      console.log(`🆕 Creating new lead from ${channel} DM`);
      isNewLead = true;
      const newLead = new Lead({
        name: `${channel === "instagram" ? "Instagram" : "Facebook"} User ${senderId.slice(-4)}`,
        email: "",
        phone: "",
        message: messageText,
        channel: channel,
        sourceType: "dm",
        status: "new",
        allMessages: [{
          messageId: messageId,
          message: messageText,
          from: senderId,
          createdAt: new Date(timestamp),
          isFromPage: false
        }],
        facebookData: {
          senderId: senderId,
          messageId: messageId,
          conversationId: pageOrIgId + "_" + senderId
        },
        receivedAt: new Date(timestamp)
      });
      
      lead = await newLead.save();
      console.log(`✅ New ${channel} DM saved to database`);
    }
    
    // Emit Socket.IO event for new message
    if (io) {
      const eventName = channel === 'facebook' ? 'facebook:new_message' : 'instagram:new_message';
      io.emit(eventName, {
        leadId: lead._id,
        senderId: senderId,
        message: messageText,
        timestamp: new Date(timestamp),
        channel: channel,
        isNewLead: isNewLead,
        lead: {
          _id: lead._id,
          name: lead.name,
          message: messageText,
          status: lead.status,
          channel: lead.channel
        }
      });
      
      console.log(`📡 Socket.IO event emitted: ${eventName}`);
    }
  } catch (error) {
    console.error("❌ Error in handleDirectMessage:", error);
  }
}

// Helper function to handle Instagram comments
async function handleInstagramComment(commentData, io) {
  try {
    console.log("💬 Instagram comment received:", commentData);
    
    const { id, from, text, media } = commentData;
    
    // Check if comment already exists
    const existing = await Lead.findOne({ 
      'facebookData.commentId': id 
    });
    
    if (existing) {
      console.log("Comment already exists, skipping");
      return;
    }
    
    // Create new lead from Instagram comment
    const newLead = new Lead({
      name: from?.username || "Instagram User",
      email: "",
      phone: "",
      message: text || "",
      channel: "instagram_comment",
      sourceType: "comment",
      status: "new",
      allMessages: [{
        messageId: id,
        message: text || "",
        from: from?.id || "",
        createdAt: new Date(),
        isFromPage: false
      }],
      facebookData: {
        commentId: id,
        senderId: from?.id,
        postId: media?.id,
        mediaType: media?.media_product_type,
        permalink: media?.permalink
      },
      receivedAt: new Date()
    });
    
    await newLead.save();
    console.log("✅ Instagram comment saved to database");
    
    // Emit Socket.IO event
    if (io) {
      io.emit('instagram:new_message', {
        leadId: newLead._id,
        senderId: from?.id,
        message: text || "",
        timestamp: new Date(),
        channel: 'instagram_comment',
        isNewLead: true,
        sourceType: 'comment',
        lead: {
          _id: newLead._id,
          name: newLead.name,
          message: text || "",
          status: newLead.status,
          channel: newLead.channel
        }
      });
      
      console.log("📡 Socket.IO event emitted: instagram:new_message (comment)");
    }
  } catch (error) {
    console.error("❌ Error saving Instagram comment:", error);
  }
}

// Helper function to handle Instagram mentions
async function handleInstagramMention(mentionData, io) {
  try {
    console.log("📣 Instagram mention received:", mentionData);
    
    const { id, from, text, media } = mentionData;
    
    // Check if mention already exists
    const existing = await Lead.findOne({ 
      'facebookData.commentId': id 
    });
    
    if (existing) {
      console.log("Mention already exists, skipping");
      return;
    }
    
    // Create new lead from Instagram mention
    const newLead = new Lead({
      name: from?.username || "Instagram User",
      email: "",
      phone: "",
      message: text || `Mentioned in ${media?.media_product_type || 'post'}`,
      channel: "instagram",
      sourceType: "post_mention",
      status: "new",
      allMessages: [{
        messageId: id,
        message: text || "",
        from: from?.id || "",
        createdAt: new Date(),
        isFromPage: false
      }],
      facebookData: {
        commentId: id,
        senderId: from?.id,
        postId: media?.id,
        mediaType: media?.media_product_type,
        permalink: media?.permalink
      },
      receivedAt: new Date()
    });
    
    await newLead.save();
    console.log("✅ Instagram mention saved to database");
    
    // Emit Socket.IO event
    if (io) {
      io.emit('instagram:new_message', {
        leadId: newLead._id,
        senderId: from?.id,
        message: text || "",
        timestamp: new Date(),
        channel: 'instagram',
        isNewLead: true,
        sourceType: 'post_mention',
        lead: {
          _id: newLead._id,
          name: newLead.name,
          message: newLead.message,
          status: newLead.status,
          channel: newLead.channel
        }
      });
      
      console.log("📡 Socket.IO event emitted: instagram:new_message (mention)");
    }
  } catch (error) {
    console.error("❌ Error saving Instagram mention:", error);
  }
}

// ============ AUTHENTICATION ROUTES ============

// Login Route
app.post("/api/login", async (req, res) => {
  try {
    console.log("Login request received");
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ 
        success: false, 
        message: "Email and password are required" 
      });
    }

    const user = await Staff.findOne({ email });
    if (!user) {
      return res.status(401).json({ 
        success: false, 
        message: "Invalid credentials" 
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ 
        success: false, 
        message: "Invalid credentials" 
      });
    }

    const token = jwt.sign(
      { id: user._id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "24h" }
    );

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ 
      success: false, 
      message: "An error occurred during login" 
    });
  }
});

// Register Route
app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    const existingUser = await Staff.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ 
        success: false, 
        message: "User already exists" 
      });
    }

    const user = new Staff({
      name,
      email,
      password,
      role: role || "staff",
    });

    await user.save();

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Registration error:", err);
    res.status(500).json({ 
      success: false, 
      message: "An error occurred during registration" 
    });
  }
});

// Stats endpoint
app.get("/api/stats", authenticateToken, async (req, res) => {
  try {
    const totalLeads = await Lead.countDocuments();
    const activeLeads = await Lead.countDocuments({ status: "active" });
    const respondedLeads = await Lead.countDocuments({ status: "responded" });
    const pendingLeads = await Lead.countDocuments({ status: "pending" });

    res.json({
      totalLeads,
      activeLeads,
      respondedLeads,
      pendingLeads,
    });
  } catch (err) {
    console.error("Stats error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ============ PROTECTED ROUTES ============

app.get("/leads", authenticateToken, async (req, res) => {
  try {
    const leads = await Lead.find().populate("staff response score");
    res.json(leads);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/leads", async (req, res) => {
  try {
    const lead = new Lead(req.body);
    await lead.save();
    res.status(201).json(lead);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/staff", async (req, res) => {
  try {
    const staff = new Staff(req.body);
    await staff.save();
    res.status(201).json(staff);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get("/staff", async (req, res) => {
  try {
    const staff = await Staff.find();
    res.json(staff);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/responses", async (req, res) => {
  try {
    const response = new Response(req.body);
    await response.save();
    res.status(201).json(response);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get("/responses", async (req, res) => {
  try {
    const responses = await Response.find().populate("lead staff");
    res.json(responses);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/scores", async (req, res) => {
  try {
    const score = new Score(req.body);
    await score.save();
    res.status(201).json(score);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get("/scores", async (req, res) => {
  try {
    const scores = await Score.find().populate("lead");
    res.json(scores);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 Socket.IO ready for real-time updates`);
});
