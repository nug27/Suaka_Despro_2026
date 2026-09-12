export type PageKey = `p${number}`;

export type PageDefinition = {
  key: PageKey;
  code: string;
  title: string;
  shortTitle: string;
  description: string;
  group: "access" | "monitoring" | "management";
  kind: "login" | "dashboard" | "detail" | "survivors" | "devices" | "staff" | "profile";
};

export const pageCatalog: PageDefinition[] = [
  { key: "p1", code: "P01", title: "Login", shortTitle: "Login", description: "Masuk ke konsol monitoring SUAKA dengan akses staf yang terdaftar.", group: "access", kind: "login" },
  { key: "p2", code: "P02", title: "Ringkasan Dashboard", shortTitle: "Ringkasan", description: "Lihat siapa yang perlu perhatian berdasarkan status perangkat dan rekaman telemetri.", group: "monitoring", kind: "dashboard" },
  { key: "p3", code: "P03", title: "Detail Penyintas", shortTitle: "Detail Penyintas", description: "Lihat profil, riwayat sinyal, dan kondisi alat satu Penyintas.", group: "monitoring", kind: "detail" },
  { key: "p4", code: "P04", title: "Manajemen Penyintas", shortTitle: "Penyintas", description: "Kelola data Penyintas, lokasi kamp, Nakes terkait, dan perangkat terpasang.", group: "management", kind: "survivors" },
  { key: "p5", code: "P05", title: "Manajemen Perangkat", shortTitle: "Perangkat", description: "Pasangkan perangkat, periksa status, baterai, koneksi, dan log haptic.", group: "management", kind: "devices" },
  { key: "p6", code: "P06", title: "Manajemen Staf", shortTitle: "Staf", description: "Kelola akun staf posko, peran Nakes atau Admin, dan status akses.", group: "management", kind: "staff" },
  { key: "p7", code: "P07", title: "Profil & Preferensi", shortTitle: "Profil", description: "Kelola profil, kontak, kata sandi, dan sesi akses Anda.", group: "access", kind: "profile" },
];

export function getPageDefinition(key: string) {
  return pageCatalog.find((page) => page.key === key) ?? pageCatalog[1];
}
