import { Router } from "express";
import { query } from "../config/db.js";
import bcrypt from "bcrypt";

const router = Router();

/**
 * POST /api/auth/login
 * Sesuai Wireframe P01:
 * - Kredensial staf
 * - Membaca posko_staff.role ('admin' / 'nakes')
 */
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email dan kata sandi wajib diisi.",
      });
    }

    // Cari user di tabel posko_staff
    const { rows } = await query(
      "SELECT * FROM posko_staff WHERE email = $1 LIMIT 1",
      [email],
    );

    const staffProfile = rows[0];

    // Jika staff tidak ditemukan atau password tidak cocok (jika password diset)
    if (!staffProfile || !staffProfile.password_hash) {
      return res.status(401).json({
        success: false,
        message: "Kredensial tidak valid atau akun tidak terdaftar.",
      });
    }

    const passwordValid = await bcrypt.compare(
      password,
      staffProfile.password_hash,
    );

    if (!passwordValid) {
      return res.status(401).json({
        success: false,
        message: "Kredensial tidak valid atau akun tidak terdaftar.",
      });
    }

    return res.json({
      success: true,
      message: "Login berhasil",
      user: {
        id: staffProfile.id,
        email: staffProfile.email,
        full_name: staffProfile.full_name,
        role: staffProfile.role || "nakes",
        posko_id: staffProfile.posko_id,
        contact_number: staffProfile.contact_number,
      },
      token: `local-token-${staffProfile.id}`,
    });
  } catch (err) {
    console.error("Auth login error:", err);
    return res
      .status(500)
      .json({ success: false, message: "Terjadi kesalahan server." });
  }
});

export default router;
