const axios = require("axios");
require("dotenv").config();

const PAGE_ID = process.env.FACEBOOK_PAGE_ID;
const ACCESS_TOKEN = process.env.FACEBOOK_ACCESS_TOKEN;
const INSTAGRAM_ACCOUNT_ID = process.env.INSTAGRAM_ACCOUNT_ID;
const INSTAGRAM_ACCESS_TOKEN = process.env.INSTAGRAM_ACCESS_TOKEN;

// Validate Facebook configuration
function validateConfig() {
  if (!PAGE_ID || !ACCESS_TOKEN) {
    throw new Error("Facebook PAGE_ID and ACCESS_TOKEN must be set in .env file");
  }
  return true;
}

// Validate Instagram configuration
function validateInstagramConfig() {
  if (!INSTAGRAM_ACCOUNT_ID || !INSTAGRAM_ACCESS_TOKEN) {
    throw new Error("INSTAGRAM_ACCOUNT_ID and INSTAGRAM_ACCESS_TOKEN must be set in .env file");
  }
  return true;
}

// Get all conversations with messages
async function getFacebookEnquiries() {
  validateConfig();
  
  const url = `https://graph.facebook.com/v18.0/${PAGE_ID}/conversations?fields=id,link,updated_time,participants,messages{id,created_time,from,to,message}&access_token=${ACCESS_TOKEN}`;
  try {
    const response = await axios.get(url);
    
    // Validate response data
    if (!response.data || !response.data.data) {
      console.warn("No conversations found or invalid response format");
      return { data: [], message: "No conversations found" };
    }
    
    return response.data;
  } catch (error) {
    console.error(
      "Error fetching Facebook enquiries:",
      error.response?.data || error.message
    );
    return null;
  }
}

// Save Facebook enquiries to database
async function syncFacebookEnquiriesToDB(Lead, channel = "facebook") {
  const enquiries = await getFacebookEnquiries();
  if (!enquiries || !enquiries.data) {
    return { success: false, message: "Failed to fetch Facebook enquiries" };
  }

  const savedEnquiries = [];
  const errors = [];

  for (const conversation of enquiries.data) {
    try {
      const messages = conversation.messages?.data || [];
      const participants = conversation.participants?.data || [];
      
      // Get the first (latest) message and customer
      const firstMessage = messages[0];
      const customer = participants.find(p => p.id !== PAGE_ID);
      
      if (!firstMessage) continue;

      // Check if conversation already exists
      const existing = await Lead.findOne({ 
        'facebookData.conversationId': conversation.id 
      });

      if (existing) {
        // Append new messages only (check by messageId to avoid duplicates)
        const existingMessageIds = existing.allMessages.map(m => m.messageId);
        const newMessages = messages
          .filter(msg => !existingMessageIds.includes(msg.id))
          .map(msg => ({
            messageId: msg.id,
            message: msg.message || "",
            from: msg.from?.id || "",
            createdAt: new Date(msg.created_time),
            isFromPage: msg.from?.id === PAGE_ID
          }));

        if (newMessages.length > 0) {
          // Add new messages to the beginning (latest first)
          existing.allMessages.unshift(...newMessages);
          
          // Update the main message field with the latest message
          existing.message = firstMessage.message || existing.message;
          existing.facebookData.link = conversation.link;
          
          // Ensure senderId is set (important for replies)
          if (!existing.facebookData.senderId && firstMessage.from?.id !== PAGE_ID) {
            existing.facebookData.senderId = firstMessage.from?.id;
          }
          
          await existing.save();
          savedEnquiries.push({ ...existing.toObject(), newMessagesCount: newMessages.length });
        } else {
          savedEnquiries.push({ ...existing.toObject(), newMessagesCount: 0 });
        }
      } else {
        // Create new lead with all messages
        const allMessages = messages.map(msg => ({
          messageId: msg.id,
          message: msg.message || "",
          from: msg.from?.id || "",
          createdAt: new Date(msg.created_time),
          isFromPage: msg.from?.id === PAGE_ID
        }));

        // Get the customer's sender ID (not the page)
        const customerSenderId = customer?.id || messages.find(msg => msg.from?.id !== PAGE_ID)?.from?.id;

        const newLead = new Lead({
          name: customer?.name || `${channel === "instagram" ? "Instagram" : "Facebook"} User`,
          email: customer?.email || "",
          phone: customer?.phone || "",
          message: firstMessage.message || "",
          allMessages: allMessages,
          channel: channel, // Use the channel parameter (facebook or instagram)
          status: "new",
          facebookData: {
            conversationId: conversation.id,
            messageId: firstMessage.id,
            senderId: customerSenderId, // Use customer ID, not message sender
            link: conversation.link,
          },
          enquiry: firstMessage.message,
          receivedAt: new Date(firstMessage.created_time || conversation.updated_time),
        });

        await newLead.save();
        savedEnquiries.push({ ...newLead.toObject(), newMessagesCount: allMessages.length });
      }
    } catch (error) {
      console.error("Error saving enquiry:", error);
      errors.push({ conversationId: conversation.id, error: error.message });
    }
  }

  return {
    success: true,
    saved: savedEnquiries.length,
    errors: errors.length,
    totalNewMessages: savedEnquiries.reduce((sum, e) => sum + (e.newMessagesCount || 0), 0),
    data: savedEnquiries
  };
}

