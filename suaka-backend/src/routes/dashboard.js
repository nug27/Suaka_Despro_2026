import { Router } from "express";
import { supabase } from "../config/supabase.js";

const router = Router();

/**
 * GET /api/dashboard
 * Sesuai Wireframe P02:
 * - Menghitung total ringkasan kartu (Total, Anomali, Normal, Kalibrasi, Kontak Bermasalah, Offline)
 * - Mengembalikan daftar penyintas dengan data telemetri terakhir
 * - Mengurutkan status Anomali ke posisi paling atas
 */
router.get("/", async (req, res) => {
  try {
    const { posko_id, staff_id } = req.query;

    // 1. Ambil daftar penyintas beserta relasi perangkat dan posko
    let query = supabase
      .from("survivors")
      .select(`
        id,
        full_name,
        camp_location,
        assigned_staff_id,
        posko_id,
        posko ( id, camp_id, camp_address, hotline ),
        devices (
          id,
          mac_address,
          battery_percentage,
          current_status,
          is_online,
          last_sync
        )
      `);

    if (posko_id && posko_id !== "all") {
      query = query.eq("posko_id", posko_id);
    }
    if (staff_id) {
      query = query.eq("assigned_staff_id", staff_id);
    }

    const { data: survivors, error: survErr } = await query;
    if (survErr) throw survErr;

    // 2. Ambil log telemetri terbaru untuk setiap device
    const deviceIds = (survivors || [])
      .map((s) => s.devices?.[0]?.id || s.devices?.id)
      .filter(Boolean);

    let latestTelemetryByDevice = {};

    if (deviceIds.length > 0) {
      // Ambil telemetri terbaru untuk device-device tersebut
      const { data: telemetries } = await supabase
        .from("telemetry_logs")
        .select("device_id, avg_hr_bpm, avg_eda_us, avg_temp_c, stress_prediction, recorded_at")
        .in("device_id", deviceIds)
        .order("recorded_at", { ascending: false });

      if (telemetries) {
        for (const t of telemetries) {
          if (!latestTelemetryByDevice[t.device_id]) {
            latestTelemetryByDevice[t.device_id] = t;
          }
        }
      }
    }

    // 3. Hitung statistik dan susun baris tabel
    let counts = {
      totalSurvivors: (survivors || []).length,
      anomalyCount: 0,
      normalCount: 0,
      calibratingCount: 0,
      errorContactCount: 0,
      offlineCount: 0,
    };

    const now = Date.now();

    const formattedList = (survivors || []).map((s) => {
      const dev = Array.isArray(s.devices) ? s.devices[0] : s.devices;
      const deviceId = dev?.id;
      const latestTelemetry = deviceId ? latestTelemetryByDevice[deviceId] : null;

      const deviceSystemStatus = dev?.current_status || "offline";
      const isOnline = dev?.is_online ?? false;
      const lastSync = dev?.last_sync || latestTelemetry?.recorded_at || null;
      const stressPrediction = latestTelemetry?.stress_prediction ?? null;

      // Evaluasi status badge sesuai Wireframe P02
      let badge = "Offline";
      let priority = 4; // untuk sorting

      if (!isOnline || deviceSystemStatus === "offline") {
        badge = "Offline";
        counts.offlineCount++;
        priority = 5;
      } else if (deviceSystemStatus === "error_contact") {
        badge = "Kontak Bermasalah";
        counts.errorContactCount++;
        priority = 3;
      } else if (deviceSystemStatus === "calibrating" || stressPrediction === null) {
        badge = "Kalibrasi";
        counts.calibratingCount++;
        priority = 2;
      } else if (deviceSystemStatus === "running") {
        if (stressPrediction === 1) {
          badge = "Anomali";
          counts.anomalyCount++;
          priority = 0; // Prioritas utama: paling atas
        } else {
          badge = "Normal";
          counts.normalCount++;
          priority = 1;
        }
      }

      // Aturan Wireframe: Cek kelusuhan data (stale data)
      let isStale = false;
      if (lastSync && deviceSystemStatus === "running") {
        const ageInMs = now - new Date(lastSync).getTime();
        if (ageInMs > 30 * 60 * 1000) {
          isStale = true;
        }
      }

      return {
        id: s.id,
        name: s.full_name,
        camp_location: s.camp_location,
        posko: s.posko?.camp_id || s.camp_location || "Posko",
        device: dev
          ? {
              id: dev.id,
              macAddress: dev.mac_address,
              batteryPercentage: dev.battery_percentage ?? 0,
              currentStatus: dev.current_status,
              isOnline: dev.is_online,
              lastSync: dev.last_sync,
            }
          : null,
        telemetry: latestTelemetry
          ? {
              hr: latestTelemetry.avg_hr_bpm,
              eda: latestTelemetry.avg_eda_us,
              temp: latestTelemetry.avg_temp_c,
              stressPrediction: latestTelemetry.stress_prediction,
              recordedAt: latestTelemetry.recorded_at,
            }
          : null,
        statusBadge: badge,
        isStale,
        priority,
      };
    });

    // Urutkan Anomali paling atas sesuai Wireframe Aturan P02
    formattedList.sort((a, b) => a.priority - b.priority);

    // Ambil total staff
    const { count: totalStaff } = await supabase
      .from("posko_staff")
      .select("*", { count: "exact", head: true });

    return res.json({
      success: true,
      stats: {
        ...counts,
        totalStaff: totalStaff || 0,
      },
      data: formattedList,
    });
  } catch (err) {
    console.error("Dashboard error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
