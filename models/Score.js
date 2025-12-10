const mongoose = require("mongoose");

const ScoreSchema = new mongoose.Schema({
  lead: { type: mongoose.Schema.Types.ObjectId, ref: "Lead" },
  value: { type: String, enum: ["hot", "warm", "cold"], default: "cold" },
  updatedAt: Date,
});

module.exports = mongoose.model("Score", ScoreSchema);
