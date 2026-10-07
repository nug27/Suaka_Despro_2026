"use client";

import { useEffect, useState } from "react";
import mqtt, { type MqttClient } from "mqtt";

type TelemetryPayload = {
  avg_hr_bpm?: number;
  avg_eda_us?: number;
  avg_temp_c?: number;
  stress_prediction?: 0 | 1 | null;
  recorded_at_ms?: number;
  status?: string;
};

type DevicePayload = {
  current_status?: string;
  battery_percent?: number;
  is_online?: boolean;
  last_sync_ms?: number;
  haptic_events_24h?: number;
};

type ProfilePayload = {
  name?: string;
  survivor_id?: string;
  posko_name?: string;
  assigned_staff_name?: string;
};

type LiveState = {
  telemetry: TelemetryPayload | null;
  device: DevicePayload | null;
  profile: ProfilePayload | null;
  connected: boolean;
  error: string | null;
  receivedAt: number | null;
};

const defaultState: LiveState = {
  telemetry: null,
  device: null,
  profile: null,
  connected: false,
  error: null,
  receivedAt: null,
};

const brokerUrl = process.env.NEXT_PUBLIC_MQTT_WS_URL ?? "wss://broker.emqx.io:8084/mqtt";
const topicRoot = process.env.NEXT_PUBLIC_MQTT_TOPIC_ROOT ?? "wokwi/project/esp32-suaka-demo";

function useLiveTelemetry() {
  const [state, setState] = useState<LiveState>(defaultState);

  useEffect(() => {
    let client: MqttClient | undefined;
    try {
      client = mqtt.connect(brokerUrl, {
        clientId: `suaka-web-${Math.random().toString(16).slice(2)}`,
        clean: true,
        connectTimeout: 10_000,
        reconnectPeriod: 5_000,
      });

      client.on("connect", () => {
        setState((current) => ({ ...current, connected: true, error: null }));
        client?.subscribe(`${topicRoot}/#`);
      });
      client.on("reconnect", () => setState((current) => ({ ...current, connected: false })));
      client.on("close", () => setState((current) => ({ ...current, connected: false })));
      client.on("error", (error) => setState((current) => ({ ...current, error: error.message })));
      client.on("message", (topic, message) => {
        try {
          const payload = JSON.parse(message.toString()) as Record<string, unknown>;
          setState((current) => {
            const next = { ...current, receivedAt: Date.now(), error: null };
            if (topic.endsWith("/telemetry")) next.telemetry = payload as TelemetryPayload;
            if (topic.endsWith("/device/status")) next.device = payload as DevicePayload;
            if (topic.endsWith("/survivor/profile")) next.profile = payload as ProfilePayload;
            return next;
          });
        } catch {
          setState((current) => ({ ...current, error: "Payload MQTT bukan JSON yang valid." }));
        }
      });
    } catch (error) {
      setState((current) => ({ ...current, error: error instanceof Error ? error.message : "MQTT gagal dimulai." }));
    }

    return () => client?.end(true);
  }, []);

  return state;
}

function formatTime(timestamp: number | undefined) {
  return timestamp ? new Date(timestamp).toLocaleTimeString("id-ID") : "menunggu data";
}

export function LiveDashboard() {
  const { telemetry, device, profile, connected, error, receivedAt } = useLiveTelemetry();
  const status = device?.current_status ?? telemetry?.status ?? "offline";
  const isOffline = device?.is_online === false || status === "offline";
  const isAnomaly = telemetry?.stress_prediction === 1 && status === "running";
  const statusLabel = isOffline ? "Offline" : status === "calibrating" ? "Kalibrasi" : status === "error_contact" ? "Kontak bermasalah" : isAnomaly ? "Anomali" : "Normal";
  const value = (number: number | undefined, suffix = "") => number === undefined ? "-" : `${number}${suffix}`;

  return <>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#dff5fa] px-3 py-2 text-xs">
      <span className={connected ? "font-bold text-[var(--mint)]" : "font-bold text-[var(--amber)]"}>● {connected ? "MQTT terhubung" : "Menghubungkan MQTT..."}</span>
      <span className="font-mono text-[10px] text-[var(--muted)]">{topicRoot} · {receivedAt ? `update ${formatTime(receivedAt)}` : "belum menerima telemetry"}</span>
    </div>
    {error && <div className="mb-4 rounded-lg bg-[#ffe0dc] px-3 py-2 text-xs text-[var(--red)]">{error}</div>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <LiveMetric label="Penyintas" value={profile?.name ?? "Menunggu profil"} detail={profile?.posko_name ?? "Profil dikirim sebagai retained MQTT"} />
      <LiveMetric label="Status perangkat" value={statusLabel} detail={`Baterai ${value(device?.battery_percent, "%")}`} tone={isAnomaly || isOffline ? "red" : "green"} />
      <LiveMetric label="Denyut jantung" value={value(telemetry?.avg_hr_bpm, " BPM")} detail={`Rekaman ${formatTime(telemetry?.recorded_at_ms)}`} tone={isAnomaly ? "red" : "teal"} />
      <LiveMetric label="Konduktansi kulit" value={value(telemetry?.avg_eda_us, " µS")} detail="avg_eda_us" tone={isAnomaly ? "red" : "teal"} />
      <LiveMetric label="Suhu kulit" value={value(telemetry?.avg_temp_c, " °C")} detail="avg_temp_c" tone="green" />
      <LiveMetric label="Haptic 24 jam" value={value(device?.haptic_events_24h)} detail={`Sinkron ${formatTime(device?.last_sync_ms)}`} />
    </div>
    <section className="my-4 rounded-xl border border-white bg-white p-4 shadow-[5px_7px_15px_rgba(22,71,74,0.08)]">
      <h3 className="text-lg font-bold">Data Telemetry Live</h3>
      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div className="rounded-lg bg-[#dff5fa] px-3 py-3">Prediksi stres: <strong>{telemetry?.stress_prediction === null || telemetry?.stress_prediction === undefined ? "Belum tersedia" : telemetry.stress_prediction ? "Anomali" : "Normal"}</strong></div>
        <div className="rounded-lg bg-[#dff5fa] px-3 py-3">Nakes terkait: <strong>{profile?.assigned_staff_name ?? "-"}</strong></div>
      </div>
    </section>
  </>;
}

function LiveMetric({ label, value, detail, tone = "teal" }: { label: string; value: string; detail: string; tone?: "teal" | "green" | "red" }) {
  const colors = { teal: "text-[var(--teal)] bg-[#d4eff4]", green: "text-[var(--mint)] bg-[#c8f4df]", red: "text-[var(--red)] bg-[#ffe0dc]" };
  return <article className="rounded-xl border border-white bg-white p-4 shadow-[5px_7px_15px_rgba(22,71,74,0.08)]"><p className="text-[10px] font-bold uppercase tracking-wide text-[var(--muted)]">{label}</p><strong className={`my-3 block rounded-lg px-3 py-2 font-mono text-xl ${colors[tone]}`}>{value}</strong><small className="text-[11px] text-[var(--muted)]">{detail}</small></article>;
}