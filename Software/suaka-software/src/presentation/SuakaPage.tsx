"use client";

import { useState } from "react";
import Link from "next/link";
import type { PageDefinition } from "@/src/domain/pageCatalog";
import { pageCatalog } from "@/src/domain/pageCatalog";
import { LiveDashboard } from "@/src/presentation/LiveDashboard";

const panel = "rounded-xl border border-white bg-white shadow-[5px_7px_15px_rgba(22,71,74,0.08),-3px_-3px_8px_rgba(255,255,255,0.67)]";
const button = "rounded-lg px-3.5 py-2.5 text-xs font-bold shadow-[3px_4px_9px_#16474a16] transition active:translate-y-px";

export function SuakaPage({ page }: { page: PageDefinition }) {
  if (page.kind === "login") return <LoginPage />;
  return <Shell page={page}><PageBody page={page} /></Shell>;
}

function Shell({ page, children }: { page: PageDefinition; children: React.ReactNode }) {
  const [active, setActive] = useState(page.key);
  const monitoring = pageCatalog.filter((item) => item.group === "monitoring" && item.kind !== "detail");
  const management = pageCatalog.filter((item) => item.group === "management");
  const access = pageCatalog.filter((item) => item.group === "access" && item.kind !== "login");
  return <div className="animate-page-in flex min-h-screen bg-[radial-gradient(circle_at_80%_-20%,#fff_0,var(--paper)_48%)] text-[var(--ink)]">
    <aside className="hidden w-[258px] shrink-0 flex-col gap-4 border-r border-[var(--line)] bg-[#e6f8fc] p-5 lg:flex">
      <a href="/p2" className="flex items-center gap-3 border-b border-[var(--line)] px-2 pb-3.5"><span className="grid size-[38px] place-items-center rounded-[11px] bg-[var(--teal)] text-[22px] font-bold text-white">S</span><span><strong className="block text-lg tracking-[.13em]">SUAKA</strong><small className="block text-[11px] text-[var(--muted)]">DTE FTUI 2026</small></span></a>
      <div className="rounded-lg bg-[#d9f1f6] p-2.5 font-mono text-[10px] text-[var(--mint)]"><span className="animate-soft-pulse mr-1.5 inline-block size-2 rounded-full bg-current" />EDGE AI ACTIVE <span className="float-right text-[var(--muted)]">QoS-1</span></div>
      <NavGroup label="MONITORING" pages={monitoring} active={active} onSelect={setActive} />
      <NavGroup label="MANAJEMEN" pages={management} active={active} onSelect={setActive} />
      <NavGroup label="AKUN" pages={access} active={active} onSelect={setActive} />
      <div className="mt-auto rounded-lg bg-[#d9f1f6] p-2.5 text-[var(--ink)]"><span className="block text-[11px] text-[var(--muted)]">PENYINTAS AKTIF</span><strong className="my-1 block text-xs">Siti A. <small className="font-mono text-[9px]">(K-039)</small></strong><small className="block text-[10px] text-[var(--red)]">Anomali · data terbaru</small></div>
    </aside>
    <main className="min-w-0 flex-1 px-4 sm:px-6 lg:px-[34px]">
      <header className="flex min-h-16 items-center gap-3 border-b border-[var(--line)] lg:min-h-[76px]"><button className="text-xl lg:hidden" aria-label="Buka menu">☰</button><div><span className="font-mono text-[10px] font-bold uppercase tracking-[.12em] text-[var(--muted)]">{page.code} / {page.shortTitle.toUpperCase()}</span><h1 className="mt-1 text-[17px]">Pusat Rehabilitasi Merapi</h1></div><div className="ml-auto flex items-center gap-4"><span className="hidden rounded-full bg-[#d9f1f6] px-3 py-2 font-mono text-[10px] text-[var(--mint)] sm:inline">● MQTT WebSocket</span><span className="text-xl">♢</span><div className="grid size-9 place-items-center rounded-full bg-[var(--teal)] text-[11px] font-bold text-white">AM</div></div></header>
      <div className="animate-fade-up py-6">{children}</div>
      <footer className="flex flex-col gap-2 border-t border-[var(--line)] py-4 text-[10px] text-[var(--muted)] sm:flex-row sm:justify-between"><span>ⓘ Indikasi fisiologis, bukan diagnosis. Perlu tinjauan langsung Nakes.</span><span>Firmware v2.4.1 · ESP32-S3 Node · AES-GCM-256</span></footer>
    </main>
  </div>;
}