// Get messages from a specific conversation
async function getConversationMessages(conversationId) {
  const url = `https://graph.facebook.com/v18.0/${conversationId}/messages?fields=id,created_time,from,to,message&access_token=${ACCESS_TOKEN}`;
  try {
    const response = await axios.get(url);
    return response.data;
  } catch (error) {
    console.error(
      "Error fetching conversation messages:",
      error.response?.data || error.message
    );
    return null;
  }
}

// Send a reply to a Facebook conversation
async function sendFacebookMessage(recipientId, messageText) {
  validateConfig();
  
  const url = `https://graph.facebook.com/v18.0/${PAGE_ID}/messages?access_token=${ACCESS_TOKEN}`;
  
  const payload = {
    recipient: { id: recipientId },
    message: { text: messageText }
  };
  
  try {
    const response = await axios.post(url, payload);
    console.log("Message sent successfully:", response.data);
    return { success: true, data: response.data };
  } catch (error) {
    console.error(
      "Error sending Facebook message:",
      error.response?.data || error.message
    );
    return { 
      success: false, 
      error: error.response?.data || error.message 
    };
  }
}

// Send a reply to an Instagram conversation
async function sendInstagramMessage(recipientId, messageText) {
  validateInstagramConfig();
  
  const url = `https://graph.facebook.com/v18.0/${PAGE_ID}/messages?access_token=${ACCESS_TOKEN}`;
  
  const payload = {
    recipient: { id: recipientId },
    message: { text: messageText }
  };
  
  try {
    const response = await axios.post(url, payload);
    console.log("Instagram message sent successfully:", response.data);
    return { success: true, data: response.data };
  } catch (error) {
    console.error(
      "Error sending Instagram message:",
      error.response?.data || error.message
    );
    return { 
      success: false, 
      error: error.response?.data || error.message 
    };
  }
}

// Get leads from Facebook Lead Ads (if using Lead Ads)
async function getFacebookLeadAds() {
  const url = `https://graph.facebook.com/v18.0/${PAGE_ID}/leadgen_forms?access_token=${ACCESS_TOKEN}`;
  try {
    const response = await axios.get(url);
    return response.data;
  } catch (error) {
    console.error(
      "Error fetching lead ads:",
      error.response?.data || error.message
    );
    return null;
  }
}

// Get leads submitted through a specific form
async function getFormLeads(formId) {
  const url = `https://graph.facebook.com/v18.0/${formId}/leads?access_token=${ACCESS_TOKEN}`;
  try {
    const response = await axios.get(url);
    return response.data;
  } catch (error) {
    console.error(
      "Error fetching form leads:",
      error.response?.data || error.message
    );
    return null;
  }
}

// Get Instagram conversations with messages
async function getInstagramEnquiries() {
  validateInstagramConfig();
  
  // Instagram Business Account API endpoint for media and mentions
  // Note: Instagram doesn't provide a direct conversations API like Facebook
  // We need to use the media endpoint with comments or check for direct messages through Facebook Graph API
  const url = `https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,timestamp,comments{id,text,username,timestamp}&access_token=${INSTAGRAM_ACCESS_TOKEN}`;
  
  try {
    const response = await axios.get(url);
    
    // Validate response data
    if (!response.data || !response.data.data) {
      console.warn("No Instagram media found or invalid response format");
      return { data: [], message: "No Instagram media found" };
    }
    
    return response.data;
  } catch (error) {
    console.error(
      "Error fetching Instagram enquiries:",
      error.response?.data || error.message
    );
    return null;
  }
}

// Get Instagram DMs using Instagram Messaging API (requires Facebook Graph API)
async function getInstagramMessages() {
  validateInstagramConfig();
  
  // Instagram messages are accessed through Facebook Graph API even with Instagram token
  const url = `https://graph.facebook.com/v18.0/${INSTAGRAM_ACCOUNT_ID}?fields=business_discovery.username(mpm.infinite){followers_count,media_count}&access_token=${INSTAGRAM_ACCESS_TOKEN}`;
  
  try {
    const response = await axios.get(url);
    return response.data;
  } catch (error) {
    console.error(
      "Error fetching Instagram messages:",
      error.response?.data || error.message
    );
    
    // Try alternate endpoint for conversations
    try {
      const conversationsUrl = `https://graph.facebook.com/v18.0/${INSTAGRAM_ACCOUNT_ID}/conversations?platform=instagram&access_token=${INSTAGRAM_ACCESS_TOKEN}`;
      const convResponse = await axios.get(conversationsUrl);
      return convResponse.data;
    } catch (convError) {
      console.error(
        "Error fetching conversations:",
        convError.response?.data || convError.message
      );
      return null;
    }
  }
}

