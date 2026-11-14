import { Router } from "express";
import { query, pool } from "../config/db.js";

const router = Router();

/**
 * GET /api/survivors
 * Sesuai Wireframe P04: Daftar Penyintas untuk manajemen & monitoring
 */
router.get("/", async (req, res) => {
  try {
    const { search, posko_id, assigned_staff_id } = req.query;

    let sql = `
      SELECT 
        s.id,
        s.full_name,
        s.camp_location,
        s.gender,
        s.date_of_birth,
        s.current_address,
        s.posko_id,
        s.assigned_staff_id,
        s.created_at,
        CASE 
          WHEN ps.id IS NOT NULL THEN json_build_object('id', ps.id, 'full_name', ps.full_name, 'role', ps.role)
          ELSE NULL 
        END AS posko_staff,
        CASE 
          WHEN d.id IS NOT NULL THEN json_build_object(
            'id', d.id,
            'mac_address', d.mac_address,
            'battery_percentage', d.battery_percentage,
            'current_status', d.current_status,
            'is_online', d.is_online,
            'last_sync', d.last_sync
          )
          ELSE NULL 
        END AS devices
      FROM survivors s
      LEFT JOIN posko_staff ps ON s.assigned_staff_id = ps.id
      LEFT JOIN devices d ON d.survivor_id = s.id
      WHERE 1=1
    `;
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      sql += ` AND s.full_name ILIKE $${params.length}`;
    }
    if (posko_id) {
      params.push(posko_id);
      sql += ` AND s.posko_id = $${params.length}`;
    }
    if (assigned_staff_id) {
      params.push(assigned_staff_id);
      sql += ` AND s.assigned_staff_id = $${params.length}`;
    }

    sql += " ORDER BY s.created_at DESC";

    const { rows } = await query(sql, params);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/survivors/:id
 * Sesuai Wireframe P03: Detail Penyintas (3 Blok: Profil, Rekaman Sinyal, Kondisi Alat)
 */
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { range = "24h" } = req.query; // 1h | 6h | 24h | all

    // 1. Profil Penyintas & Perangkat
    const sqlSurvivor = `
      SELECT 
        s.id,
        s.full_name,
        s.camp_location,
        s.gender,
        s.date_of_birth,
        s.current_address,
        s.posko_id,
        s.emergency_contact_name,
        s.emergency_contact_phone,
        s.emergency_contact_relation,
        CASE 
          WHEN ps.id IS NOT NULL THEN json_build_object(
            'id', ps.id,
            'full_name', ps.full_name,
            'role', ps.role,
            'contact_number', ps.contact_number
          )
          ELSE NULL 
        END AS posko_staff,
        CASE 
          WHEN d.id IS NOT NULL THEN json_build_object(
            'id', d.id,
            'mac_address', d.mac_address,
            'battery_percentage', d.battery_percentage,
            'current_status', d.current_status,
            'is_online', d.is_online,
            'last_sync', d.last_sync
          )
          ELSE NULL 
        END AS devices
      FROM survivors s
      LEFT JOIN posko_staff ps ON s.assigned_staff_id = ps.id
      LEFT JOIN devices d ON d.survivor_id = s.id
      WHERE s.id = $1
      LIMIT 1
    `;

    const { rows: survRows } = await query(sqlSurvivor, [id]);
    if (survRows.length === 0) {
      return res.status(404).json({ success: false, message: "Penyintas tidak ditemukan." });
    }

    const survivor = survRows[0];
    const device = survivor.devices;

    // 2. Rekaman Riwayat Telemetri
    let telemetryHistory = [];
    let hapticEventCount24h = 0;

    if (device?.id) {
      let timeLimit = new Date();
      if (range === "1h") timeLimit.setHours(timeLimit.getHours() - 1);
      else if (range === "6h") timeLimit.setHours(timeLimit.getHours() - 6);
      else if (range === "24h") timeLimit.setHours(timeLimit.getHours() - 24);
      else timeLimit = new Date(0); // all

      const telemetrySql = `
        SELECT id, avg_hr_bpm, avg_eda_us, avg_temp_c, stress_prediction, recorded_at, model_version
        FROM telemetry_logs
        WHERE device_id = $1 AND recorded_at >= $2
        ORDER BY recorded_at ASC
      `;
      const { rows: tRows } = await query(telemetrySql, [device.id, timeLimit.toISOString()]);
      telemetryHistory = tRows || [];

      // 3. Riwayat Haptic Events dalam 24 jam terakhir
      const past24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const hapticSql = `
        SELECT COUNT(*)::int AS count
        FROM haptic_events h
        JOIN telemetry_logs t ON h.telemetry_log_id = t.id
        WHERE t.device_id = $1 AND h.triggered_at >= $2
      `;
      const { rows: hRows } = await query(hapticSql, [device.id, past24h]);
      hapticEventCount24h = hRows[0]?.count || 0;
    }

    return res.json({
      success: true,
      data: {
        profile: survivor,
        device: device || null,
        telemetryHistory,
        hapticEventCount24h,
        range,
        disclaimer: "Indikasi fisiologis, bukan diagnosis — perlu tinjauan langsung Nakes.",
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/survivors
 * Sesuai Wireframe P04: Tambah Penyintas Baru (Admin)
 */
router.post("/", async (req, res) => {
  const body = req.body || {};
  const { full_name, camp_location, gender, date_of_birth, current_address, posko_id, assigned_staff_id, emergency_contact_name, emergency_contact_phone, emergency_contact_relation, device_id } = body;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const fail = (message) => res.status(400).json({ success: false, message });
  if (typeof full_name !== "string" || !full_name.trim() || (!posko_id && (typeof camp_location !== "string" || !camp_location.trim()))) return fail("Nama dan lokasi posko wajib diisi.");
  if ([posko_id, assigned_staff_id, device_id].some((value) => value && (typeof value !== "string" || !uuid.test(value)))) return fail("Pilih posko, staf, dan perangkat dari daftar yang tersedia.");
  if (gender && !["L", "P"].includes(gender)) return fail("Jenis kelamin tidak valid.");
  if (emergency_contact_relation && !["orang_tua", "saudara_kandung", "kerabat", "teman", "lainnya"].includes(emergency_contact_relation)) return fail("Hubungan kontak darurat tidak valid.");
  if (date_of_birth && (typeof date_of_birth !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date_of_birth) || !Number.isFinite(Date.parse(date_of_birth)) || new Date(date_of_birth).toISOString().slice(0, 10) !== date_of_birth || Date.parse(date_of_birth) > Date.now())) return fail("Tanggal lahir tidak valid atau berada di masa depan.");
  if ([camp_location, current_address, emergency_contact_name, emergency_contact_phone].some((value) => value != null && typeof value !== "string")) return fail("Alamat dan kontak darurat harus berupa teks.");
  let client;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    let location = camp_location?.trim();
    if (posko_id) {
      const { rows } = await client.query("SELECT camp_id FROM posko WHERE id = $1", [posko_id]);
      if (!rows[0]) { await client.query("ROLLBACK"); return fail("Posko tidak ditemukan."); }
      location = rows[0].camp_id;
    }
    if (device_id) {
      const { rows } = await client.query("SELECT id, survivor_id FROM devices WHERE id = $1 FOR UPDATE", [device_id]);
      if (!rows[0] || rows[0].survivor_id) {
        await client.query("ROLLBACK");
        return res.status(409).json({ success: false, message: "Perangkat tidak tersedia atau sudah dipasangkan ke penyintas lain." });
      }
    }
    const { rows } = await client.query(
      `INSERT INTO survivors (full_name, camp_location, gender, date_of_birth, current_address, posko_id, assigned_staff_id, emergency_contact_name, emergency_contact_phone, emergency_contact_relation)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [full_name.trim(), location, gender || null, date_of_birth || null, current_address?.trim() || null, posko_id || null, assigned_staff_id || null, emergency_contact_name?.trim() || null, emergency_contact_phone?.trim() || null, emergency_contact_relation || null]
    );
    if (device_id) await client.query("UPDATE devices SET survivor_id = $1 WHERE id = $2", [rows[0].id, device_id]);
    await client.query("COMMIT");
    return res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    if (client) await client.query("ROLLBACK");
    if (["23503", "23514", "22007", "22008"].includes(err.code)) return fail("Data posko, staf, tanggal lahir, atau kontak darurat tidak valid. Muat ulang halaman dan periksa isian.");
    console.error("Create survivor error:", err);
    return res.status(500).json({ success: false, message: "Gagal menyimpan penyintas." });
  } finally {
    client?.release();
  }
});

/**
 * PUT /api/survivors/:id
 * Sesuai Wireframe P04: Edit Penyintas (Admin)
 */
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const allowed = [
      "full_name", "camp_location", "gender", "date_of_birth", "current_address",
      "posko_id", "assigned_staff_id", "emergency_contact_name", "emergency_contact_phone", "emergency_contact_relation"
    ];
    const updates = [];
    const params = [id];

    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        params.push(req.body[key]);
        updates.push(`${key} = $${params.length}`);
      }
    }

    if (updates.length === 0) {
      const { rows } = await query("SELECT * FROM survivors WHERE id = $1", [id]);
      return res.json({ success: true, data: rows[0] });
    }

    const sql = `UPDATE survivors SET ${updates.join(", ")} WHERE id = $1 RETURNING *`;
    const { rows } = await query(sql, params);

    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * DELETE /api/survivors/:id
 * Sesuai Wireframe P04: Hapus Penyintas (Admin)
 */
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    // Lepas pasangan device terlebih dahulu jika ada
    await query("UPDATE devices SET survivor_id = NULL WHERE survivor_id = $1", [id]);
    await query("DELETE FROM survivors WHERE id = $1", [id]);

    return res.json({ success: true, message: "Penyintas berhasil dihapus." });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
