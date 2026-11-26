// Browser calls stay on the frontend origin; Next.js forwards them to the backend.
const BASE_URL = "/api";

export async function apiRequest(endpoint: string, options?: RequestInit) {
  let res: Response;
  try {
    const headers = new Headers(options?.headers);
    if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    if (typeof window !== "undefined") {
      const token = window.sessionStorage.getItem("suaka_token");
      if (token) headers.set("Authorization", `Bearer ${token}`);
    }
    res = await fetch(`${BASE_URL}${endpoint}`, { ...options, headers });
  } catch {
    throw new Error("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
  }
  if (!res.headers.get("content-type")?.includes("application/json")) {
    throw new Error(`API tidak merespons dengan benar (HTTP ${res.status}). Pastikan backend aktif dan muat ulang halaman.`);
  }
  const result = await res.json();
  if (res.status === 401 && endpoint !== "/auth/login" && typeof window !== "undefined") window.dispatchEvent(new Event("suaka-session-expired"));
  if (!res.ok) throw new Error(result?.message || `Permintaan gagal (HTTP ${res.status}).`);
  return result;
}
