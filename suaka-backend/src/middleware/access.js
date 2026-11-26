import { randomBytes } from "node:crypto";
import { query } from "../config/db.js";

// shortcut: sessions are process-local; use a shared store when running multiple instances.
const sessions = new Map();
const lifetime = 8 * 60 * 60 * 1000;

export function createSession(staff) {
  const now = Date.now();
  for (const [token, session] of sessions) if (session.expiresAt <= now) sessions.delete(token);
  const token = randomBytes(32).toString("hex");
  sessions.set(token, { userId: staff.id, passwordHash: staff.password_hash, expiresAt: now + lifetime });
  return token;
}

export function revokeSession(token) { sessions.delete(token); }

export async function requireUser(req, res, next) {
  const token = req.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  const session = token && sessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    if (token) sessions.delete(token);
    return res.status(401).json({ success: false, message: "Sesi tidak valid atau sudah berakhir. Silakan login kembali." });
  }
  try {
    const { rows } = await query("SELECT id, full_name, email, role, password_hash FROM posko_staff WHERE id = $1", [session.userId]);
    const staff = rows[0];
    if (!staff || staff.password_hash !== session.passwordHash) {
      sessions.delete(token);
      return res.status(401).json({ success: false, message: "Sesi sudah tidak berlaku. Silakan login kembali." });
    }
    req.user = { id: staff.id, full_name: staff.full_name, email: staff.email, role: staff.role };
    req.sessionToken = token;
    next();
  } catch (err) {
    console.error("Session lookup failed:", err);
    return res.status(500).json({ success: false, message: "Gagal memverifikasi sesi." });
  }
}

export function requireAdmin(req, res, next) {
  const checkRole = () => {
    if (req.user.role !== "admin") return res.status(403).json({ success: false, message: "Akses ditolak. Tindakan ini hanya untuk admin." });
    next();
  };
  if (req.user) return checkRole();
  return requireUser(req, res, checkRole);
}

export function adminOnlyWrites(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  return requireAdmin(req, res, next);
}
