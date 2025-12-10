require("dotenv").config();
const express = require("express");
const connectDB = require("./db/connect");
const Lead = require("./models/Lead");
const Staff = require("./models/Staff");
const Response = require("./models/Response");
const Score = require("./models/Score");

const app = express();
app.use(express.json());

// Connect to MongoDB
connectDB();

// API Endpoints
app.post("/leads", async (req, res) => {
  try {
    const lead = new Lead(req.body);
    await lead.save();
    res.status(201).json(lead);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get("/leads", async (req, res) => {
  try {
    const leads = await Lead.find().populate("staff response score");
    res.json(leads);
  } catch (err) {
    res.status(500).json({ error: err.message });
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
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
