const express = require("express");
const app = express();
const port = 3001;
const { getFacebookEnquiries } = require("./facebook");

app.use(express.json());

app.get("/", (req, res) => {
  res.send("Lead Response Monitoring Backend Running");
});

app.get("/api/facebook/enquiries", async (req, res) => {
  const enquiries = await getFacebookEnquiries();
  if (enquiries) {
    res.json(enquiries);
  } else {
    res.status(500).json({ error: "Failed to fetch Facebook enquiries" });
  }
});

app.listen(port, () => {
  console.log(`Backend listening at http://localhost:${port}`);
});