function NavGroup({ label, pages, active, onSelect }: { label: string; pages: PageDefinition[]; active: string; onSelect: (key: string) => void }) {
  return <div><p className="mb-1.5 mt-2 text-[10px] font-bold uppercase tracking-[.12em] text-[var(--muted)]">{label}</p><nav className="flex flex-col gap-1">{pages.map((item) => <a href={`/p${item.key.slice(1)}`} className={`flex items-center justify-between rounded-lg px-3 py-2 text-[12px] ${active === item.key ? "bg-[var(--teal)] font-bold text-white" : "text-[#496466] hover:bg-[#d9f1f6]"}`} key={item.key} onClick={() => onSelect(item.key)}>{item.shortTitle}<span className="font-mono text-[9px]">{item.code}</span></a>)}</nav></div>;
}

function PageBody({ page }: { page: PageDefinition }) {
  return <><section className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="font-mono text-[10px] font-bold uppercase tracking-[.12em] text-[var(--muted)]">SUAKA v1.1 · {page.code} · POLICY ENFORCED</p><h2 className="mt-2 max-w-3xl text-[clamp(25px,3vw,36px)] font-bold leading-tight tracking-[-.04em]">{page.title}</h2><p className="mt-2 max-w-3xl text-sm text-[var(--muted)]">{page.description}</p></div><span className="rounded-lg bg-[var(--teal)] px-3 py-2 text-center text-xs font-bold text-white">● Scope aktif</span></section>{renderContent(page)}</>;
}

function renderContent(page: PageDefinition) {
  switch (page.kind) {
    case "dashboard": return <DashboardContent />;
    case "detail": return <SurvivorDetailContent />;
    case "survivors": return <SurvivorManagementContent />;
    case "devices": return <DeviceManagementContent />;
    case "staff": return <StaffManagementContent />;
    case "profile": return <ProfileContent />;
    default: return <DashboardContent />;
  }
}

function Metric({ label, value, detail, tone = "teal" }: { label: string; value: string; detail: string; tone?: "teal" | "green" | "red" | "amber" }) {
  const colors = { teal: "text-[var(--teal)] bg-[#d4eff4]", green: "text-[var(--mint)] bg-[#c8f4df]", red: "text-[var(--red)] bg-[#ffe0dc]", amber: "text-[var(--amber)] bg-[#fff0c9]" };
  return <article className={`${panel} animate-fade-up p-4 transition duration-300 hover:-translate-y-1 hover:shadow-[6px_10px_20px_rgba(22,71,74,0.13)]`}><p className="text-[10px] font-bold uppercase tracking-wide text-[var(--muted)]">{label}</p><strong className={`my-3 block rounded-lg px-3 py-2 font-mono text-2xl ${colors[tone]}`}>{value}</strong><small className="text-[11px] text-[var(--muted)]">{detail}</small></article>;
}

