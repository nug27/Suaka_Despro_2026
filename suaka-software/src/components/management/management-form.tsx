"use client";

import Link from "next/link";
import { useRef, useState, type ChangeEventHandler, type ReactNode } from "react";
import { Button } from "@/src/components/ui/button";
import { ConfirmationModal } from "@/src/components/ui/confirmation-modal";
import { InputField } from "@/src/components/ui/input-field";
import { SelectField } from "@/src/components/ui/select-field";

export interface FormField { name: string; label: string; type?: "text" | "email" | "tel" | "number" | "password"; minLength?: number; maxLength?: number; required?: boolean; disabled?: boolean; defaultValue?: string; value?: string; onChange?: ChangeEventHandler<HTMLSelectElement>; options?: Array<{ value: string; label: string }>; }

export function ManagementForm({ title, fields, backHref, onSave }: { title: string; fields: FormField[]; backHref: string; onSave?: (data: Record<string, string>) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const savingRef = useRef(false);
  async function save() {
    if (savingRef.current) return;
    setOpen(false);
    if (!onSave || !formRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      const data = Object.fromEntries(new FormData(formRef.current).entries()) as Record<string, string>;
      await onSave(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan data.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  return <div className="space-y-6"><header className="py-1 sm:py-2"><h1 className="font-display text-4xl font-bold tracking-[-0.02em] text-suaka-text-main">{title}</h1></header>
    <form ref={formRef} aria-busy={saving} onSubmit={(event) => { event.preventDefault(); if (!savingRef.current) { setError(""); setOpen(true); } }} className="rounded-xl border border-suaka-border bg-suaka-surface p-5 shadow-soft sm:p-6"><div className="grid gap-5 md:grid-cols-2">{fields.map((field) => field.options ? <SelectField key={field.name} name={field.name} label={field.label} required={field.required} disabled={field.disabled} value={field.value} defaultValue={field.value === undefined ? field.defaultValue ?? "" : undefined} onChange={field.onChange}>{(field.required || !field.options.some((option) => option.value === "")) && <option value="" disabled>Pilih {field.label.toLowerCase()}</option>}{field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</SelectField> : <InputField key={field.name} name={field.name} label={field.label} type={field.type ?? "text"} minLength={field.minLength} maxLength={field.maxLength} autoComplete={field.type === "password" ? "new-password" : undefined} disabled={field.disabled} defaultValue={field.defaultValue ?? ""} required={field.required} placeholder={field.disabled ? "Belum tersedia" : `Masukkan ${field.label.toLowerCase()}`} />)}</div>
      {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}<footer className="mt-8 flex flex-col-reverse gap-3 border-t border-suaka-border pt-6 sm:flex-row sm:justify-end"><Link href={backHref}><Button variant="outline" className="w-full sm:w-auto">Batal</Button></Link><Button type="submit" disabled={saving} className="w-full sm:w-auto">{saving ? "Menyimpan..." : "Simpan"}</Button></footer>
    </form><ConfirmationModal open={open} title="Simpan data?" description="Anda yakin ingin menyimpan data ini?" confirmLabel="Simpan" onCancel={() => setOpen(false)} onConfirm={save} /></div>;
}

export type { ReactNode };
