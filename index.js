const functions = require("firebase-functions");
const admin = require("firebase-admin");
const { SmartAPI } = require("smartapi-javascript");
const totp = require("totp-generator");

admin.initializeApp();
const db = admin.firestore();

// === ANGEL ONE CREDENTIALS (REPLACE WITH YOUR REAL VALUES) ===
const API_KEY = "DXoh7719";
const CLIENT_CODE = "AHEH1718";
const PASSWORD = "2580";
const TOTP_SECRET = "Y6WE4H7SQYUCQ2ZTCJ5QWZXDCQ";

// ====== Angel One Login Function ======
async function angelLogin() {
  try {
    const smartApi = new SmartAPI({
      api_key: API_KEY,
    });

    // Generate TOTP
    const otp = totp(TOTP_SECRET);

    console.log("📟 Generated TOTP:", otp);

    // Login
    const session = await smartApi.generateSession(CLIENT_CODE, PASSWORD, otp);

    console.log("✅ Angel Login Success!");
    return smartApi;
  } catch (err) {
    console.error("❌ Angel Login Error:", err);
    throw err;
  }
}

// ====== Angel Order Function ======
async function placeAngelOrder(signal) {
  try {
    const smartApi = await angelLogin();

    const orderParams = {
      variety: "NORMAL",
      tradingsymbol: signal.symbol,
      symboltoken: signal.token,
      transactiontype: signal.side, // BUY or SELL
      exchange: "NSE",
      ordertype: "MARKET",
      producttype: "INTRADAY",
      duration: "DAY",
      quantity: signal.qty,
    };

    console.log("📦 Order Params:", orderParams);

    const order = await smartApi.placeOrder(orderParams);

    console.log("🚀 Angel Order Executed:", order);

    return order;
  } catch (error) {
    console.error("❌ Angel Order Error:", error);
    throw error;
  }
}

// ====== MAIN WEBHOOK FUNCTION (TradingView -> Firebase -> AngelOne) ======
exports.tradingviewWebhook = functions.https.onRequest(async (req, res) => {
  try {
    const data = req.body;

    if (!data) {
      return res.status(400).send("❌ No Data Received");
    }

    console.log("🔥 TradingView Webhook Data:", data);

    // ===== Save signal to Firebase =====
    await db.collection("signals").add({
      ...data,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    console.log("📁 Saved to Firestore");

    // ===== Auto Order Execution =====
    if (data.autoOrder === true) {
      console.log("⚡ Auto Order Triggered...");

      await placeAngelOrder({
        symbol: data.symbol,
        token: data.token,
        side: data.side, // BUY or SELL
        qty: data.qty,
      });
    }

    return res.send("✔ Webhook OK");
  } catch (error) {
    console.error("❌ FINAL ERROR:", error);
    return res.status(500).send("Server Error");
  }
});
