import { Router } from "express";
import { supabase } from "../config/supabase.js";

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

    // 1. Coba login melalui Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    let staffProfile = null;

    if (!authError && authData?.user) {
      // Ambil profile staff dari tabel posko_staff
      const { data: staff } = await supabase
        .from("posko_staff")
        .select("*")
        .or(`auth_user_id.eq.${authData.user.id},email.eq.${email}`)
        .maybeSingle();

      staffProfile = staff;
    } else {
      // Fallback untuk prototipe/development: cari berdasarkan email langsung di tabel posko_staff
      const { data: staff } = await supabase
        .from("posko_staff")
        .select("*")
        .eq("email", email)
        .maybeSingle();

      if (staff) {
        staffProfile = staff;
      }
    }

    if (!staffProfile) {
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
      token: authData?.session?.access_token || null,
    });
  } catch (err) {
    console.error("Auth login error:", err);
    return res.status(500).json({ success: false, message: "Terjadi kesalahan server." });
  }
});

export default router;
