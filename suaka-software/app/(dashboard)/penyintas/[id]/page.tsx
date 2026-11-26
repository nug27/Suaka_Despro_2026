"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BatteryCharging, ShieldCheck } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { ConfirmationModal } from "@/src/components/ui/confirmation-modal";
import { StatusBadge } from "@/src/components/ui/status-badge";
import { TelemetryFilters } from "@/src/components/features/penyintas/telemetry-filters";
import { TelemetryTable } from "@/src/components/features/penyintas/table-telemetry";
import { GrafikHrEda } from "@/src/components/features/penyintas/grafik-hr-eda";
import { PhysiologicalCharts } from "@/src/components/features/penyintas/physiological-charts";
import { getDeviceStatus, getPhysiologicalStatus } from "@/src/data/dashboard-mock-data";
import { apiRequest } from "@/src/lib/api";
import type { SurvivorDetail } from "@/src/lib/survivor";

const relationLabels: Record<string, string> = { orang_tua: "Orang Tua", saudara_kandung: "Saudara Kandung", kerabat: "Kerabat", teman: "Teman", lainnya: "Lainnya" };
const numberValue = (value: number | string | null) => value == null || !Number.isFinite(Number(value)) ? null : Number(value);
const clock = (value: string) => new Date(value).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" });

function formatLastConnected(lastSyncAt: string | null) {
  if (!lastSyncAt || !Number.isFinite(Date.parse(lastSyncAt))) return { time: "Belum tersedia", relative: "" };
  const date = new Date(lastSyncAt);
  const age = Math.max(
    0,
    Math.round((Date.now() - date.getTime()) / 60000),
  );
  const relative =
    age < 60 ? `${age} menit lalu` : `${Math.floor(age / 60)} jam lalu`;
  return {
    time: clock(lastSyncAt),
    relative,
  };
}

