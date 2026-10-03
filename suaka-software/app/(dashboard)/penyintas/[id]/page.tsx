"use client";

import { useState } from "react";
import {
  BatteryCharging,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { StatusBadge } from "@/src/components/ui/status-badge";
import { Button } from "@/src/components/ui/button";
import { SensorChartCard } from "@/src/components/features/penyintas/SensorChartCard";

const profileFields = [
  { label: "Nama Lengkap", value: "Rina Sari" },
  { label: "Jenis Kelamin", value: "Perempuan" },
  { label: "Tanggal Lahir", value: "19 Mei 1990" },
  {
    label: "Alamat Tinggal Saat Ini",
    value: "Jl. Merpati No. 12, Kota Bandung",
  },
  { label: "Posko", value: "Posko Utara" },
  { label: "Nakes Terkait", value: "Dr. Ayu Saputra" },
];

const emergencyContactFields = [
  { label: "Nama", value: "Budi Hartono" },
  { label: "Nomor Telepon", value: "+62 812-3456-7890" },
  { label: "Hubungan", value: "Saudara" },
];

const deviceMetrics = [
  { label: "Status Perangkat", value: "Aktif", tone: "Aktif" },
  { label: "Status Prediksi", value: "Stress", tone: "Stress" },
  {
    label: "Haptic Events (24 jam terakhir)",
    value: "5 kali",
    tone: "neutral",
  },
  { label: "Last Sync", value: "2 menit lalu", tone: "neutral" },
];

const hapticHistoryRows = [
  { timestamp: "12/10/2026 14:30", hrAvg: 82, edaAvg: 54, tempAvg: 36.5 },
  { timestamp: "12/10/2026 11:15", hrAvg: 78, edaAvg: 48, tempAvg: 36.2 },
  { timestamp: "12/10/2026 09:00", hrAvg: 85, edaAvg: 60, tempAvg: 36.8 },
  { timestamp: "11/10/2026 20:45", hrAvg: 80, edaAvg: 51, tempAvg: 36.4 },
  { timestamp: "11/10/2026 16:20", hrAvg: 88, edaAvg: 65, tempAvg: 37.0 },
];

export default function PenyintasDetailPage() {
  // State untuk filter waktu & pilihan metrik grafik di bawah
  const [mainHrRange, setMainHrRange] = useState<"1 Jam" | "6 Jam" | "24 Jam">(
    "24 Jam",
  );
  const [mainEdaRange, setMainEdaRange] = useState<
    "1 Jam" | "6 Jam" | "24 Jam"
  >("24 Jam");

  const [bottomMetric, setBottomMetric] = useState<"HR" | "EDA" | "Suhu">(
    "Suhu",
  );
  const [bottomTimeRange, setBottomTimeRange] = useState<
    "1 Jam" | "6 Jam" | "24 Jam"
  >("24 Jam");

  const [currentPage, setCurrentPage] = useState(1);

  // Dummy Data untuk Chart Utama (Tanpa Suhu)
  const hrData = [
    { timestamp: "00:00", value: 52 },
    { timestamp: "04:00", value: 60 },
    { timestamp: "08:00", value: 58 },
    { timestamp: "12:00", value: 70 },
    { timestamp: "16:00", value: 76 },
    { timestamp: "20:00", value: 82 },
    { timestamp: "24:00", value: 68 },
  ];

  const edaData = [
    { timestamp: "00:00", value: 26 },
    { timestamp: "04:00", value: 38 },
    { timestamp: "08:00", value: 32 },
    { timestamp: "12:00", value: 46 },
    { timestamp: "16:00", value: 52 },
    { timestamp: "20:00", value: 60 },
    { timestamp: "24:00", value: 50 },
  ];

  const tempData = [
    { timestamp: "00:00", value: 36 },
    { timestamp: "04:00", value: 37 },
    { timestamp: "08:00", value: 36.5 },
    { timestamp: "12:00", value: 38 },
    { timestamp: "16:00", value: 37.5 },
    { timestamp: "20:00", value: 38.2 },
    { timestamp: "24:00", value: 36.8 },
  ];

  const hapticTriggerTimestamps = ["12:00", "20:00"];

  // Helper untuk menentukan data chart di bagian bawah berdasarkan checkbox/pilihan metrik
  const getBottomChartData = () => {
    if (bottomMetric === "HR")
      return { title: "Riwayat Heart Rate (bpm)", unit: "bpm", values: hrData };
    if (bottomMetric === "EDA")
      return { title: "Riwayat EDA (μS)", unit: "μS", values: edaData };
    return { title: "Riwayat Suhu (°C)", unit: "°C", values: tempData };
  };

  const bottomChartInfo = getBottomChartData();

  return (
    <div className="flex min-h-screen flex-col gap-6 bg-[#F5F7FA] px-8 py-8">
      <h1 className="text-4xl font-bold text-[#1D2939]">Detail Penyintas</h1>

      {/* Bagian 1: 3 Kotak Sebaris */}
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr_1fr] w-full items-start">
        <section className="rounded-xl border border-[#D0D5DC] bg-white p-6 flex flex-col h-full shadow-sm">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-[#1D2939]">
              Profil Penyintas
            </h2>
            <Button variant="primary">Edit Data</Button>
          </div>
          <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
            {profileFields.map((field) => (
              <div key={field.label} className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#7A7A7A]">
                  {field.label}
                </p>
                <p className="text-base font-normal text-[#1D293D]">
                  {field.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-[#D0D5DC] bg-white p-6 flex flex-col h-full shadow-sm">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#1D2939]">
              Kontak Darurat
            </h2>
          </div>
          <div className="grid gap-x-8 gap-y-6">
            {emergencyContactFields.map((field) => (
              <div key={field.label} className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#7A7A7A]">
                  {field.label}
                </p>
                <p className="text-base font-normal text-[#1D293D]">
                  {field.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-[#D0D5DC] bg-white p-6 flex flex-col h-full shadow-sm">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#1D2939]">
              Kondisi Alat
            </h2>
            <ShieldCheck className="h-5 w-5 text-[#4CAF4F]" />
          </div>
          <div className="space-y-5">
            {deviceMetrics.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-4"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#7A7A7A]">
                  {item.label}
                </p>
                {item.tone === "Aktif" ? (
                  <StatusBadge status={item.value} />
                ) : item.tone === "Stress" ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                    {item.value}
                  </span>
                ) : (
                  <span className="text-sm font-medium text-[#1D2939]">
                    {item.value}
                  </span>
                )}
              </div>
            ))}

            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[#1D2939]">
                  <BatteryCharging className="h-4 w-4 text-[#34C759]" />
                  <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#7A7A7A]">
                    Baterai
                  </span>
                </div>
                <span className="text-sm font-medium text-[#1D2939]">78%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAECF0]">
                <div
                  className="h-full rounded-full bg-[#34C759]"
                  style={{ width: "78%" }}
                />
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Bagian 2: 2 Chart Sensor Utama (Heart Rate & EDA) */}
      <section className="grid gap-6 xl:grid-cols-2">
        <SensorChartCard
          title="Riwayat Heart Rate"
          unit="bpm"
          values={hrData}
          hapticTimestamps={hapticTriggerTimestamps}
          activeTimeRange={mainHrRange}
          onTimeRangeChange={setMainHrRange}
        />
        <SensorChartCard
          title="Riwayat EDA"
          unit="μS"
          values={edaData}
          hapticTimestamps={hapticTriggerTimestamps}
          activeTimeRange={mainEdaRange}
          onTimeRangeChange={setMainEdaRange}
        />
      </section>

      {/* Bagian 3: Tabel Riwayat Haptic Grounding Cue & Chart Sampingnya */}
      <section className="mt-4 flex flex-col gap-4">
        <h2 className="text-2xl font-bold text-[#1D2939]">
          Riwayat Haptic Grounding Cue
        </h2>

        <div className="grid gap-6 xl:grid-cols-2 items-start">
          {/* Tabel Log Telemetry */}
          <div className="rounded-xl border border-[#D0D5DC] bg-white p-5 shadow-sm flex flex-col justify-between">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EAECF0] text-xs font-semibold text-[#7A7A7A] uppercase tracking-wider">
                    <th className="py-3 px-4">Waktu Pemicu</th>
                    <th className="py-3 px-4 text-center">HR (bpm)</th>
                    <th className="py-3 px-4 text-center">EDA (μS)</th>
                    <th className="py-3 px-4 text-center">Suhu (°C)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECF0]">
                  {hapticHistoryRows.map((row, idx) => (
                    <tr
                      key={idx}
                      className="text-sm text-[#1D2939] hover:bg-gray-50"
                    >
                      <td className="py-3 px-4 font-medium">{row.timestamp}</td>
                      <td className="py-3 px-4 text-center">{row.hrAvg}</td>
                      <td className="py-3 px-4 text-center">{row.edaAvg}</td>
                      <td className="py-3 px-4 text-center">{row.tempAvg}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#EAECF0] pt-4 text-sm text-[#7A7A7A]">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                className="flex items-center gap-1 rounded-lg border border-[#D0D5DC] px-3 py-1.5 text-xs font-medium text-[#1D2939] hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" /> Sebelum
              </button>
              <span>Halaman {currentPage} dari 10</span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => p + 1)}
                className="flex items-center gap-1 rounded-lg border border-[#D0D5DC] px-3 py-1.5 text-xs font-medium text-[#1D2939] hover:bg-gray-50 cursor-pointer"
              >
                Selanjutnya <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Sisi Kanan: Pilihan Checkbox/Tab Metrik + Chart Pendukung dengan Titik Merah Haptic */}
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-6 bg-white border border-[#D0D5DC] p-3 rounded-xl shadow-sm">
              {(["HR", "EDA", "Suhu"] as const).map((metric) => (
                <label
                  key={metric}
                  className="flex items-center gap-2 text-sm font-medium text-[#1D2939] cursor-pointer"
                >
                  <input
                    type="radio"
                    name="bottomMetric"
                    checked={bottomMetric === metric}
                    onChange={() => setBottomMetric(metric)}
                    className="accent-[#4CAF4F]"
                  />
                  {metric === "HR" ? "HR" : metric === "EDA" ? "EDA" : "Suhu"}
                </label>
              ))}
            </div>

            <SensorChartCard
              title={bottomChartInfo.title}
              unit={bottomChartInfo.unit}
              values={bottomChartInfo.values}
              hapticTimestamps={hapticTriggerTimestamps}
              activeTimeRange={bottomTimeRange}
              onTimeRangeChange={setBottomTimeRange}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
