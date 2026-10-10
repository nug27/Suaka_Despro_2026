"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, BatteryCharging, ShieldCheck } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { ConfirmationModal } from "@/src/components/ui/confirmation-modal";
import { StatusBadge } from "@/src/components/ui/status-badge";
import { TelemetryFilters } from "@/src/components/features/penyintas/telemetry-filters";
import { TelemetryTable } from "@/src/components/features/penyintas/table-telemetry";
import { GrafikHrEda } from "@/src/components/features/penyintas/grafik-hr-eda";
import { PhysiologicalCharts } from "@/src/components/features/penyintas/physiological-charts";
import {
  DASHBOARD_MOCK_REFERENCE_TIME,
  dashboardMockSurvivors,
  getDeviceStatus,
} from "@/src/data/dashboard-mock-data";

const profileFields = [
  { label: "Jenis Kelamin", value: "Perempuan" },
  { label: "Tanggal Lahir", value: "19 Mei 1990" },
  {
    label: "Alamat Tinggal Saat Ini",
    value: "Jl. Merpati No. 12, Kota Bandung",
  },
  { label: "Nakes Terkait", value: "Dr. Ayu Saputra" },
];

const emergencyContactFields = [
  { label: "Nama", value: "Budi Hartono" },
  { label: "Nomor Telepon", value: "+62 812-3456-7890" },
  { label: "Hubungan", value: "Saudara" },
];

interface TelemetryLog {
  id: string;
  deviceId: string;
  recordedAt: string;
  avgHrBpm: number;
  avgEdaUs: number;
  avgTempC: number;
  stressPrediction: 0 | 1;
}

interface HapticEvent {
  id: string;
  triggeredAt: string;
  telemetryLogId: string;
}

const telemetryLogs: TelemetryLog[] = [
  {
    id: "log-1933",
    deviceId: "device-1",
    recordedAt: "2026-10-07T19:33:00+07:00",
    avgHrBpm: 84,
    avgEdaUs: 2.8,
    avgTempC: 36.6,
    stressPrediction: 0,
  },
  {
    id: "log-1932",
    deviceId: "device-1",
    recordedAt: "2026-10-07T19:32:00+07:00",
    avgHrBpm: 115,
    avgEdaUs: 7.1,
    avgTempC: 36.8,
    stressPrediction: 1,
  },
  {
    id: "log-1931",
    deviceId: "device-1",
    recordedAt: "2026-10-07T19:31:00+07:00",
    avgHrBpm: 118,
    avgEdaUs: 7.4,
    avgTempC: 36.8,
    stressPrediction: 1,
  },
  {
    id: "log-1930",
    deviceId: "device-1",
    recordedAt: "2026-10-07T19:30:00+07:00",
    avgHrBpm: 82,
    avgEdaUs: 2.4,
    avgTempC: 36.5,
    stressPrediction: 0,
  },
  {
    id: "log-1820",
    deviceId: "device-1",
    recordedAt: "2026-10-07T18:20:00+07:00",
    avgHrBpm: 79,
    avgEdaUs: 2.2,
    avgTempC: 36.4,
    stressPrediction: 0,
  },
  {
    id: "log-1510",
    deviceId: "device-1",
    recordedAt: "2026-10-07T15:10:00+07:00",
    avgHrBpm: 110,
    avgEdaUs: 6.8,
    avgTempC: 36.9,
    stressPrediction: 1,
  },
];

const hapticEvents: HapticEvent[] = [
  {
    id: "haptic-1931",
    triggeredAt: "2026-10-07T19:31:08+07:00",
    telemetryLogId: "log-1931",
  },
  {
    id: "haptic-1510",
    triggeredAt: "2026-10-07T15:10:12+07:00",
    telemetryLogId: "log-1510",
  },
];