function DashboardContent() {
  return <LiveDashboard />;
  /* return <>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <Metric label="Total Penyintas" value="12" detail="Terdaftar di posko aktif" tone="teal" />
      <Metric label="Anomali" value="2" detail="Indikasi beban kognitif tinggi" tone="red" />
      <Metric label="Normal" value="7" detail="Perangkat berjalan" tone="green" />
      <Metric label="Kalibrasi" value="1" detail="Prediksi belum tersedia" tone="amber" />
      <Metric label="Kontak bermasalah" value="1" detail="Kontak sensor perlu diperiksa" tone="red" />
      <Metric label="Offline" value="1" detail="Last sync 12 menit lalu" tone="amber" />
    </div>
    <div className={`${panel} my-4 flex flex-wrap gap-3 p-4`}><input className="min-w-[220px] flex-1 rounded-lg bg-[#dff5fa] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[var(--teal)]" placeholder="Cari nama kode atau lokasi kamp..." /><select className="rounded-lg bg-[#dff5fa] px-3 py-2.5 text-sm outline-none"><option>Semua status</option><option>Anomali</option><option>Normal</option><option>Kalibrasi</option><option>Offline</option></select><span className="self-center font-mono text-[10px] text-[var(--muted)]">Live sync · 2.1 detik</span></div>
    <DataPage title="Daftar Penyintas" cards={[]} rows={["Siti A. · Kamp Merapi Barat · ANOMALI · Baterai 76% · 10:42:18", "Budi R. · Kamp Merapi Selatan · OFFLINE · Baterai 31% · 10:30:00", "Citra M. · Kamp Merapi Barat · NORMAL · Baterai 92% · 10:42:15", "Dewi K. · Kamp Merapi Utara · KALIBRASI · Baterai 84% · 10:41:57", "Ahmad F. · Kamp Merapi Timur · KONTAK SENSOR BERMASALAH · Baterai 65% · 10:40:02"]} rowHref="/p3" />
  </>; */
}

function SurvivorDetailContent() {
  return <>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Penyintas" value="Siti A." detail="Kode K-039 · Kamp Merapi Barat" /><Metric label="Nakes terkait" value="Ns. Ratna" detail="Posko Barat · read-only" tone="green" /><Metric label="Status perangkat" value="Running" detail="MAC 24:6F:28:9B:A1:02" tone="green" /><Metric label="Sinkron terakhir" value="10:42:18" detail="Data terbaru" tone="teal" /></div>
    <div className={`${panel} my-4 p-4`}><div className="mb-3 flex items-center justify-between"><h3 className="text-lg font-bold">Rekaman Sinyal Penyintas</h3><select className="rounded-lg bg-[#dff5fa] px-3 py-2 text-xs"><option>24 jam</option><option>6 jam</option><option>1 jam</option></select></div><SignalPanel title="HR, EDA, Suhu Kulit & Prediksi Beban" /><p className="text-[11px] text-[var(--muted)]">Periode kalibrasi ditandai khusus dan tidak dihitung sebagai nilai normal. Tooltip memuat waktu rekaman, nilai, dan versi model.</p></div>
    <div className="grid gap-4 lg:grid-cols-2"><DataPage title="Kondisi Alat" cards={[]} rows={["Status: running · Online", "Baterai: 76% · Kontak sensor: baik", "Last sync: 10:42:18 WIB", "Haptic events 24 jam: 6"]} /><DataPage title="Catatan Status" cards={[]} rows={["Anomali terdeteksi pada 10:41:52", "Data terakhir diterima 2 detik lalu", "Indikasi fisiologis, bukan diagnosis", "Perlu tinjauan langsung Nakes"]} /></div>
  </>;
}

function SurvivorManagementContent() {
  return <><div className="flex justify-end"><button className={`${button} bg-[var(--teal)] text-white`}>+ Tambah Penyintas</button></div><DataPage title="Data Penyintas" cards={["Terdaftar", "Dengan perangkat", "Tanpa pasangan"]} rows={["Siti A. · Kamp Merapi Barat · Ns. Ratna · SK-039 · Aktif", "Budi R. · Kamp Merapi Selatan · Ns. Dimas · SK-040 · Aktif", "Citra M. · Kamp Merapi Barat · Ns. Ratna · SK-041 · Aktif", "Dewi K. · Kamp Merapi Utara · Belum ditugaskan · - · Kalibrasi"]} /><DataPage title="Prinsip Data Minimum" cards={[]} rows={["Gunakan kode atau inisial, bukan nama asli.", "Perubahan data Penyintas hanya dapat dilakukan Admin.", "Penugasan Nakes membatasi data yang dapat dilihat."]} /></>;
}

