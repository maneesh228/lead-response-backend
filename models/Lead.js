const mongoose = require("mongoose");

const LeadSchema = new mongoose.Schema({
  channel: String, // WhatsApp, Instagram, etc.
  enquiry: String,
  receivedAt: Date,
  staff: { type: mongoose.Schema.Types.ObjectId, ref: "Staff" },
  response: { type: mongoose.Schema.Types.ObjectId, ref: "Response" },
  score: { type: mongoose.Schema.Types.ObjectId, ref: "Score" },
  status: {
    type: String,
    enum: ["missed", "delayed", "responded"],
    default: "missed",
  },
});

module.exports = mongoose.model("Lead", LeadSchema);
