export type StressStatus = "normal" | "elevated" | "acute" | "offline";

export type TelemetryMetric = {
  label: string;
  value: string;
  unit?: string;
  trend?: string;
  tone?: "primary" | "success" | "warning" | "danger" | "muted";
};

export type Subject = {
  id: string;
  name: string;
  initials: string;
  deviceId: string;
  status: StressStatus;
  statusLabel: string;
  detectedAt: string;
  metrics: TelemetryMetric[];
  note: string;
};

export type DashboardSnapshot = {
  updatedAt: string;
  scope: string;
  subjects: Subject[];
  summary: {
    connected: number;
    online: number;
    acute: number;
    attention: number;
  };
};