function DeviceManagementContent() {
  return <><div className="flex justify-end"><button className={`${button} bg-[var(--teal)] text-white`}>+ Daftarkan Perangkat</button></div><DataPage title="Daftar Perangkat Wearable" cards={["Online", "Offline", "Kontak bermasalah"]} rows={["SK-039 · Siti A. · Running · Baterai 76% · Online", "SK-040 · Budi R. · Offline · Baterai 31% · Last sync 10:30", "SK-041 · Citra M. · Running · Baterai 92% · Online", "SK-042 · Belum dipasangkan · Kalibrasi · Baterai 84%"]} /><div className="grid gap-4 lg:grid-cols-2"><DataPage title="Pasangkan / Lepas Perangkat" cards={[]} rows={["Pilih perangkat dan Penyintas", "Update survivor_id", "Konfirmasi perubahan pairing", "Semua perubahan dicatat"]} /><DataPage title="Log Haptic 24 Jam" cards={[]} rows={["SK-039 · 10:41:52 · grounding cue · sukses", "SK-039 · 09:12:04 · grounding cue · sukses", "SK-041 · 08:55:20 · tidak ada event"]} /></div></>;
}

function StaffManagementContent() {
  return <><div className="flex justify-end"><button className={`${button} bg-[var(--teal)] text-white`}>+ Tambah Staf</button></div><DataPage title="Staf Posko" cards={["Total staf", "Nakes", "Admin"]} rows={["Ns. Ratna Wulandari · Nakes · ratna@suaka.id · Aktif", "Ns. Dimas Pratama · Nakes · dimas@suaka.id · Aktif", "Aris Munandar · Admin · aris@suaka.id · Aktif", "Rina K. · Nakes · rina@suaka.id · Nonaktif"]} /><DataPage title="Batas Akses Role" cards={[]} rows={["Nakes: dashboard, detail, riwayat, dan status alat (read-only master)", "Admin: seluruh hak Nakes, kelola Penyintas, perangkat, dan staf", "Penyintas tidak login dan tidak berinteraksi dengan aplikasi"]} /></>;
}