const telemetry = {
  hr: [
    { timestamp: "15:10", value: 52 },
    { timestamp: "18:20", value: 60 },
    { timestamp: "19:30", value: 82 },
    { timestamp: "19:31", value: 118 },
    { timestamp: "19:32", value: 115 },
    { timestamp: "19:33", value: 84 },
  ],
  eda: [
    { timestamp: "15:10", value: 3.1 },
    { timestamp: "18:20", value: 2.2 },
    { timestamp: "19:30", value: 2.4 },
    { timestamp: "19:31", value: 7.4 },
    { timestamp: "19:32", value: 7.1 },
    { timestamp: "19:33", value: 2.8 },
  ],
  temperature: [
    { timestamp: "15:10", value: 36.9 },
    { timestamp: "18:20", value: 36.4 },
    { timestamp: "19:30", value: 36.5 },
    { timestamp: "19:31", value: 36.8 },
    { timestamp: "19:32", value: 36.8 },
    { timestamp: "19:33", value: 36.6 },
  ],
};

function formatLastConnected(lastSyncAt: string | null) {
  if (!lastSyncAt) return { time: "Belum tersedia", relative: "" };
  const date = new Date(lastSyncAt);
  const age = Math.max(
    0,
    Math.round((DASHBOARD_MOCK_REFERENCE_TIME - date.getTime()) / 60000),
  );
  const relative =
    age < 60 ? `${age} menit lalu` : `${Math.floor(age / 60)} jam lalu`;
  return {
    time: date.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    }),
    relative,
  };
}

export default function PenyintasDetailPage() {
  const params = useParams<{ id: string }>();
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

  const survivor = useMemo(
    () =>
      dashboardMockSurvivors.find((item) => item.id === params.id) ??
      dashboardMockSurvivors[0],
    [params.id],
  );
  const deviceStatus = getDeviceStatus(survivor.deviceSystemStatus);
  const lastConnected = formatLastConnected(survivor.lastSyncAt);
  const selectedDeviceId =
    survivor.id === "1" ? "device-1" : `device-${survivor.id}`;
  const rows = useMemo(
    () =>
      telemetryLogs
        .filter((row) => row.deviceId === selectedDeviceId)
        .map((row) => ({
          ...row,
          haptic: hapticEvents.find((event) => event.telemetryLogId === row.id),
        })),
    [selectedDeviceId],
  );
  const latestTelemetry = rows[0];
  const physiologicalStatus = latestTelemetry
    ? latestTelemetry.stressPrediction === 1
      ? "Stress"
      : "Normal"
    : "No Data";
  const hasTelemetry = rows.length > 0;
  const filteredRows = useMemo(() => {
    const rangeMinutes =
      telemetryRange === "1 Jam" ? 60 : telemetryRange === "6 Jam" ? 360 : 1440;
    const newest = rows[0] ? new Date(rows[0].recordedAt).getTime() : 0;
    return rows.filter((row) => {
      const status = row.stressPrediction === 1 ? "Stress" : "Normal";
      const inRange =
        newest - new Date(row.recordedAt).getTime() <= rangeMinutes * 60 * 1000;
      return (
        inRange &&
        (physiologicalFilter === "all" || physiologicalFilter === status) &&
        (hapticFilter === "all" ||
          (hapticFilter === "occurred" ? Boolean(row.haptic) : !row.haptic))
      );
    });
  }, [hapticFilter, physiologicalFilter, rows, telemetryRange]);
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
  const hapticMarkerTimes = hapticEvents
    .filter((event) => event.telemetryLogId.startsWith("log-"))
    .map((event) =>
      new Date(event.triggeredAt).toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    );
  const correlationValues = telemetry.hr.map((point, index) => ({
    timestamp: point.timestamp,
    hr: point.value,
    eda: telemetry.eda[index]?.value ?? 0,
  }));
  const hapticCount = hapticEvents.filter((event) =>
    rows.some((row) => row.id === event.telemetryLogId),
  ).length;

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
          <p className="mt-1 text-sm text-[#7A7A7A]">
            {survivor.id === "1"
              ? "ID Penyintas PS-001"
              : `ID Penyintas PS-${survivor.id.padStart(3, "0")}`}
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
              <span className="text-sm font-medium text-[#1D2939]">78%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#EAECF0]">
              <div
                className="h-full rounded-full bg-[#4CAF4F]"
                style={{ width: "78%" }}
              />
            </div>
          </div>

          {!hasTelemetry && (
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
