import { Router } from "express";
import { query } from "../config/db.js";
import bcrypt from "bcrypt";

const router = Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const publicFields = "id, full_name, role, email, contact_number, current_address, posko_id, created_at";

function validateStaff(body, partial = false) {
  if ((!partial || body.full_name !== undefined) && (typeof body.full_name !== "string" || !body.full_name.trim())) return "Nama lengkap wajib diisi.";
  if ((!partial || body.role !== undefined) && !["admin", "nakes"].includes(body.role)) return "Pilih role admin atau nakes.";
  if ((!partial || body.email !== undefined) && (typeof body.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()))) return "Isi alamat email yang valid.";
  if (body.posko_id != null && body.posko_id !== "" && (typeof body.posko_id !== "string" || !uuidPattern.test(body.posko_id))) return "Pilih posko dari daftar yang tersedia.";
  if ([body.contact_number, body.current_address, body.password].some((value) => value != null && typeof value !== "string")) return "Kontak, alamat, dan kata sandi harus berupa teks.";
  if ((!partial || body.password !== undefined) && (typeof body.password !== "string" || body.password.length < 8 || Buffer.byteLength(body.password, "utf8") > 72)) return "Kata sandi wajib minimal 8 karakter dan maksimal 72 byte.";
}

router.param("id", (req, res, next, id) => {
  if (!uuidPattern.test(id)) return res.status(400).json({ success: false, message: "ID staf tidak valid. Buka Edit dari daftar staf." });
  next();
});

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
    const { rows } = await query(`
      SELECT p.*, coordinator.full_name AS coordinator_name
      FROM posko p
      LEFT JOIN posko_staff coordinator ON coordinator.id = p.staff_coordinator_id
      ORDER BY p.camp_id
    `);
    return res.json({ success: true, data: rows });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const { rows } = await query(`SELECT ${publicFields} FROM posko_staff WHERE id = $1`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ success: false, message: "Staf tidak ditemukan." });
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error("Read staff error:", err);
    return res.status(500).json({ success: false, message: "Gagal memuat staf." });
  }
});

/**
 * POST /api/staff
 * Sesuai Wireframe P06: Tambah Staf Baru (Admin)
 */
router.post("/", async (req, res) => {
  try {
    const { full_name, role, email, contact_number, current_address, posko_id, password } = req.body || {};

    const message = validateStaff(req.body || {});
    if (message) return res.status(400).json({ success: false, message });

    const passwordHash = await bcrypt.hash(password, 12);
    const { rows } = await query(
      `INSERT INTO posko_staff (full_name, role, email, contact_number, current_address, posko_id, password_hash)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, full_name, role, email, contact_number, current_address, posko_id, created_at`,
      [
        full_name.trim(),
        role,
        email.trim(),
        contact_number?.trim() || null,
        current_address?.trim() || null,
        posko_id || null,
        passwordHash,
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
    const body = req.body || {};
    const message = validateStaff(body, true);
    if (message) return res.status(400).json({ success: false, message });
    const allowed = ["full_name", "role", "email", "contact_number", "current_address", "posko_id"];
    const updates = [];
    const params = [id];

    for (const key of allowed) {
      if (body[key] !== undefined) {
        const value = typeof body[key] === "string" && key !== "password" ? body[key].trim() : body[key];
        params.push(["posko_id", "contact_number", "current_address"].includes(key) ? value || null : value);
        updates.push(`${key} = $${params.length}`);
      }
    }

    if (body.password !== undefined) {
      params.push(await bcrypt.hash(body.password, 12));
      updates.push(`password_hash = $${params.length}`);
    }

    if (updates.length === 0) {
      const { rows } = await query(`SELECT ${publicFields} FROM posko_staff WHERE id = $1`, [id]);
      if (!rows[0]) return res.status(404).json({ success: false, message: "Staf tidak ditemukan." });
      return res.json({ success: true, data: rows[0] });
    }

    const sql = `WITH updated_staff AS (
      UPDATE posko_staff SET ${updates.join(", ")} WHERE id = $1 RETURNING ${publicFields}
    ), cleared_coordinator AS (
      UPDATE posko
      SET staff_coordinator_id = NULL
      WHERE staff_coordinator_id = $1
        AND id <> COALESCE((SELECT posko_id FROM updated_staff), id)
    )
    SELECT * FROM updated_staff`;
    const { rows } = await query(sql, params);

    if (!rows[0]) return res.status(404).json({ success: false, message: "Staf tidak ditemukan." });
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ success: false, message: "Email sudah digunakan oleh staf lain." });
    if (err.code === "23503") return res.status(400).json({ success: false, message: "Posko tidak ditemukan. Muat ulang daftar posko." });
    console.error("Update staff error:", err);
    return res.status(500).json({ success: false, message: "Gagal menyimpan perubahan staf." });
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
