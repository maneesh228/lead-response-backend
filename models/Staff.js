const mongoose = require("mongoose");

const StaffSchema = new mongoose.Schema({
  name: String,
  email: String,
  role: { type: String, enum: ["owner", "staff"], default: "staff" },
});

module.exports = mongoose.model("Staff", StaffSchema);
