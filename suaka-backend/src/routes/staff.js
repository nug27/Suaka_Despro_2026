import { Router } from "express";
import { query } from "../config/db.js";

const router = Router();

/**
 * GET /api/staff
 * Sesuai Wireframe P06: Daftar staf posko (nama, role, kontak)
 */
router.get("/", async (req, res) => {
  try {
    const { role, posko_id } = req.query;

    let sql = `
      SELECT 
        s.id,
        s.full_name,
        s.role,
        s.email,
        s.contact_number,
        s.current_address,
        s.posko_id,
        s.created_at,
        CASE 
          WHEN p.id IS NOT NULL THEN json_build_object('id', p.id, 'camp_id', p.camp_id, 'camp_address', p.camp_address)
          ELSE NULL 
        END AS posko
      FROM posko_staff s
      LEFT JOIN posko p ON s.posko_id = p.id
      WHERE 1=1
    `;
    const params = [];

    if (role) {
      params.push(role);
      sql += ` AND s.role = $${params.length}`;
    }
    if (posko_id) {
      params.push(posko_id);
      sql += ` AND s.posko_id = $${params.length}`;
    }

    sql += " ORDER BY s.created_at DESC";

    const { rows } = await query(sql, params);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/staff/posko
 * Mengambil daftar posko untuk pilihan dropdown
 */
router.get("/posko", async (req, res) => {
  try {
    const { rows } = await query("SELECT * FROM posko ORDER BY camp_id");
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/staff
 * Sesuai Wireframe P06: Tambah Staf Baru (Admin)
 */
router.post("/", async (req, res) => {
  try {
    const { full_name, role, email, contact_number, current_address, posko_id, password } = req.body || {};

    if (typeof full_name !== "string" || !full_name.trim() || !["admin", "nakes"].includes(role) || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({
        success: false,
        message: "Isi nama lengkap, role admin/nakes, dan alamat email yang valid.",
      });
    }

    if (posko_id != null && posko_id !== "" && (typeof posko_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(posko_id))) {
      return res.status(400).json({ success: false, message: "Pilih posko dari daftar yang tersedia." });
    }
    if ([contact_number, current_address, password].some((value) => value != null && typeof value !== "string")) {
      return res.status(400).json({ success: false, message: "Kontak, alamat, dan kata sandi harus berupa teks." });
    }

    const { rows } = await query(
      `INSERT INTO posko_staff (full_name, role, email, contact_number, current_address, posko_id, password)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, full_name, role, email, contact_number, current_address, posko_id, created_at`,
      [
        full_name.trim(),
        role,
        email.trim(),
        contact_number?.trim() || null,
        current_address?.trim() || null,
        posko_id || null,
        password || "Admin123!",
      ]
    );

    return res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ success: false, message: "Email sudah digunakan oleh staf lain." });
    if (err.code === "23503") return res.status(400).json({ success: false, message: "Posko tidak ditemukan. Muat ulang daftar posko." });
    console.error("Create staff error:", err);
    return res.status(500).json({ success: false, message: "Gagal menyimpan staf. Silakan coba lagi." });
  }
});

/**
 * PUT /api/staff/:id
 * Sesuai Wireframe P06: Edit Staf (Admin)
 */
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const allowed = ["full_name", "role", "email", "contact_number", "current_address", "posko_id", "password"];
    const updates = [];
    const params = [id];

    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        params.push(req.body[key]);
        updates.push(`${key} = $${params.length}`);
      }
    }

    if (updates.length === 0) {
      const { rows } = await query("SELECT * FROM posko_staff WHERE id = $1", [id]);
      return res.json({ success: true, data: rows[0] });
    }

    const sql = `UPDATE posko_staff SET ${updates.join(", ")} WHERE id = $1 RETURNING *`;
    const { rows } = await query(sql, params);

    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * DELETE /api/staff/:id
 * Sesuai Wireframe P06: Hapus/Nonaktifkan Staf
 */
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await query("DELETE FROM posko_staff WHERE id = $1", [id]);
    return res.json({ success: true, message: "Staf berhasil dihapus." });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
