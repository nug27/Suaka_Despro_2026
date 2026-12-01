import { Router } from "express";
import { query } from "../config/db.js";

const router = Router();
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

router.param("id", (req, res, next, id) => {
  if (!uuidPattern.test(id)) return res.status(400).json({ success: false, message: "ID posko tidak valid. Buka Edit dari daftar posko." });
  next();
});

router.get("/:id", async (req, res) => {
  try {
    const { rows } = await query("SELECT * FROM posko WHERE id = $1", [req.params.id]);
    if (!rows[0]) return res.status(404).json({ success: false, message: "Posko tidak ditemukan." });
    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error("Read posko error:", err);
    return res.status(500).json({ success: false, message: "Gagal memuat posko." });
  }
});

async function savePosko(req, res) {
  const { camp_id, camp_address, staff_coordinator_id, hotline } = req.body || {};
  if ([camp_id, camp_address, hotline].some((value) => typeof value !== "string" || !value.trim())) {
    return res.status(400).json({ success: false, message: "Kode posko, alamat, dan hotline wajib diisi." });
  }
  if (typeof staff_coordinator_id !== "string" || !uuidPattern.test(staff_coordinator_id)) {
    return res.status(400).json({ success: false, message: "Pilih koordinator dari daftar staf." });
  }
  try {
    const values = [camp_id.trim(), camp_address.trim(), staff_coordinator_id, hotline.trim()];
    const sql = req.params.id
      ? `WITH updated_posko AS (
           UPDATE posko SET camp_id = $1, camp_address = $2, staff_coordinator_id = $3, hotline = $4 WHERE id = $5
           RETURNING *
         ), cleared_previous AS (
           UPDATE posko
           SET staff_coordinator_id = NULL
           WHERE staff_coordinator_id = (SELECT staff_coordinator_id FROM updated_posko)
             AND id <> (SELECT id FROM updated_posko)
         ), updated_staff AS (
           UPDATE posko_staff
           SET posko_id = (SELECT id FROM updated_posko)
           WHERE id = (SELECT staff_coordinator_id FROM updated_posko)
         )
         SELECT * FROM updated_posko`
      : `WITH inserted_posko AS (
           INSERT INTO posko (camp_id, camp_address, staff_coordinator_id, hotline)
           VALUES ($1, $2, $3, $4)
           RETURNING *
         ), cleared_previous AS (
           UPDATE posko
           SET staff_coordinator_id = NULL
           WHERE staff_coordinator_id = (SELECT staff_coordinator_id FROM inserted_posko)
             AND id <> (SELECT id FROM inserted_posko)
         ), updated_staff AS (
           UPDATE posko_staff
           SET posko_id = (SELECT id FROM inserted_posko)
           WHERE id = (SELECT staff_coordinator_id FROM inserted_posko)
         )
         SELECT * FROM inserted_posko`;
    if (req.params.id) values.push(req.params.id);
    const { rows } = await query(sql, values);
    if (!rows[0]) return res.status(404).json({ success: false, message: "Posko tidak ditemukan." });
    return res.status(req.params.id ? 200 : 201).json({ success: true, data: rows[0] });
  } catch (err) {
    if (err.code === "23503") {
      return res.status(400).json({ success: false, message: "Koordinator tidak ditemukan. Muat ulang daftar staf." });
    }
    console.error("Save posko error:", err);
    return res.status(500).json({ success: false, message: "Gagal menyimpan posko. Silakan coba lagi." });
  }
}

router.post("/", savePosko);
router.put("/:id", savePosko);

export default router;