function RealtimeContent() { return <><div className="mb-4 rounded-xl border-l-4 border-[var(--red)] bg-white p-5 shadow-md"><div className="flex flex-col justify-between gap-3 sm:flex-row"><div><span className="rounded-full bg-[#ffe0dc] px-2 py-1 text-[10px] font-bold text-[var(--red)]">PERHATIAN</span><h3 className="mt-2 text-xl font-bold text-[var(--red)]">Stres Akut Terdeteksi</h3><p className="mt-2 text-sm text-[var(--muted)]">Intervensi haptik ritme lambat sedang berlangsung. Evaluasi manusia tetap diperlukan.</p></div><button className={`${button} self-start bg-[var(--red)] text-white`}>✓ Akui Notifikasi</button></div></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Denyut nadi" value="112 BPM" detail="+22 vs baseline" tone="red" /><Metric label="HRV / RMSSD" value="18 ms" detail="-30 ms dari baseline" tone="amber" /><Metric label="Konduktansi kulit" value="5.4 µS" detail="Reaksi simpatik" tone="red" /><Metric label="Suhu kulit" value="36.4 °C" detail="Stabil normal" tone="green" /></div><SignalPanel title="Gelombang Biosinyal Langsung (60 Detik)" /><div className="grid gap-4 lg:grid-cols-2"><DataPage title="Validasi Aktivitas & Gerak" cards={[]} rows={["Posisi fisik: Diam / Duduk Bersandar", "Ketenangan tubuh: 88%", "Motion artifact: rendah"]} /><DataPage title="Catatan Observasi Pendamping" cards={[]} rows={["Pasien tampak cemas saat latihan napas mandiri.", "Bimbingan verbal telah diberikan.", "Stimulasi haptik lembut dilanjutkan."]} /></div></>; }

function SignalPanel({ title }: { title: string }) { return <section className={`${panel} my-4 p-4`}><h3 className="mb-3 text-lg font-bold">● {title}</h3><div className="h-44 overflow-hidden rounded-lg bg-[#031518] p-4"><svg className="h-full w-full" viewBox="0 0 900 160" preserveAspectRatio="none"><path d="M0 88 Q25 25 50 88 T100 88 T150 88 T200 88 T250 88 T300 88 T350 88 Q390 140 430 45 T510 88 T590 35 T670 88 T750 45 T900 88" fill="none" stroke="#82d8ae" strokeWidth="3" /><path d="M0 120 L900 120" stroke="#96d2cb" strokeWidth="1" /></svg></div></section>; }

function TrendContent() { return <><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Rata-rata denyut" value="82 BPM" detail="Rentang 58 - 114 BPM" tone="green" /><Metric label="Rata-rata HRV" value="34.2 ms" detail="Zona perhatian: 16.2 ms" tone="red" /><Metric label="Rata-rata SCL" value="4.1 µS" detail="Reaktivitas +3.3 µS" /><Metric label="Integritas sinkronisasi" value="100%" detail="120 / 120 flash OK" tone="green" /></div><SignalPanel title="Profil Denyut Nadi Sirkadian (24 Jam)" /><SignalPanel title="Korelasi Respons Otonomik Ganda: HRV vs Konduktansi Kulit" /><DataPage title="Log Kronologis Kejadian Stres & Intervensi" cards={[]} rows={["13:47 · ACUTE STRESS · 3 menit · Haptic pacing sukses", "10:41 · ACUTE STRESS · 4 menit · Haptic pacing sukses", "08:12 · ELEVATED · 14 menit · Standby monitoring"]} /></>; }

function CrisisContent() {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Semua kejadian" value="8" detail="3 belum ditinjau" />
        <Metric label="Acute" value="3" detail="Haptic aktif" tone="red" />
        <Metric label="Intervensi sukses" value="94%" detail="Validasi edge" tone="green" />
      </div>
      <DataPage
        title="Siti A. · Acute Stress · 10:41:52"
        cards={[]}
        rows={[
          "Confidence model: 84%",
          "HR 112 BPM · RMSSD 18 ms · GSR 5.4 µS",
          "Haptic pacing aktif · Thermal standby",
          "Akui kejadian · Buka monitor · Tambah catatan",
        ]}
      />
      <DataPage
        title="Citra M. · Elevated Stress"
        cards={[]}
        rows={["Confidence model: 72%", "Rekomendasi: pemantauan berkala", "Buka tren 24 jam"]}
      />
    </>
  );
}

function DevicesContent() {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric label="Node SK-039" value="ONLINE" detail="Baterai 76% · Last seen 10:42:18" tone="green" />
        <Metric label="Node SK-040" value="OFFLINE" detail="Baterai 31% · Last seen 10:30:00" tone="red" />
        <Metric label="Node SK-041" value="ONLINE" detail="Baterai 92% · Sinkronisasi OK" tone="green" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <DataPage
          title="Kuadran 1: Jaringan & Broker TLS"
          cards={[]}
          rows={["Port MQTT 8883 / QoS-1", "Kekuatan sinyal Wi-Fi: -58 dBm", "Buffer flash: 0 pkt · RTT: 82 ms", "TLS v1.3 · AES-GCM"]}
        />
        <DataPage
          title="Status Daya & PMIC"
          cards={[]}
          rows={["Baterai Li-Po wearable: 76%", "3.7 V · 1200 mAh", "Estimasi operasi: 6j 20m", "Hardware interlock: ARMED"]}
        />
      </div>
      <SignalPanel title="Inspeksi Real-Time Gelombang Sampling Sensor" />
    </>
  );
}

function WizardContent() {
  return <>
    <div className="grid gap-2 sm:grid-cols-5">{["Registrasi & Pindai ID", "Pilih Subjek & Lokasi", "Uji Koneksi & Sensor", "Safety Interlock", "Konfirmasi & Aktivasi"].map((step, index) => <div className={`${panel} p-3 text-center text-xs font-bold ${index === 2 ? "bg-[var(--teal)] text-white" : ""}`} key={step}><span className="mb-1 block font-mono text-[10px]">0{index + 1}</span>{step}</div>)}</div>
    <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
      <DataPage title="Infrastruktur Pipa & Telemetri Edge" cards={[]} rows={["SSID: SUAKA-FIELD-NET-03", "Broker MQTT TLS 1.3: Port 8883 / QoS-1", "Link protocol tervalidasi", "Pairing perangkat siap"]} />
      <DataPage title="Status Daya & PMIC" cards={[]} rows={["Baterai Li-Po: 98%", "3.7V · 1200 mAh", "Estimasi operasi: 38 jam"]} />
    </div>
    <DataPage title="Diagnostik Sensor Real-Time (4 Bus Terintegrasi)" cards={[]} rows={["PPG MAX30102 · 74 BPM · 100 Hz", "EDA/GSR ADS1115 · 3.8 µS · 20 Hz", "Skin Temp MLX90614 · 36.2 °C", "IMU MPU-6050 · 0.05 g RMS"]} />
  </>;
}