export default function PenyintasDetailPage() {
  const params = useParams<{ id: string }>();
  const [detail, setDetail] = useState<SurvivorDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [observedAt, setObservedAt] = useState(0);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [hrRange, setHrRange] = useState<"1 Jam" | "6 Jam" | "24 Jam">(
    "24 Jam",
  );
  const [edaRange, setEdaRange] = useState<"1 Jam" | "6 Jam" | "24 Jam">(
    "24 Jam",
  );
  const [temperatureRange, setTemperatureRange] = useState<
    "1 Jam" | "6 Jam" | "24 Jam"
  >("24 Jam");
  const [telemetryRange, setTelemetryRange] = useState<
    "1 Jam" | "6 Jam" | "24 Jam"
  >("24 Jam");
  const [physiologicalFilter, setPhysiologicalFilter] = useState("all");
  const [hapticFilter, setHapticFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [correlationRange, setCorrelationRange] = useState<
    "1 Jam" | "6 Jam" | "24 Jam"
  >("24 Jam");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setDetail(null);
    const load = () => apiRequest(`/survivors/${encodeURIComponent(params.id)}`, { signal: controller.signal, cache: "no-store" })
      .then((result) => {
        if (!result?.success || !result.data?.profile || !Array.isArray(result.data.telemetryHistory) || !Array.isArray(result.data.hapticEvents)) throw new Error("Data detail penyintas tidak lengkap.");
        if (!controller.signal.aborted) { setDetail(result.data); setObservedAt(Date.now()); setError(""); }
      })
      .catch((err) => { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Gagal memuat penyintas."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    void load();
    const timer = window.setInterval(() => { void load(); }, 30000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [params.id]);

  const rows = useMemo(() => (detail?.telemetryHistory ?? []).map((row) => ({
    id: row.id, recordedAt: row.recorded_at,
    avgHrBpm: numberValue(row.avg_hr_bpm), avgEdaUs: numberValue(row.avg_eda_us), avgTempC: numberValue(row.avg_temp_c),
    stressPrediction: row.stress_prediction,
    haptic: detail?.hapticEvents.find((event) => event.telemetry_log_id === row.id),
  })).sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt)), [detail]);
  const inRange = (recordedAt: string, range: "1 Jam" | "6 Jam" | "24 Jam") => {
    const age = observedAt - Date.parse(recordedAt);
    return age >= 0 && age <= (range === "1 Jam" ? 1 : range === "6 Jam" ? 6 : 24) * 3600000;
  };
  const filteredRows = rows.filter((row) => {
    const status = row.stressPrediction === null ? "No Data" : row.stressPrediction === 1 ? "Stress" : "Normal";
    return inRange(row.recordedAt, telemetryRange) && (physiologicalFilter === "all" || physiologicalFilter === status) && (hapticFilter === "all" || (hapticFilter === "occurred" ? Boolean(row.haptic) : !row.haptic));
  });
  const telemetryPageSize = 5;
  const totalPages = Math.max(
    1,
    Math.ceil(filteredRows.length / telemetryPageSize),
  );
  const safePage = Math.min(currentPage, totalPages);
  const visibleTelemetryRows = filteredRows.slice(
    (safePage - 1) * telemetryPageSize,
    safePage * telemetryPageSize,
  );
  const chartValues = (key: "avgHrBpm" | "avgEdaUs" | "avgTempC", range: "1 Jam" | "6 Jam" | "24 Jam") => rows.filter((row) => row[key] !== null && inRange(row.recordedAt, range)).reverse().map((row) => ({ timestamp: clock(row.recordedAt), value: row[key]! }));
  const telemetry = { hr: chartValues("avgHrBpm", hrRange), eda: chartValues("avgEdaUs", edaRange), temperature: chartValues("avgTempC", temperatureRange) };
  const hapticMarkerTimes = (detail?.hapticEvents ?? []).map((event) => clock(event.triggered_at));
  const correlationValues = rows.filter((row) => row.avgHrBpm !== null && row.avgEdaUs !== null && inRange(row.recordedAt, correlationRange)).reverse().map((row) => ({ timestamp: clock(row.recordedAt), hr: row.avgHrBpm!, eda: row.avgEdaUs! }));

  if (loading) return <p role="status">Memuat detail penyintas...</p>;
  if (error || !detail) return <div role="alert"><p>{error || "Penyintas tidak ditemukan."}</p><Link href="/penyintas">Kembali ke Penyintas</Link></div>;
  const profile = detail.profile;
  const survivor = { id: profile.id, name: profile.full_name, posko: profile.posko?.camp_id || profile.camp_location || "-" };
  const deviceState = detail.device?.is_online ? detail.device.current_status : "offline";
  const deviceStatus = getDeviceStatus(deviceState);
  const lastConnected = formatLastConnected(detail.device?.last_sync ?? null);
  const latest = rows[0];
  const physiologicalStatus = getPhysiologicalStatus({ id: profile.id, name: profile.full_name, posko: survivor.posko, deviceSystemStatus: deviceState, lastSyncAt: detail.device?.last_sync ?? null, telemetryRecordedAt: latest?.recordedAt ?? null, stressPrediction: latest?.stressPrediction ?? null }, observedAt);
  const hasTelemetry = rows.some((row) => row.avgHrBpm !== null || row.avgEdaUs !== null || row.avgTempC !== null);
  const hapticCount = detail.hapticEventCount24h;
  const profileFields = [
    { label: "Jenis Kelamin", value: profile.gender === "L" ? "Laki-laki" : profile.gender === "P" ? "Perempuan" : "-" },
    { label: "Tanggal Lahir", value: profile.date_of_birth ? new Date(profile.date_of_birth).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "long", year: "numeric" }) : "-" },
    { label: "Alamat Tinggal Saat Ini", value: profile.current_address || "-" },
    { label: "Nakes Terkait", value: profile.posko_staff?.full_name || "-" },
  ];
  const emergencyContactFields = [
    { label: "Nama", value: profile.emergency_contact_name || "-" },
    { label: "Nomor Telepon", value: profile.emergency_contact_phone || "-" },
    { label: "Hubungan", value: relationLabels[profile.emergency_contact_relation || ""] || "-" },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-[#EAECF0] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/penyintas"
            className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-[#7A7A7A] hover:text-[#1D2939]"
          >
            <ArrowLeft className="h-4 w-4" /> Kembali ke Penyintas
          </Link>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7A7A7A]">
            Detail Penyintas
          </p>
          <h1 className="font-display text-3xl font-bold tracking-[-0.02em] text-suaka-text-main">
            {survivor.name}
          </h1>
          <p className="mt-1 break-all text-sm text-[#7A7A7A]">
            ID Penyintas {survivor.id}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Link href={`/penyintas/${survivor.id}/edit`}>
            <Button className="w-full sm:w-auto">Edit Penyintas</Button>
          </Link>
          <Button
            variant="outline"
            className="w-full border-[#E53835] text-[#E53835] hover:border-[#ce2e2b] hover:bg-[#FFF5F5] hover:text-[#ce2e2b] sm:w-auto"
            onClick={() => setDeleteOpen(true)}
          >
            Hapus Penyintas
          </Button>
        </div>
      </header>

      <section className="grid gap-6 xl:grid-cols-3">
        <section className="rounded-xl border border-[#EAECF0] bg-white p-5">
          <h2 className="mb-5 font-display text-lg font-semibold text-[#1D2939]">
            Profil Penyintas
          </h2>
          <div className="grid gap-5 grid-cols-2 ">
            {[...profileFields, { label: "Posko", value: survivor.posko }].map(
              (field) => (
                <div key={field.label}>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7A7A7A]">
                    {field.label}
                  </p>
                  <p className="mt-1 text-sm text-[#1D2939]">{field.value}</p>
                </div>
              ),
            )}
          </div>
        </section>
        <section className="rounded-xl border border-[#EAECF0] bg-white p-5">
          <h2 className="mb-5 font-display text-lg font-semibold text-[#1D2939]">
            Kontak Darurat
          </h2>
          <div className="space-y-5 grid-cols-2">
            {emergencyContactFields.map((field) => (
              <div key={field.label}>
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7A7A7A]">
                  {field.label}
                </p>
                <p className="mt-1 text-sm text-[#1D2939]">{field.value}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-xl border border-[#EAECF0] bg-white p-5">
          <h2 className="mb-5 font-display text-lg font-semibold text-[#1D2939]">
            Kondisi Perangkat
          </h2>
          <div className="grid gap-5 grid-cols-2 pb-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7A7A7A]">
                Status Perangkat
              </p>
              <StatusBadge status={deviceStatus} className="mt-2" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7A7A7A]">
                Status Fisiologis
              </p>
              <StatusBadge status={physiologicalStatus} className="mt-2" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7A7A7A]">
                Terakhir Terhubung
              </p>
              <p className="mt-2 text-sm font-medium text-[#1D2939]">
                {lastConnected.time}
              </p>
              {lastConnected.relative && (
                <p className="text-xs text-[#7A7A7A]">
                  {lastConnected.relative}
                </p>
              )}
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7A7A7A]">
                Haptic Events (24 jam)
              </p>
              <p className="mt-2 text-sm font-medium text-[#1D2939]">
                {hapticCount} kali
              </p>
            </div>
          </div>

          <div className="border-t border-[#EAECF0] pt-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7A7A7A]">
                <BatteryCharging className="h-4 w-4 text-[#4CAF4F]" /> Battery
              </span>
              <span className="text-sm font-medium text-[#1D2939]">{detail.device?.battery_percentage == null ? "Belum tersedia" : `${detail.device.battery_percentage}%`}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#EAECF0]">
              <div
                className="h-full rounded-full bg-[#4CAF4F]"
                style={{ width: `${detail.device?.battery_percentage ?? 0}%` }}
              />
            </div>
          </div>

          {physiologicalStatus === "No Data" && (
            <div className="mt-5 flex items-start gap-3 border-t border-[#EAECF0] pt-4 text-sm text-[#7A7A7A]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#98A2B3]" />
              <p>
                <span className="font-semibold text-[#1D2939]">No Data.</span>{" "}
                Belum ada telemetry dalam 30 menit terakhir.
                {deviceStatus === "Tidak Aktif" &&
                  " Perangkat tidak aktif; data fisiologis terakhir tidak dianggap sebagai telemetry terbaru."}
              </p>
            </div>
          )}
        </section>
      </section>

      <section>
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#1D2939]">
              Data Fisiologis
            </h2>
            <p className="mt-1 text-sm text-[#7A7A7A]">
              Telemetry dari perangkat wearable
            </p>
          </div>
        </div>
        <PhysiologicalCharts
          hasTelemetry={hasTelemetry}
          hr={telemetry.hr}
          eda={telemetry.eda}
          temperature={telemetry.temperature}
          hapticTimestamps={hapticMarkerTimes}
          hrRange={hrRange}
          edaRange={edaRange}
          temperatureRange={temperatureRange}
          onHrRangeChange={setHrRange}
          onEdaRangeChange={setEdaRange}
          onTemperatureRangeChange={setTemperatureRange}
        />
      </section>

      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,0.8fr)]">
        <section className="min-w-0 overflow-hidden rounded-xl border border-[#EAECF0] bg-white">
          <div className="border-b border-suaka-border px-4 py-4 sm:px-5">
            <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold text-[#1D2939]">
                  Riwayat Telemetri
                </h2>
                <p className="mt-1 text-sm text-[#7A7A7A]">
                  Data fisiologis yang diterima dari perangkat wearable.
                </p>
              </div>
              <TelemetryFilters
                range={telemetryRange}
                physiologicalStatus={physiologicalFilter}
                haptic={hapticFilter}
                onRangeChange={(value) => {
                  setTelemetryRange(value);
                  setCurrentPage(1);
                }}
                onPhysiologicalStatusChange={(value) => {
                  setPhysiologicalFilter(value);
                  setCurrentPage(1);
                }}
                onHapticChange={(value) => {
                  setHapticFilter(value);
                  setCurrentPage(1);
                }}
                onReset={() => {
                  setTelemetryRange("24 Jam");
                  setPhysiologicalFilter("all");
                  setHapticFilter("all");
                  setCurrentPage(1);
                }}
              />
            </div>
          </div>
          <TelemetryTable
            rows={visibleTelemetryRows}
            currentPage={safePage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            onPrev={() => setCurrentPage((page) => Math.max(1, page - 1))}
            onNext={() =>
              setCurrentPage((page) => Math.min(totalPages, page + 1))
            }
          />
        </section>
        <GrafikHrEda
          values={correlationValues}
          hapticTimes={hapticMarkerTimes}
          range={correlationRange}
          onRangeChange={setCorrelationRange}
        />
      </div>

      <ConfirmationModal
        open={deleteOpen}
        title="Hapus Penyintas?"
        description={`Apakah Anda yakin ingin menghapus ${survivor.name}? Data penyintas yang dihapus tidak dapat dikembalikan.`}
        confirmLabel="Hapus"
        variant="danger"
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => setDeleteOpen(false)}
      />
    </div>
  );
}
