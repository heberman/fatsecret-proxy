require("dotenv").config();
const express = require("express");
const cors = require("cors");
const fetch = require("node-fetch");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

// Helper to get OAuth token
async function getAccessToken() {
  const clientId = process.env.FATSECRET_CLIENT_ID;
  const clientSecret = process.env.FATSECRET_CLIENT_SECRET;

  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString(
    "base64",
  );

  const tokenResponse = await fetch(
    "https://oauth.fatsecret.com/connect/token",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${credentials}`,
      },
      body: "grant_type=client_credentials&scope=basic",
    },
  );

  const { access_token } = await tokenResponse.json();
  return access_token;
}

// Search for foods
app.post("/api/foods/search", async (req, res) => {
  try {
    const { searchTerm } = req.body;

    if (!searchTerm) {
      return res.status(400).json({ error: "searchTerm is required" });
    }

    const accessToken = await getAccessToken();

    const searchResponse = await fetch(
      `https://platform.fatsecret.com/rest/server.api?method=foods.search&search_expression=${encodeURIComponent(searchTerm)}&format=json`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    const data = await searchResponse.json();
    res.json(data);
  } catch (error) {
    console.error("Search error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get food details by ID
app.get("/api/foods/:foodId", async (req, res) => {
  try {
    const { foodId } = req.params;

    const accessToken = await getAccessToken();

    const foodResponse = await fetch(
      `https://platform.fatsecret.com/rest/server.api?method=food.get.v2&food_id=${foodId}&format=json`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    const data = await foodResponse.json();
    res.json(data);
  } catch (error) {
    console.error("Get food error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get food by barcode
app.post("/api/foods/barcode", async (req, res) => {
  try {
    const { barcode } = req.body;

    if (!barcode) {
      return res.status(400).json({ error: "barcode is required" });
    }

    const accessToken = await getAccessToken();

    // First, find the food ID for the barcode
    const barcodeResponse = await fetch(
      `https://platform.fatsecret.com/rest/server.api?method=food.find_id_for_barcode&barcode=${barcode}&format=json`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    const barcodeData = await barcodeResponse.json();

    if (!barcodeData.food_id) {
      return res.status(404).json({ error: "Food not found for this barcode" });
    }

    // Then get the full food details
    const foodResponse = await fetch(
      `https://platform.fatsecret.com/rest/server.api?method=food.get.v2&food_id=${barcodeData.food_id.value}&format=json`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    const data = await foodResponse.json();
    res.json(data);
  } catch (error) {
    console.error("Barcode lookup error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.listen(PORT, () => {
  console.log(`FatSecret proxy running on port ${PORT}`);
});
