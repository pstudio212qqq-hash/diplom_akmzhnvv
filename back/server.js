// photostudio-backend/server.js
const express = require("express");
const path = require("path");
const fs = require("fs");
const cors = require("cors");
const helmet = require("helmet");
const connectDB = require("./config/db");
const {
  errorHandler,
  notFoundHandler,
} = require("./middleware/errorHandler");

require("dotenv").config();

const app = express();

connectDB();

const uploadsDir = path.resolve(__dirname, "uploads");
fs.mkdirSync(uploadsDir, { recursive: true });

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(uploadsDir));

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ status: "OK", message: "Server is running" });
});

// API routes
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/users", require("./routes/userRoutes"));
app.use("/api/orders", require("./routes/orderRoutes"));
app.use("/api/schedule", require("./routes/scheduleRoutes"));
app.use("/api/reports", require("./routes/reportRoutes"));
app.use("/api/services", require("./routes/serviceRoutes"));
app.use("/api/studios", require("./routes/studioRoutes"));
app.use("/api/gallery", require("./routes/galleryRoutes"));

// 404 handler
app.use(notFoundHandler);

// Error handler (должен быть последним)
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
