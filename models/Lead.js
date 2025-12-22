const mongoose = require("mongoose");

const LeadSchema = new mongoose.Schema({
  // Basic Info
  name: { type: String, required: true },
  email: { type: String, default: "" },
  phone: { type: String, default: "" },
  message: { type: String, required: true }, // Latest/first message
  
  // All messages from this conversation
  allMessages: [{
    messageId: String,
    message: String,
    from: String,
    createdAt: Date,
    isFromPage: Boolean
  }],
  
  // Source Info
  channel: { 
    type: String, 
    enum: ["facebook", "whatsapp", "instagram", "instagram_comment", "instagram_story", "website", "other"],
    default: "facebook"
  },
  
  // Source type for better filtering
  sourceType: {
    type: String,
    enum: ["dm", "comment", "story_reply", "post_mention", "other"],
    default: "dm"
  },
  
  // Facebook/Instagram specific data
  facebookData: {
    conversationId: String,
    messageId: String,
    senderId: String,
    link: String,
    // For Instagram comments
    postId: String,
    commentId: String,
    mediaType: String, // 'IMAGE', 'VIDEO', 'CAROUSEL_ALBUM'
    permalink: String,
  },
  
  // Status tracking
  status: {
    type: String,
    enum: ["new", "contacted", "responded", "missed", "delayed", "closed"],
    default: "new",
  },
  
  // Old fields for backward compatibility
  enquiry: String,
  receivedAt: Date,
  staff: { type: mongoose.Schema.Types.ObjectId, ref: "Staff" },
  response: { type: mongoose.Schema.Types.ObjectId, ref: "Response" },
  score: { type: mongoose.Schema.Types.ObjectId, ref: "Score" },
}, {
  timestamps: true
});

// Index for faster queries
LeadSchema.index({ 'facebookData.conversationId': 1 });
LeadSchema.index({ status: 1 });
LeadSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Lead", LeadSchema);
