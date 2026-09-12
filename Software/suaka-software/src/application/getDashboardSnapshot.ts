import type { DashboardSnapshot } from "@/src/domain/telemetry";

export function getDashboardSnapshot(): DashboardSnapshot {
  return {
    updatedAt: "10:42:18",
    scope: "Sektor Barat / Barak 3",
    summary: {
      connected: 12,
      online: 9,
      acute: 1,
      attention: 2,
    },
    subjects: [
      {
        id: "USR-004",
        name: "Siti Aminah",
        initials: "SA",
        deviceId: "SK-039",
        status: "acute",
        statusLabel: "Acute stress",
        detectedAt: "10:41:52 WIB",
        metrics: [
          { label: "Detak jantung", value: "112", unit: "BPM", trend: "+22 vs baseline", tone: "danger" },
          { label: "HRV / RMSSD", value: "18", unit: "ms", trend: "-30 ms", tone: "warning" },
          { label: "Suhu kulit", value: "36.4", unit: "C", trend: "-0.4 C", tone: "primary" },
          { label: "Aktivitas", value: "0.18", unit: "g", trend: "Diam 42%", tone: "success" },
        ],
        note: "Intervensi haptic aktif. Perlu tinjauan pendamping.",
      },
      {
        id: "USR-008",
        name: "Budi Raharjo",
        initials: "BR",
        deviceId: "SK-040",
        status: "offline",
        statusLabel: "Offline 12 menit",
        detectedAt: "10:30:00 WIB",
        metrics: [],
        note: "Periksa koneksi perangkat dan sinkronisasi buffer.",
      },
      {
        id: "USR-011",
        name: "Citra Maharani",
        initials: "CM",
        deviceId: "SK-041",
        status: "normal",
        statusLabel: "Normal",
        detectedAt: "10:42:15 WIB",
        metrics: [
          { label: "Detak jantung", value: "76", unit: "BPM", trend: "+2 vs baseline", tone: "success" },
          { label: "HRV / RMSSD", value: "48", unit: "ms", trend: "+6 ms", tone: "success" },
          { label: "Suhu kulit", value: "36.1", unit: "C", trend: "Stabil", tone: "primary" },
          { label: "Aktivitas", value: "0.32", unit: "g", trend: "Ringan", tone: "primary" },
        ],
        note: "Data terakhir diterima 3 detik lalu.",
      },
    ],
  };
}
