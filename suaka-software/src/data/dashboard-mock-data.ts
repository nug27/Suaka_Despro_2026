/**
 * Temporary, frontend-only dashboard data.
 *
 * Keep this file as the single replacement point when the dashboard is wired
 * to Supabase/MQTT data. Presentation components must not contain mock rows.
 */

export const USE_DASHBOARD_MOCK_DATA = true;
/** Stable reference prevents mock data from changing during server/client hydration. */
export const DASHBOARD_MOCK_REFERENCE_TIME = new Date(
  "2026-10-06T14:40:00+07:00",
).getTime();

export type DeviceSystemStatus =
  | "running"
  | "calibrating"
  | "offline"
  | "error_contact";

export type DeviceStatus = "Aktif" | "Tidak Aktif";
export type PhysiologicalStatus = "Normal" | "Stress" | "No Data";

export interface DashboardSurvivor {
  id: string;
  name: string;
  posko: string;
  /** Raw system state; do not render this value directly on the dashboard. */
  deviceSystemStatus: DeviceSystemStatus;
  /** Last device communication / physiological telemetry timestamp. */
  lastSyncAt: string | null;
  telemetryRecordedAt?: string | null;
  /** 0 is Normal, 1 is Stress, null means no valid inference is available. */
  stressPrediction: 0 | 1 | null;
}

const minutesAgo = (minutes: number) =>
  new Date(DASHBOARD_MOCK_REFERENCE_TIME - minutes * 60 * 1000).toISOString();

const hoursAgo = (hours: number) => minutesAgo(hours * 60);

/** A realistic, deliberately varied set for dashboard interaction reviews. */
export const dashboardMockSurvivors: DashboardSurvivor[] = [
  {
    id: "1",
    name: "Rina Sari",
    posko: "Posko Utara",
    deviceSystemStatus: "running",
    lastSyncAt: minutesAgo(5),
    stressPrediction: 0,
  },
  {
    id: "2",
    name: "Budi Hartono",
    posko: "Posko Selatan",
    deviceSystemStatus: "running",
    lastSyncAt: minutesAgo(8),
    stressPrediction: 1,
  },
  {
    id: "3",
    name: "Nina Pratiwi",
    posko: "Posko Tengah",
    deviceSystemStatus: "running",
    lastSyncAt: minutesAgo(45),
    stressPrediction: 0,
  },
  {
    id: "4",
    name: "Agus Setiawan",
    posko: "Posko Barat",
    deviceSystemStatus: "offline",
    lastSyncAt: minutesAgo(12),
    stressPrediction: 0,
  },
  {
    id: "5",
    name: "Siti Nurhaliza",
    posko: "Posko Timur",
    deviceSystemStatus: "offline",
    lastSyncAt: minutesAgo(90),
    stressPrediction: 1,
  },
  {
    id: "6",
    name: "Joko Prasetyo",
    posko: "Posko Utara",
    deviceSystemStatus: "calibrating",
    lastSyncAt: minutesAgo(3),
    stressPrediction: null,
  },
  {
    id: "7",
    name: "Dewi Lestari",
    posko: "Posko Selatan",
    deviceSystemStatus: "error_contact",
    lastSyncAt: minutesAgo(18),
    stressPrediction: 1,
  },
  {
    id: "8",
    name: "Arif Maulana",
    posko: "Posko Tengah",
    deviceSystemStatus: "running",
    lastSyncAt: minutesAgo(20),
    stressPrediction: 0,
  },
  {
    id: "9",
    name: "Maya Putri",
    posko: "Posko Barat",
    deviceSystemStatus: "running",
    lastSyncAt: minutesAgo(28),
    stressPrediction: 1,
  },
  {
    id: "10",
    name: "Fajar Ramadhan",
    posko: "Posko Timur",
    deviceSystemStatus: "offline",
    lastSyncAt: minutesAgo(25),
    stressPrediction: 0,
  },
  {
    id: "11",
    name: "Lestari Wati",
    posko: "Posko Utara",
    deviceSystemStatus: "running",
    lastSyncAt: hoursAgo(25),
    stressPrediction: 0,
  },
  {
    id: "12",
    name: "Hendra Gunawan",
    posko: "Posko Selatan",
    deviceSystemStatus: "error_contact",
    lastSyncAt: null,
    stressPrediction: null,
  },
  {
    id: "13",
    name: "Putri Ayuning",
    posko: "Posko Tengah",
    deviceSystemStatus: "running",
    lastSyncAt: minutesAgo(14),
    stressPrediction: 0,
  },
  {
    id: "14",
    name: "Rizky Pratama",
    posko: "Posko Barat",
    deviceSystemStatus: "offline",
    lastSyncAt: minutesAgo(31),
    stressPrediction: 1,
  },
  {
    id: "15",
    name: "Yuni Kartika",
    posko: "Posko Timur",
    deviceSystemStatus: "running",
    lastSyncAt: minutesAgo(59),
    stressPrediction: 1,
  },
];

export const dashboardMockMeta = {
  totalStaff: 18,
};

export function getDeviceStatus(
  systemStatus: DeviceSystemStatus,
): DeviceStatus {
  // Alat dianggap Aktif selama TIDAK offline
  return systemStatus !== "offline" ? "Aktif" : "Tidak Aktif";
}

/** The 30-minute freshness rule is independent from the selected table range. */
export function getPhysiologicalStatus(
  survivor: DashboardSurvivor,
  now = Date.now(),
): PhysiologicalStatus {
  const recordedAt = survivor.telemetryRecordedAt === undefined ? survivor.lastSyncAt : survivor.telemetryRecordedAt;
  if (survivor.deviceSystemStatus !== "running" || !recordedAt || survivor.stressPrediction === null) {
    return "No Data";
  }

  const ageInMinutes = (now - new Date(recordedAt).getTime()) / 60000;
  if (!Number.isFinite(ageInMinutes) || ageInMinutes < 0 || ageInMinutes > 30) {
    return "No Data";
  }

  return survivor.stressPrediction === 1 ? "Stress" : "Normal";
}

export function isWithinDataRange(
  lastSyncAt: string | null,
  range: "all" | "1h" | "24h",
  now = Date.now(),
) {
  if (range === "all") return true;
  if (!lastSyncAt) return false;

  const ageInMilliseconds = now - new Date(lastSyncAt).getTime();
  const rangeInMilliseconds = range === "1h" ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  return ageInMilliseconds >= 0 && ageInMilliseconds <= rangeInMilliseconds;
}
