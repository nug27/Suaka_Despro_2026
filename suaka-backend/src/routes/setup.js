// src/routes/setup.js
import express from "express";
import { query } from "../config/db.js";
import bcrypt from "bcrypt";

const router = express.Router();

/**
 * POST /api/setup/seed-users
 * Creates initial admin and nakes staff accounts.
 * This route is only enabled when NODE_ENV !== "production".
 */
router.post("/seed-users", async (req, res) => {
  if (process.env.NODE_ENV === "production") {
    return res
      .status(403)
      .json({ error: "Seeding endpoint disabled in production" });
  }

  try {
    const users = [
      {
        email: "admin@example.com",
        password: "Admin123!",
        role: "admin",
        full_name: "Admin User",
        posko_id: null,
      },
      {
        email: "nakes@example.com",
        password: "Nakes123!",
        role: "nakes",
        full_name: "Nakes Staff",
        posko_id: null,
      },
    ];

    const created = [];
    for (const u of users) {
      const passwordHash = await bcrypt.hash(u.password, 12);

      const { rows } = await query(
        `INSERT INTO posko_staff
         (email, password_hash, role, full_name, posko_id)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (email) DO UPDATE SET
          password_hash = EXCLUDED.password_hash,
          role = EXCLUDED.role,
          full_name = EXCLUDED.full_name
        RETURNING id, email, role, full_name`,
        [u.email, passwordHash, u.role, u.full_name, u.posko_id],
      );
      created.push(rows[0]);
    }

    return res.json({ success: true, created });
  } catch (err) {
    console.error("Seeding users failed", err);
    return res.status(500).json({ error: err.message });
  }
});

export default router;
