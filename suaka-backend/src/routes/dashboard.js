import { Router } from "express";
import { query } from "../config/db.js";

import { liveDevicesCte } from "../services/device-presence.js";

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

    let sql = `${liveDevicesCte}
      SELECT 
        s.id,
        s.full_name,
        s.camp_location,
        s.assigned_staff_id,
        s.posko_id,
        CASE 
          WHEN p.id IS NOT NULL THEN json_build_object(
            'id', p.id,
            'camp_id', p.camp_id,
            'camp_address', p.camp_address,
            'hotline', p.hotline
          )
          ELSE NULL 
        END AS posko,
        CASE 
          WHEN d.id IS NOT NULL THEN json_build_object(
            'id', d.id,
            'mac_address', d.mac_address,
            'battery_percentage', d.battery_percentage,
            'current_status', d.current_status,
            'is_online', d.is_online,
            'last_sync', d.last_sync
          )
          ELSE NULL 
        END AS devices
      FROM survivors s
      LEFT JOIN posko p ON s.posko_id = p.id
      LEFT JOIN LATERAL (
        SELECT * FROM live_devices WHERE survivor_id = s.id
        ORDER BY last_sync DESC NULLS LAST, id LIMIT 1
      ) d ON true
      WHERE 1=1
    `;
    const params = [];

    if (posko_id && posko_id !== "all") {
      params.push(posko_id);
      sql += ` AND s.posko_id = $${params.length}`;
    }
    if (staff_id) {
      params.push(staff_id);
      sql += ` AND s.assigned_staff_id = $${params.length}`;
    }

    const { rows: survivors } = await query(sql, params);

    // Ambil log telemetri terbaru untuk setiap device
    const deviceIds = (survivors || [])
      .map((s) => s.devices?.id)
      .filter(Boolean);

    let latestTelemetryByDevice = {};

    if (deviceIds.length > 0) {
      const telemetrySql = `
        SELECT DISTINCT ON (device_id) device_id, avg_hr_bpm, avg_eda_us, avg_temp_c, stress_prediction, recorded_at
        FROM telemetry_logs
        WHERE device_id = ANY($1)
        ORDER BY device_id, recorded_at DESC
      `;
      const { rows: telemetries } = await query(telemetrySql, [deviceIds]);
      for (const t of telemetries) {
        latestTelemetryByDevice[t.device_id] = t;
      }
    }

    // Hitung statistik dan susun baris tabel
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
      const dev = s.devices;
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

    // Count each entity directly, including unpaired devices and empty camps.
    const { rows: summaryRows } = await query(`${liveDevicesCte}
      SELECT
        (SELECT COUNT(*)::int FROM posko_staff) AS "totalStaff",
        (SELECT COUNT(*)::int FROM posko) AS "totalPosko",
        COUNT(*)::int AS "totalDevices",
        COUNT(*) FILTER (WHERE is_online = true AND current_status <> 'offline')::int AS "activeDevices"
      FROM live_devices
    `);
    const summary = summaryRows[0];

    return res.json({
      success: true,
      stats: {
        ...counts,
        ...summary,
        inactiveDevices: summary.totalDevices - summary.activeDevices,
      },
      data: formattedList,
    });
  } catch (err) {
    console.error("Dashboard error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