// Save Instagram enquiries to database
async function syncInstagramEnquiriesToDB(Lead) {
  // Instagram DMs connected through Facebook Page are accessed via Facebook Graph API
  // Using the Page ID to get Instagram conversations
  const url = `https://graph.facebook.com/v18.0/${PAGE_ID}/conversations?platform=instagram&access_token=${ACCESS_TOKEN}`;
  
  let enquiries;
  try {
    const response = await axios.get(url);
    enquiries = response.data;
  } catch (error) {
    console.error("Error fetching Instagram conversations:", error.response?.data || error.message);
    return { success: false, message: "Failed to fetch Instagram conversations" };
  }

  if (!enquiries || !enquiries.data) {
    return { success: false, message: "No Instagram conversations found" };
  }

  const savedEnquiries = [];
  const errors = [];

  for (const conversation of enquiries.data) {
    try {
      // Get detailed messages for this conversation
      const messagesUrl = `https://graph.facebook.com/v18.0/${conversation.id}?fields=messages{id,created_time,from,message},participants&access_token=${ACCESS_TOKEN}`;
      const convDetails = await axios.get(messagesUrl);
      
      const messages = convDetails.data.messages?.data || [];
      const participants = convDetails.data.participants?.data || [];
      
      // Get the first (latest) message and customer
      const firstMessage = messages[0];
      const customer = participants.find(p => p.id !== INSTAGRAM_ACCOUNT_ID && p.id !== PAGE_ID);
      
      if (!firstMessage) continue;

      // Check if conversation already exists
      const existing = await Lead.findOne({ 
        'facebookData.conversationId': conversation.id 
      });

      if (existing) {
        // Append new messages only
        const existingMessageIds = existing.allMessages.map(m => m.messageId);
        const newMessages = messages
          .filter(msg => !existingMessageIds.includes(msg.id))
          .map(msg => ({
            messageId: msg.id,
            message: msg.message || "",
            from: msg.from?.id || "",
            createdAt: new Date(msg.created_time),
            isFromPage: msg.from?.id === INSTAGRAM_ACCOUNT_ID || msg.from?.id === PAGE_ID
          }));

        if (newMessages.length > 0) {
          existing.allMessages.unshift(...newMessages);
          existing.message = firstMessage.message || existing.message;
          
          // Ensure senderId is set for Instagram
          if (!existing.facebookData.senderId && customer?.id) {
            existing.facebookData.senderId = customer.id;
          }
          
          await existing.save();
          savedEnquiries.push({ ...existing.toObject(), newMessagesCount: newMessages.length });
        } else {
          savedEnquiries.push({ ...existing.toObject(), newMessagesCount: 0 });
        }
      } else {
        // Create new lead
        const allMessages = messages.map(msg => ({
          messageId: msg.id,
          message: msg.message || "",
          from: msg.from?.id || "",
          createdAt: new Date(msg.created_time),
          isFromPage: msg.from?.id === INSTAGRAM_ACCOUNT_ID || msg.from?.id === PAGE_ID
        }));

        const newLead = new Lead({
          name: customer?.username || customer?.name || "Instagram User",
          email: "",
          phone: "",
          message: firstMessage.message || "",
          allMessages: allMessages,
          channel: "instagram",
          sourceType: "dm",
          status: "new",
          facebookData: {
            conversationId: conversation.id,
            messageId: firstMessage.id,
            senderId: customer?.id,
          },
          enquiry: firstMessage.message,
          receivedAt: new Date(firstMessage.created_time),
        });

        await newLead.save();
        savedEnquiries.push({ ...newLead.toObject(), newMessagesCount: allMessages.length });
      }
    } catch (error) {
      console.error("Error saving Instagram enquiry:", error);
      errors.push({ conversationId: conversation.id, error: error.message });
    }
  }

  return {
    success: true,
    saved: savedEnquiries.length,
    errors: errors.length,
    totalNewMessages: savedEnquiries.reduce((sum, e) => sum + (e.newMessagesCount || 0), 0),
    data: savedEnquiries
  };
}

module.exports = { 
  getFacebookEnquiries, 
  getInstagramEnquiries,
  getInstagramMessages,
  getConversationMessages,
  getFacebookLeadAds,
  getFormLeads,
  syncFacebookEnquiriesToDB,
  syncInstagramEnquiriesToDB,
  sendFacebookMessage,
  sendInstagramMessage
};
