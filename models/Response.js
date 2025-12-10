const mongoose = require("mongoose");

const ResponseSchema = new mongoose.Schema({
  lead: { type: mongoose.Schema.Types.ObjectId, ref: "Lead" },
  staff: { type: mongoose.Schema.Types.ObjectId, ref: "Staff" },
  reply: String,
  repliedAt: Date,
  aiAnalysis: {
    tone: String,
    accuracy: String,
    professionalism: String,
    score: Number,
  },
});

module.exports = mongoose.model("Response", ResponseSchema);
