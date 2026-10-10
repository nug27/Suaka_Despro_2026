// src/routes/setup.js
import express from "express";
import { supabase } from "../config/supabase.js";

const router = express.Router();

/**
 * POST /api/setup/seed-users
 * Creates initial admin and nakes staff accounts.
 * This route is only enabled when NODE_ENV !== "production".
 * It signs up users via Supabase Auth and inserts corresponding staff rows.
 */
router.post("/seed-users", async (req, res) => {
  if (process.env.NODE_ENV === "production") {
    return res.status(403).json({ error: "Seeding endpoint disabled in production" });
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
      const { data: authData, error: authErr } = await supabase.auth.signUp({
        email: u.email,
        password: u.password,
      });
      if (authErr) throw authErr;

      const authUserId = authData.user?.id;
      if (!authUserId) throw new Error("Auth user ID missing");

      const { data: staffData, error: staffErr } = await supabase
        .from("posko_staff")
        .insert([
          {
            auth_user_id: authUserId,
            email: u.email,
            full_name: u.full_name,
            role: u.role,
            posko_id: u.posko_id,
          },
        ])
        .single();
      if (staffErr) throw staffErr;

      created.push({ authUserId, staffId: staffData.id, email: u.email, role: u.role });
    }

    return res.json({ success: true, created });
  } catch (err) {
    console.error("Seeding users failed", err);
    return res.status(500).json({ error: err.message });
  }
});

export default router;