function ResearchContent() { return <><div className="rounded-xl bg-[#dff5fa] p-4 text-sm"><strong>Protokol Kepatuhan UU PDP No. 27/2022 & Etika Riset Klinis FTUI</strong><p className="mt-1 text-[var(--muted)]">Identitas personal dihapus dan diganti dengan pseudonim SHA-256. Dataset memenuhi k-anonymity k=5.</p></div><div className="grid gap-3 sm:grid-cols-3"><Metric label="Total jam telemetri" value="1.480" detail="Terekam anonim" /><Metric label="Insiden stres akut" value="38" detail="100% terdeteksi" tone="red" /><Metric label="Keberhasilan pacing" value="78.4%" detail="Signifikansi p < 0.001" tone="green" /></div><SignalPanel title="Distribusi Penurunan Denyut Nadi Pasca-Intervensi" /><DataPage title="Pratinjau Dataset Pseudonim (k=5 Sampling)" cards={[]} rows={["0x7B81A...4F9 · 30-45 Thn · baseline 118 BPM", "0xE9C3D...882 · 18-29 Thn · baseline 124 BPM", "0x4E10F...281 · 46-60 Thn · baseline 112 BPM", "0x1A22C...904 · 30-45 Thn · baseline 130 BPM"]} /></>; }

function EmergencyContent() {
  return <>
    <div className="rounded-xl border-l-4 border-[var(--red)] bg-white p-5 shadow-md"><span className="rounded-full bg-[#ffe0dc] px-2 py-1 text-[10px] font-bold text-[var(--red)]">PROSEDUR PENGECUALIAN KRITIS</span><h3 className="mt-2 text-xl font-bold">Protokol Keselamatan Terpandu</h3><p className="mt-2 text-sm text-[var(--muted)]">Akses dibatasi waktu dan setiap tindakan dicatat ke audit log forensik.</p></div>
    <div className="grid gap-4 lg:grid-cols-2">
      <DataPage title="Formulir Otorisasi Akses Darurat" cards={[]} rows={["Pilih subjek pantau: Siti Aminah", "Alasan: Subjek tidak sadar / pingsan", "Durasi: maksimal 60 menit", "Persetujuan supervisor diperlukan"]} />
      <DataPage title="Sesi Aktif Berjalan" cards={[]} rows={["Sisa waktu akses: 24:07", "Subjek: Budi Raharjo · SK-040", "Data minimum event-window aktif", "Akhiri sesi darurat sekarang"]} />
    </div>
    <DataPage title="Riwayat Otorisasi Darurat Posko" cards={[]} rows={["#EMG-8821 · Aktif · Budi Raharjo", "#EMG-8819 · Expired · Kusuma Wardani", "#EMG-8814 · Revoked · Hendro P."]} />
  </>;
}

function ProfileContent() {
  return <div className="grid gap-4 lg:grid-cols-[.8fr_1.5fr]"><DataPage title="Kredensial Pendamping" cards={[]} rows={["Dr. Aris Munandar, Sp.KJ", "Organisasi: Pusat Rehabilitasi Merapi", "Posko aktif: Sektor Barat - Posko 3", "MFA: FIDO2 Hardware Key aktif"]} /><DataPage title="Aksesibilitas & Ergonomi Konsol" cards={[]} rows={["Skala teks telemetri: Standar 14px", "Mode kontras tinggi: non-aktif", "Audio alarm stres akut: aktif", "Zona waktu: WIB · UTC+07:00", "Perangkat aktif: Konsol Desktop Posko 3"]} /></div>;
}

