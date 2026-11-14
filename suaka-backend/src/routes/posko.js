import { Router } from "express";
import { query } from "../config/db.js";

const router = Router();

router.post("/", async (req, res) => {
  const { camp_id, camp_address, staff_coordinator_id, hotline } = req.body || {};
  if ([camp_id, camp_address, hotline].some((value) => typeof value !== "string" || !value.trim())) {
    return res.status(400).json({ success: false, message: "Kode posko, alamat, dan hotline wajib diisi." });
  }
  if (typeof staff_coordinator_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(staff_coordinator_id)) {
    return res.status(400).json({ success: false, message: "Pilih koordinator dari daftar staf." });
  }
  try {
    const { rows } = await query(
      `INSERT INTO posko (camp_id, camp_address, staff_coordinator_id, hotline)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [camp_id.trim(), camp_address.trim(), staff_coordinator_id, hotline.trim()]
    );
    return res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    if (err.code === "23503") {
      return res.status(400).json({ success: false, message: "Koordinator tidak ditemukan. Muat ulang daftar staf." });
    }
    console.error("Create posko error:", err);
    return res.status(500).json({ success: false, message: "Gagal menyimpan posko. Silakan coba lagi." });
  }
});

export default router;
