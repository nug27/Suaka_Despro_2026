import { Router } from "express";
import { createClient } from "@supabase/supabase-js";
import { pool, query } from "../config/db.js";
import { tables, transfer } from "../services/transfer.js";
import bcrypt from "bcrypt";

const router = Router();
let running = false;

router.use(async (req, res, next) => {
  res.set("Cache-Control", "no-store");
  const { email, password } = req.body || {};
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email ||
    !password
  ) {
    return res
      .status(401)
      .json({ success: false, message: "Kredensial admin wajib diisi." });
  }
  try {
    const { rows } = await query(
      `SELECT id, password_hash
   FROM posko_staff
   WHERE email = $1 AND role = 'admin'
   LIMIT 1`,
      [email.trim()],
    );
    if (!rows.length || rows[0].id !== req.user?.id || !rows[0].password_hash || !(await bcrypt.compare(password, rows[0].password_hash)))
      return res
        .status(403)
        .json({ success: false, message: "Kredensial admin tidak valid." });
    next();
  } catch {
    res.status(500).json({
      success: false,
      message: "Gagal memverifikasi admin pada database lokal.",
    });
  }
});

router.post("/preview", async (req, res) => {
  try {
    const counts = {};
    for (const table of tables) {
      const { rows } = await query(
        `SELECT count(*)::text AS count FROM public.${table}`,
      );
      counts[table] = rows[0].count;
    }
    res.json({
      success: true,
      counts,
      configured: Boolean(
        process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
      ),
    });
  } catch {
    res
      .status(500)
      .json({ success: false, message: "Gagal membaca tabel lokal." });
  }
});

router.post("/run", async (req, res) => {
  if (req.body.confirm !== true)
    return res
      .status(400)
      .json({ success: false, message: "Konfirmasi transfer diperlukan." });
  if (running)
    return res
      .status(409)
      .json({ success: false, message: "Transfer sedang berjalan." });
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
  if (!url || !key)
    return res.status(503).json({
      success: false,
      message: "Atur SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di backend.",
    });
  running = true;
  const progress = Object.fromEntries(tables.map((table) => [table, 0]));
  let client;
  try {
    const cloud = createClient(url.replace(/\/rest\/v1\/?$/, ""), key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    client = await pool.connect();
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    await transfer(client, cloud, progress);
    await client.query("COMMIT");
    res.json({ success: true, progress, message: "Transfer selesai." });
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    res.status(500).json({
      success: false,
      progress,
      message: `Transfer berhenti. Batch cloud sebelumnya tetap tersimpan; jalankan ulang setelah memperbaiki masalah. ${error.message}`,
    });
  } finally {
    client?.release();
    running = false;
  }
});

export default router;
