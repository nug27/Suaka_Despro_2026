import { Router } from "express";
import { supabase } from "../config/supabase.js";

const router = Router();

/**
 * GET /api/staff
 * Sesuai Wireframe P06: Daftar staf posko (nama, role, kontak)
 */
router.get("/", async (req, res) => {
  try {
    const { role, posko_id } = req.query;

    let query = supabase
      .from("posko_staff")
      .select(`
        id,
        full_name,
        role,
        email,
        contact_number,
        current_address,
        posko_id,
        created_at,
        posko ( id, camp_id, camp_address )
      `)
      .order("created_at", { ascending: false });

    if (role) {
      query = query.eq("role", role);
    }
    if (posko_id) {
      query = query.eq("posko_id", posko_id);
    }

    const { data, error } = await query;
    if (error) throw error;

    return res.json({ success: true, data });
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
    const { data, error } = await supabase.from("posko").select("*").order("camp_id");
    if (error) throw error;
    return res.json({ success: true, data });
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
    const { full_name, role, email, contact_number, current_address, posko_id } = req.body;

    if (!full_name || !role || !email) {
      return res.status(400).json({
        success: false,
        message: "Nama lengkap, role ('admin'/'nakes'), dan email wajib diisi.",
      });
    }

    const { data, error } = await supabase
      .from("posko_staff")
      .insert({
        full_name,
        role,
        email,
        contact_number: contact_number || null,
        current_address: current_address || null,
        posko_id: posko_id || null,
      })
      .select()
      .single();

    if (error) throw error;

    return res.status(201).json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * PUT /api/staff/:id
 * Sesuai Wireframe P06: Edit Staf (Admin)
 */
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const { data, error } = await supabase
      .from("posko_staff")
      .update(updateData)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    return res.json({ success: true, data });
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

    const { error } = await supabase.from("posko_staff").delete().eq("id", id);
    if (error) throw error;

    return res.json({ success: true, message: "Staf berhasil dihapus." });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