function DeniedContent() {
  return <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]"><DataPage title="Akses Terbatas / Memerlukan Persetujuan" cards={[]} rows={["Akun tidak memiliki penugasan aktif untuk membuka data biometrik subjek.", "Consent subjek telah berakhir atau assignment tidak valid.", "Semua percobaan dicatat ke audit log."]} /><DataPage title="Permintaan Akses Cepat" cards={[]} rows={["Tujuan: P04 Tren Historis", "Alasan operasional wajib diisi", "Durasi: shift hari ini", "Kirim permintaan ke Supervisor Klinis"]} /></div>;
}

function DataPage({ title, cards, rows, rowHref }: { title: string; cards: string[]; rows: string[]; rowHref?: string }) { return <section className={`${panel} animate-fade-up my-4 p-4 transition duration-300 hover:shadow-[6px_10px_20px_rgba(22,71,74,0.12)]`}><div className="mb-4 flex items-center justify-between gap-3"><h3 className="text-lg font-bold">{title}</h3><button className="text-xs font-bold text-[var(--teal)] transition hover:rotate-90">⋮</button></div>{cards.length > 0 && <div className="mb-4 grid gap-3 sm:grid-cols-3">{cards.map((card, index) => <Metric key={card} label={card} value={["12", "1", "100%"][index] ?? "Aktif"} detail="Scope valid dan tercatat" tone={index === 1 ? "red" : "green"} />)}</div>}<div className="grid gap-2">{rows.map((row, index) => { const content = <><span className="mr-2 text-[var(--mint)]">●</span>{row}</>; return rowHref ? <Link className="animate-fade-up block rounded-lg bg-[#dff5fa] px-3 py-3 text-sm transition duration-200 hover:translate-x-1 hover:bg-[#c8edf3] focus:outline-none focus:ring-2 focus:ring-[var(--teal)]" style={{ animationDelay: `${index * 70}ms` }} href={rowHref} key={`${row}-${index}`}>{content}<span className="float-right font-bold text-[var(--teal)]">Lihat detail →</span></Link> : <div className="animate-fade-up rounded-lg bg-[#dff5fa] px-3 py-3 text-sm transition duration-200 hover:translate-x-1 hover:bg-[#d1f0f6]" style={{ animationDelay: `${index * 70}ms` }} key={`${row}-${index}`}>{content}</div>; })}</div></section>; }

function LoginPage() { return <div className="grid min-h-screen place-items-center bg-[#effcff] p-4"><section className={`${panel} w-full max-w-[480px] p-8 sm:p-10`}><div className="mb-8 text-center"><div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-[#d9f1f6] text-3xl text-[var(--mint)]">♧</div><h1 className="text-3xl font-bold text-[var(--teal)]">SUAKA</h1><p className="mt-1 text-sm text-[var(--muted)]">Sistem Telemetri & Pendampingan Taktil</p></div><div className="mb-6 rounded-lg bg-[#d9f1f6] p-3 text-center text-xs font-bold text-[var(--teal)]">Akses Konsol SUAKA</div><label className="mb-4 block text-xs font-bold uppercase">ID Pengguna / Surel<input className="mt-2 w-full rounded-lg bg-[#dff5fa] p-3 text-sm outline-none ring-[var(--teal)] focus:ring-2" defaultValue="dr.aris.m@rehab.suaka.id" /></label><label className="mb-4 block text-xs font-bold uppercase">Kata Sandi<input className="mt-2 w-full rounded-lg bg-[#dff5fa] p-3 text-sm outline-none focus:ring-2 focus:ring-[var(--teal)]" type="password" defaultValue="suaka-password" /></label><label className="mb-6 block text-xs font-bold uppercase">Lokasi Posko<select className="mt-2 w-full rounded-lg bg-[#dff5fa] p-3 text-sm outline-none"><option>Posko Pengungsian 3 - Sektor Barat</option></select></label><div className="flex justify-between text-xs text-[var(--muted)]"><label><input type="checkbox" defaultChecked className="mr-2 accent-[var(--teal)]" />Ingat saya</label><button className="font-bold text-[var(--teal)]">Lupa kata sandi?</button></div><a className={`${button} mt-7 block w-full bg-[var(--teal)] text-center text-white`} href="/p2">Masuk ke Konsol →</a><p className="mt-6 text-center text-[10px] text-[var(--muted)]">Data biometrik terlindungi dan hanya untuk pengguna berwenang.</p></section></div>; }
