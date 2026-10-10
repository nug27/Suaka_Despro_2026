import { Router } from "express";
import { supabase } from "../config/supabase.js";

const router = Router();

/**
 * GET /api/survivors
 * Sesuai Wireframe P04: Daftar Penyintas untuk manajemen & monitoring
 */
router.get("/", async (req, res) => {
  try {
    const { search, posko_id, assigned_staff_id } = req.query;

    let query = supabase
      .from("survivors")
      .select(`
        id,
        full_name,
        camp_location,
        gender,
        date_of_birth,
        current_address,
        posko_id,
        assigned_staff_id,
        created_at,
        posko_staff:assigned_staff_id ( id, full_name, role ),
        devices ( id, mac_address, battery_percentage, current_status, is_online, last_sync )
      `)
      .order("created_at", { ascending: false });

    if (search) {
      query = query.ilike("full_name", `%${search}%`);
    }
    if (posko_id) {
      query = query.eq("posko_id", posko_id);
    }
    if (assigned_staff_id) {
      query = query.eq("assigned_staff_id", assigned_staff_id);
    }

    const { data, error } = await query;
    if (error) throw error;

    return res.json({ success: true, data });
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
    const { data: survivor, error: sErr } = await supabase
      .from("survivors")
      .select(`
        id,
        full_name,
        camp_location,
        gender,
        date_of_birth,
        current_address,
        posko_id,
        emergency_contact_name,
        emergency_contact_phone,
        emergency_contact_relation,
        posko_staff:assigned_staff_id ( id, full_name, role, contact_number ),
        devices ( id, mac_address, battery_percentage, current_status, is_online, last_sync )
      `)
      .eq("id", id)
      .single();

    if (sErr || !survivor) {
      return res.status(404).json({ success: false, message: "Penyintas tidak ditemukan." });
    }

    const device = Array.isArray(survivor.devices) ? survivor.devices[0] : survivor.devices;

    // 2. Rekaman Riwayat Telemetri
    let telemetryHistory = [];
    let hapticEventCount24h = 0;

    if (device?.id) {
      let timeLimit = new Date();
      if (range === "1h") timeLimit.setHours(timeLimit.getHours() - 1);
      else if (range === "6h") timeLimit.setHours(timeLimit.getHours() - 6);
      else if (range === "24h") timeLimit.setHours(timeLimit.getHours() - 24);
      else timeLimit = new Date(0); // all

      const { data: logs } = await supabase
        .from("telemetry_logs")
        .select("id, avg_hr_bpm, avg_eda_us, avg_temp_c, stress_prediction, recorded_at, model_version")
        .eq("device_id", device.id)
        .gte("recorded_at", timeLimit.toISOString())
        .order("recorded_at", { ascending: true });

      telemetryHistory = logs || [];

      // 3. Riwayat Haptic Events dalam 24 jam terakhir
      const past24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { count } = await supabase
        .from("haptic_events")
        .select("id", { count: "exact", head: true })
        .gte("triggered_at", past24h);

      hapticEventCount24h = count || 0;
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
  try {
    const {
      full_name,
      camp_location,
      gender,
      date_of_birth,
      current_address,
      posko_id,
      assigned_staff_id,
      emergency_contact_name,
      emergency_contact_phone,
      emergency_contact_relation,
      device_id,
    } = req.body;

    if (!full_name || !camp_location) {
      return res.status(400).json({
        success: false,
        message: "Nama dan lokasi kamp wajib diisi.",
      });
    }

    const { data: newSurvivor, error } = await supabase
      .from("survivors")
      .insert({
        full_name,
        camp_location,
        gender: gender || null,
        date_of_birth: date_of_birth || null,
        current_address: current_address || null,
        posko_id: posko_id || null,
        assigned_staff_id: assigned_staff_id || null,
        emergency_contact_name: emergency_contact_name || null,
        emergency_contact_phone: emergency_contact_phone || null,
        emergency_contact_relation: emergency_contact_relation || null,
      })
      .select()
      .single();

    if (error) throw error;

    // Pasangkan device jika dipilih
    if (device_id && newSurvivor?.id) {
      await supabase.from("devices").update({ survivor_id: newSurvivor.id }).eq("id", device_id);
    }

    return res.status(201).json({ success: true, data: newSurvivor });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * PUT /api/survivors/:id
 * Sesuai Wireframe P04: Edit Penyintas (Admin)
 */
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const { data, error } = await supabase
      .from("survivors")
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
 * DELETE /api/survivors/:id
 * Sesuai Wireframe P04: Hapus Penyintas (Admin)
 */
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    // Lepas pasangan device terlebih dahulu jika ada
    await supabase.from("devices").update({ survivor_id: null }).eq("survivor_id", id);

    const { error } = await supabase.from("survivors").delete().eq("id", id);
    if (error) throw error;

    return res.json({ success: true, message: "Penyintas berhasil dihapus." });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
