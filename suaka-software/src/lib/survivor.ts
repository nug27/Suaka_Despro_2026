import type { DeviceSystemStatus } from "@/src/data/dashboard-mock-data";

export interface SurvivorProfile {
  id: string;
  full_name: string;
  gender: "L" | "P" | null;
  date_of_birth: string | null;
  current_address: string | null;
  camp_location: string;
  posko_id: string | null;
  assigned_staff_id: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  emergency_contact_relation: string | null;
  posko: { id: string; camp_id: string } | null;
  posko_staff: { id: string; full_name: string; role: string } | null;
}
export interface SurvivorDetail {
  profile: SurvivorProfile;
  device: { id: string; mac_address: string; battery_percentage: number | null; current_status: DeviceSystemStatus; is_online: boolean; last_sync: string | null } | null;
  telemetryHistory: Array<{ id: string; recorded_at: string; avg_hr_bpm: string | number | null; avg_eda_us: string | number | null; avg_temp_c: string | number | null; stress_prediction: 0 | 1 | null }>;
  hapticEvents: Array<{ id: string; triggered_at: string; telemetry_log_id: string }>;
  hapticEventCount24h: number;
}
