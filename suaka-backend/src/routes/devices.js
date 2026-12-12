import { Router } from "express";
import { query } from "../config/db.js";

import { liveDevicesCte } from "../services/device-presence.js";

const router = Router();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

router.param("id", (req, res, next, id) => {
  if (!uuid.test(id)) return res.status(400).json({ success: false, message: "ID perangkat tidak valid." });
  next();
});

router.get("/:id", async (req, res) => {
  try {
    const { rows } = await query(`${liveDevicesCte} SELECT * FROM live_devices WHERE id = $1`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ success: false, message: "Perangkat tidak ditemukan." });
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error("Read device error:", err);
    return res.status(500).json({ success: false, message: "Gagal memuat perangkat." });
  }
});

async function saveDevice(req, res) {
  const { mac_address, posko_id, survivor_id } = req.body || {};
  if (Object.hasOwn(req.body || {}, "battery_percentage")) return res.status(400).json({ success: false, message: "Baterai hanya diperbarui dari perangkat dan tidak dapat diubah manual." });
  if (typeof mac_address !== "string" || !/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(mac_address.trim())) return res.status(400).json({ success: false, message: "MAC address harus berformat AA:BB:CC:DD:EE:FF." });
  if (typeof posko_id !== "string" || !uuid.test(posko_id) || (survivor_id && (typeof survivor_id !== "string" || !uuid.test(survivor_id)))) return res.status(400).json({ success: false, message: "Pilih posko dan penyintas dari daftar yang tersedia." });
  try {
    if (survivor_id) {
      const { rows: survivorRows } = await query("SELECT id FROM survivors WHERE id = $1 AND posko_id = $2", [survivor_id, posko_id]);
      if (!survivorRows[0]) return res.status(400).json({ success: false, message: "Penyintas harus berasal dari Posko yang dipilih." });
    }
    const values = [mac_address.trim().toUpperCase(), posko_id, survivor_id || null];
    const sql = req.params.id
      ? "UPDATE devices SET mac_address = $1, posko_id = $2, survivor_id = $3 WHERE id = $4 RETURNING *"
      : "INSERT INTO devices (mac_address, posko_id, survivor_id, last_sync) VALUES ($1, $2, $3, NULL) RETURNING *";
    if (req.params.id) values.push(req.params.id);
    const { rows } = await query(sql, values);
    if (!rows[0]) return res.status(404).json({ success: false, message: "Perangkat tidak ditemukan." });
    return res.status(req.params.id ? 200 : 201).json({ success: true, data: rows[0] });
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ success: false, message: "MAC address sudah terdaftar." });
    if (err.code === "23503") return res.status(400).json({ success: false, message: "Posko atau penyintas tidak ditemukan. Muat ulang halaman." });
    console.error("Save device error:", err);
    return res.status(500).json({ success: false, message: "Gagal menyimpan perangkat." });
  }
}

router.post("/", saveDevice);
router.put("/:id", saveDevice);

/**
 * GET /api/devices
 * Sesuai Wireframe P05: Manajemen Perangkat (daftar MAC, status, baterai, survivor)
 */
router.get("/", async (req, res) => {
  try {
    const { status, posko_id } = req.query;

    let sql = `${liveDevicesCte}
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
      FROM live_devices d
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
