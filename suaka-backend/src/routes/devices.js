import { Router } from "express";
import { supabase } from "../config/supabase.js";

const router = Router();

/**
 * GET /api/devices
 * Sesuai Wireframe P05: Manajemen Perangkat (daftar MAC, status, baterai, survivor)
 */
router.get("/", async (req, res) => {
  try {
    const { status, posko_id } = req.query;

    let query = supabase
      .from("devices")
      .select(`
        id,
        mac_address,
        battery_percentage,
        is_online,
        last_sync,
        current_status,
        posko_id,
        survivor_id,
        survivors ( id, full_name, camp_location )
      `)
      .order("created_at", { ascending: false });

    if (status && status !== "all") {
      query = query.eq("current_status", status);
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
 * POST /api/devices/:id/pair
 * Sesuai Wireframe P05: Pasangkan / Lepaskan pasangan device ke Penyintas
 */
router.post("/:id/pair", async (req, res) => {
  try {
    const { id } = req.params;
    const { survivor_id } = req.body; // Jika null/kosong, berarti unpair

    const { data, error } = await supabase
      .from("devices")
      .update({ survivor_id: survivor_id || null })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    return res.json({
      success: true,
      message: survivor_id ? "Perangkat berhasil dipasangkan." : "Pasangan perangkat dilepas.",
      data,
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

    // Ambil log telemetri milik device ini terlebih dahulu
    const { data: logs } = await supabase
      .from("telemetry_logs")
      .select("id")
      .eq("device_id", id);

    const logIds = (logs || []).map((l) => l.id);

    if (logIds.length === 0) {
      return res.json({ success: true, data: [] });
    }

    const { data: events, error } = await supabase
      .from("haptic_events")
      .select("*")
      .in("telemetry_log_id", logIds)
      .order("triggered_at", { ascending: false })
      .limit(50);

    if (error) throw error;

    return res.json({ success: true, data: events });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
