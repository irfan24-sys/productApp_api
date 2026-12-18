
import express from "express";
import dotenv from "dotenv";
import connectDB from "./config/connectDB.js";

import authRoutes from "./routes/authRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import addressRoutes from "./routes/addressRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";

import cors from "cors";
import path from "path";

// Load environment variables
dotenv.config();

// Initialize Express
const app = express();

// CORS CONFIGURATION
const allowedOrigins = [
  "http://localhost:3000",
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without an Origin header
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

// Parse JSON data
app.use(express.json());

// Parse URL-encoded data
app.use(express.urlencoded({ extended: true }));

// Serve old local uploaded images (if needed)
app.use(
  "/uploads",
  express.static(path.resolve("uploads"))
);

// ROUTES
app.use("/api/auth", authRoutes);
app.use("/api/product", productRoutes);
app.use("/api/address", addressRoutes);
app.use("/api/order", orderRoutes);

// AI CHAT ROUTE
app.post("/api/ai/chat", async (req, res) => {
  try {
    const { message, sessionId } = req.body;

    if (!message) {
      return res.status(400).json({
        success: false,
        message: "Message is required",
      });
    }

    if (!process.env.N8N_WEBHOOK_URL) {
      return res.status(500).json({
        success: false,
        message: "n8n webhook URL is not configured",
      });
    }

    const response = await fetch(
      process.env.N8N_WEBHOOK_URL,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message,
          sessionId,
        }),
      }
    );

    const responseText = await response.text();

    if (!response.ok) {
      console.error("n8n error:", responseText);

      return res.status(response.status).json({
        success: false,
        message: "n8n webhook request failed",
        details: responseText,
      });
    }

    let data;

    try {
      data = JSON.parse(responseText);
    } catch {
      return res.status(502).json({
        success: false,
        message: "Invalid response received from n8n",
      });
    }

    return res.status(200).json(data);
  } catch (error) {
    console.error("AI Chat Error:", error);

    return res.status(500).json({
      success: false,
      message: "AI connection failed",
    });
  }
});

// TEST ROUTE
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "HANDY HUB Backend is running!",
  });
});

// ERROR HANDLING
app.use((error, req, res, next) => {
  console.error("ERROR:", error);

  res.status(error.statusCode || error.code || 500).json({
    success: false,
    message: error.message || "Something went wrong",
  });
});

// START SERVER
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Connect MongoDB
    await connectDB();

    console.log("MongoDB connected successfully");

    // Start server
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error(
      "MongoDB connection error:",
      error.message
    );

    process.exit(1);
  }
};

startServer();
