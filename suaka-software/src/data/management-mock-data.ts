export type DeviceSystemStatus =
  | "running"
  | "calibrating"
  | "offline"
  | "error_contact";
export type StaffRole = "admin" | "nakes";

export interface MockDevice {
  id: string;
  macAddress: string;
  survivorName: string;
  poskoId: string;
  status: DeviceSystemStatus;
  batteryPercentage: number;
  lastSync: string | null;
}

export interface MockPosko {
  id: string;
  name: string;
  address: string;
  coordinatorId: string;
  coordinatorName?: string;
  hotline: string;
}

export interface MockStaff {
  id: string;
  fullName: string;
  role: StaffRole;
  email: string;
  contactNumber: string;
  currentAddress: string;
  poskoId: string;
}

export const mockStaff: MockStaff[] = [
  {
    id: "STAFF-001",
    fullName: "Ayu Saputra",
    role: "nakes",
    email: "ayu@suaka.id",
    contactNumber: "081234567890",
    currentAddress: "Jl. Merdeka 10",
    poskoId: "POS-001",
  },
  {
    id: "STAFF-002",
    fullName: "Bima Wibowo",
    role: "admin",
    email: "bima@suaka.id",
    contactNumber: "081234567891",
    currentAddress: "Jl. Diponegoro 4",
    poskoId: "POS-002",
  },
  {
    id: "STAFF-003",
    fullName: "Sinta Dewi",
    role: "nakes",
    email: "sinta@suaka.id",
    contactNumber: "081234567892",
    currentAddress: "Jl. Sudirman 8",
    poskoId: "POS-003",
  },
  ...Array.from({ length: 7 }, (_, index) => ({
    id: `STAFF-${String(index + 4).padStart(3, "0")}`,
    fullName: ["Dewi Lestari", "Hendra Gunawan", "Maya Putri", "Rizky Pratama", "Yuni Kartika", "Fajar Ramadhan", "Lestari Wati"][index],
    role: (index % 2 === 0 ? "nakes" : "admin") as StaffRole,
    email: `staff${index + 4}@suaka.id`,
    contactNumber: `08123456789${index + 3}`,
    currentAddress: `Jl. Posko ${index + 4}`,
    poskoId: `POS-${(index % 3) + 1}`,
  })),
];

export const mockPosko: MockPosko[] = [
  {
    id: "POS-001",
    name: "Posko Utara",
    address: "Jl. Merdeka 10",
    coordinatorId: "STAFF-001",
    hotline: "112",
  },
  {
    id: "POS-002",
    name: "Posko Selatan",
    address: "Jl. Diponegoro 4",
    coordinatorId: "STAFF-002",
    hotline: "113",
  },
  {
    id: "POS-003",
    name: "Posko Tengah",
    address: "Jl. Sudirman 8",
    coordinatorId: "STAFF-003",
    hotline: "114",
  },
  ...Array.from({ length: 7 }, (_, index) => ({
    id: `POS-${String(index + 4).padStart(3, "0")}`,
    name: `Posko ${["Barat", "Timur", "Pusat", "Bukit", "Pantai", "Desa", "Kota"][index]}`,
    address: `Jl. Evakuasi ${index + 4}`,
    coordinatorId: `STAFF-${String((index % 10) + 1).padStart(3, "0")}`,
    hotline: `11${5 + index}`,
  })),
];

export const mockDevices: MockDevice[] = [
  {
    id: "DV-001",
    macAddress: "SUAKA-001",
    survivorName: "Rina Sari",
    poskoId: "POS-001",
    status: "running",
    batteryPercentage: 78,
    lastSync: "2026-10-06T14:35:00+07:00",
  },
  {
    id: "DV-002",
    macAddress: "SUAKA-002",
    survivorName: "Budi Hartono",
    poskoId: "POS-002",
    status: "offline",
    batteryPercentage: 42,
    lastSync: "2026-10-06T14:32:00+07:00",
  },
  {
    id: "DV-003",
    macAddress: "SUAKA-003",
    survivorName: "Nina Pratiwi",
    poskoId: "POS-003",
    status: "calibrating",
    batteryPercentage: 91,
    lastSync: "2026-10-06T14:37:00+07:00",
  },
  {
    id: "DV-004",
    macAddress: "SUAKA-004",
    survivorName: "Agus Setiawan",
    poskoId: "POS-001",
    status: "error_contact",
    batteryPercentage: 18,
    lastSync: null,
  },
  {
    id: "DV-005",
    macAddress: "SUAKA-005",
    survivorName: "Rina",
    poskoId: "POS-001",
    status: "running",
    batteryPercentage: 78,
    lastSync: "2026-10-06T14:35:00+07:00",
  },
  {
    id: "DV-006",
    macAddress: "SUAKA-006",
    survivorName: "Hartono",
    poskoId: "POS-002",
    status: "offline",
    batteryPercentage: 42,
    lastSync: "2026-10-06T14:32:00+07:00",
  },
  {
    id: "DV-007",
    macAddress: "SUAKA-007",
    survivorName: "Nina",
    poskoId: "POS-003",
    status: "calibrating",
    batteryPercentage: 91,
    lastSync: "2026-10-06T14:37:00+07:00",
  },
  {
    id: "DV-008",
    macAddress: "SUAKA-008",
    survivorName: "Agus",
    poskoId: "POS-001",
    status: "error_contact",
    batteryPercentage: 18,
    lastSync: null,
  },
  {
    id: "DV-009",
    macAddress: "SUAKA-009",
    survivorName: "Sari",
    poskoId: "POS-001",
    status: "running",
    batteryPercentage: 78,
    lastSync: "2026-10-06T14:35:00+07:00",
  },
  {
    id: "DV-010",
    macAddress: "SUAKA-0010",
    survivorName: "Budi",
    poskoId: "POS-002",
    status: "offline",
    batteryPercentage: 42,
    lastSync: "2026-10-06T14:32:00+07:00",
  },
  {
    id: "DV-011",
    macAddress: "SUAKA-0011",
    survivorName: "Pratiwi",
    poskoId: "POS-003",
    status: "calibrating",
    batteryPercentage: 91,
    lastSync: "2026-10-06T14:37:00+07:00",
  },
  {
    id: "DV-012",
    macAddress: "SUAKA-0012",
    survivorName: "Setiawan",
    poskoId: "POS-001",
    status: "error_contact",
    batteryPercentage: 18,
    lastSync: null,
  },
];
