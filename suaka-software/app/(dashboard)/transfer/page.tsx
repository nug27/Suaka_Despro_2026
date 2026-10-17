"use client";

import { useState } from "react";
import { apiRequest } from "@/src/lib/api";

export default function TransferPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [counts, setCounts] = useState<Record<string, string> | null>(null);
  const [progress, setProgress] = useState<Record<string, number> | null>(null);
  const [configured, setConfigured] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function request(action: "preview" | "run") {
    setBusy(true);
    setMessage("");
    setProgress(null);
    try {
      const result = await apiRequest(`/transfer/${action}`, {
        method: "POST",
        body: JSON.stringify({ email, password, confirm: confirmed }),
      });
      if (result.progress) setProgress(result.progress);
      if (!result.success) throw new Error(result.message || "Transfer gagal.");
      if (action === "preview") {
        setCounts(result.counts);
        setConfigured(result.configured);
        setMessage(result.configured ? "Data lokal siap ditransfer." : "Atur SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di backend.");
      } else {
        setMessage(result.message);
        setConfirmed(false);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Backend tidak dapat dihubungi.");
    } finally {
      setBusy(false);
    }
  }

  const inputClass = "mt-2 w-full rounded-xl border border-suaka-border bg-suaka-surface p-3";
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Transfer Data</h1>
        <p className="mt-2 text-suaka-text-muted">Salin PostgreSQL lokal ke Supabase. Data lokal tetap tersimpan.</p>
      </div>
      <form className="space-y-5 rounded-2xl border border-suaka-border bg-suaka-surface p-6" onSubmit={event => { event.preventDefault(); void request("preview"); }}>
        <p>Gunakan akun admin lokal. Password dan ID Supabase Auth tidak ikut ditransfer.</p>
        <label className="block">Email admin
          <input className={inputClass} type="email" autoComplete="username" required value={email} disabled={busy} onChange={event => { setEmail(event.target.value); setCounts(null); setConfirmed(false); }} />
        </label>
        <label className="block">Password admin
          <input className={inputClass} type="password" autoComplete="current-password" required value={password} disabled={busy} onChange={event => { setPassword(event.target.value); setCounts(null); setConfirmed(false); }} />
        </label>
        <button className="rounded-xl border border-suaka-border px-4 py-3 disabled:opacity-50" disabled={busy} type="submit">{busy ? "Memproses…" : "Periksa data lokal"}</button>
        {counts && (
          <>
            <table className="w-full text-left text-sm">
              <caption className="pb-3 text-left">Jumlah baris lokal saat pemeriksaan</caption>
              <thead><tr><th scope="col">Tabel</th><th scope="col">Baris lokal</th><th scope="col">Baris terkirim</th></tr></thead>
              <tbody>{Object.entries(counts).map(([table, count]) => <tr className="border-t border-suaka-border" key={table}><th className="py-3 font-normal" scope="row">{table}</th><td>{count}</td><td>{progress?.[table] ?? "—"}</td></tr>)}</tbody>
            </table>
            <p className="text-sm">ID yang sama akan diperbarui dengan data lokal. Konflik email atau MAC dengan ID berbeda menghentikan transfer. Batch yang sudah berhasil tetap tersimpan.</p>
            <label className="flex items-start gap-3"><input className="mt-1" type="checkbox" checked={confirmed} disabled={busy} onChange={event => setConfirmed(event.target.checked)} />Saya menyetujui pembaruan data Supabase dengan data lokal.</label>
            <button className="rounded-xl bg-suaka-primary px-4 py-3 text-white disabled:opacity-50" type="button" disabled={busy || !confirmed || !configured} onClick={() => void request("run")}>Transfer ke Supabase</button>
          </>
        )}
        <p role="status" aria-live="polite">{message}</p>
      </form>
    </div>
  );
}
