import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import authRouter from "./routes/auth.js";
import dashboardRouter from "./routes/dashboard.js";
import survivorsRouter from "./routes/survivors.js";
import devicesRouter from "./routes/devices.js";
import staffRouter from "./routes/staff.js";
import setupRouter from "./routes/setup.js";
import transferRouter from "./routes/transfer.js";
import poskoRouter from "./routes/posko.js";
import { adminOnlyWrites, requireAdmin, requireUser } from "./middleware/access.js";

// Muat variabel lingkungan
dotenv.config({ path: ".env.local" });
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware dasar
app.use(cors());
app.use(express.json());

// Rute API
app.use("/api/auth", authRouter);
app.use("/api", requireUser);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/survivors", survivorsRouter);
app.use("/api/devices", devicesRouter);
app.use("/api/staff", adminOnlyWrites, staffRouter);
app.use("/api/setup", requireAdmin, setupRouter);
app.use("/api/transfer", requireAdmin, transferRouter);
app.use("/api/posko", adminOnlyWrites, poskoRouter);

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "suaka-backend",
    timestamp: new Date().toISOString(),
  });
});

app.get("/", (req, res) => {
  res.json({
    name: "SUAKA Backend Service",
    description: "Backend REST API untuk Sistem SUAKA",
    endpoints: [
      "/health",
      "/api/auth/login",
      "/api/dashboard",
      "/api/survivors",
      "/api/devices",
      "/api/staff",
    ],
  });
});

// Jalankan HTTP Server
app.listen(PORT, () => {
  console.log(`========================================`);
  console.log(`🚀 SUAKA Backend berjalan di http://localhost:${PORT}`);
  console.log(`========================================`);
});
