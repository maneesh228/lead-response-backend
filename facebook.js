const axios = require("axios");
require("dotenv").config();

const PAGE_ID = process.env.FACEBOOK_PAGE_ID;
const ACCESS_TOKEN = process.env.FACEBOOK_ACCESS_TOKEN;

async function getFacebookEnquiries() {
  const url = `https://graph.facebook.com/v18.0/${PAGE_ID}/conversations?access_token=${ACCESS_TOKEN}`;
  try {
    const response = await axios.get(url);
    return response.data;
  } catch (error) {
    console.error(
      "Error fetching Facebook enquiries:",
      error.response?.data || error.message
    );
    return null;
  }
}

module.exports = { getFacebookEnquiries };
