import { Router } from "express";
import { query } from "../config/db.js";

const router = Router();

/**
 * GET /api/devices
 * Sesuai Wireframe P05: Manajemen Perangkat (daftar MAC, status, baterai, survivor)
 */
router.get("/", async (req, res) => {
  try {
    const { status, posko_id } = req.query;

    let sql = `
      SELECT 
        d.id,
        d.mac_address,
        d.battery_percentage,
        d.is_online,
        d.last_sync,
        d.current_status,
        d.posko_id,
        d.survivor_id,
        CASE 
          WHEN s.id IS NOT NULL THEN json_build_object('id', s.id, 'full_name', s.full_name, 'camp_location', s.camp_location)
          ELSE NULL 
        END AS survivors
      FROM devices d
      LEFT JOIN survivors s ON d.survivor_id = s.id
      WHERE 1=1
    `;
    const params = [];

    if (status && status !== "all") {
      params.push(status);
      sql += ` AND d.current_status = $${params.length}`;
    }
    if (posko_id) {
      params.push(posko_id);
      sql += ` AND d.posko_id = $${params.length}`;
    }

    sql += " ORDER BY d.created_at DESC";

    const { rows } = await query(sql, params);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/devices/:id/pair
 * Sesuai Wireframe P05: Pasangkan / Lepaskan pasangan device ke Penyintas
 */
router.post("/:id/pair", async (req, res) => {
  try {
    const { id } = req.params;
    const { survivor_id } = req.body; // Jika null/kosong, berarti unpair

    const { rows } = await query(
      `UPDATE devices SET survivor_id = $1 WHERE id = $2 RETURNING *`,
      [survivor_id || null, id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Perangkat tidak ditemukan." });
    }

    return res.json({
      success: true,
      message: survivor_id ? "Perangkat berhasil dipasangkan." : "Pasangan perangkat dilepas.",
      data: rows[0],
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/devices/:id/haptic-events
 * Sesuai Wireframe P05: Riwayat log haptic events per device
 */
router.get("/:id/haptic-events", async (req, res) => {
  try {
    const { id } = req.params;

    const sql = `
      SELECT h.* 
      FROM haptic_events h
      JOIN telemetry_logs t ON h.telemetry_log_id = t.id
      WHERE t.device_id = $1
      ORDER BY h.triggered_at DESC
      LIMIT 50
    `;

    const { rows } = await query(sql, [id]);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
