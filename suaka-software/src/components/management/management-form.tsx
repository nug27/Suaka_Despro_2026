"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button } from "@/src/components/ui/button";
import { ConfirmationModal } from "@/src/components/ui/confirmation-modal";
import { InputField } from "@/src/components/ui/input-field";
import { SelectField } from "@/src/components/ui/select-field";

export interface FormField { name: string; label: string; type?: "text" | "email" | "tel" | "number"; required?: boolean; options?: Array<{ value: string; label: string }>; }

export function ManagementForm({ title, fields, backHref }: { title: string; fields: FormField[]; backHref: string }) {
  const [open, setOpen] = useState(false);
  return <div className="space-y-6"><header className="py-1 sm:py-2"><h1 className="font-display text-4xl font-bold tracking-[-0.02em] text-suaka-text-main">{title}</h1></header>
    <form onSubmit={(event) => { event.preventDefault(); setOpen(true); }} className="rounded-xl border border-suaka-border bg-suaka-surface p-5 shadow-soft sm:p-6"><div className="grid gap-5 md:grid-cols-2">{fields.map((field) => field.options ? <SelectField key={field.name} name={field.name} label={field.label} required={field.required} defaultValue=""><option value="" disabled>Pilih {field.label.toLowerCase()}</option>{field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</SelectField> : <InputField key={field.name} name={field.name} label={field.label} type={field.type ?? "text"} required={field.required} placeholder={`Masukkan ${field.label.toLowerCase()}`} />)}</div>
      <footer className="mt-8 flex flex-col-reverse gap-3 border-t border-suaka-border pt-6 sm:flex-row sm:justify-end"><Link href={backHref}><Button variant="outline" className="w-full sm:w-auto">Batal</Button></Link><Button type="submit" className="w-full sm:w-auto">Simpan</Button></footer>
    </form><ConfirmationModal open={open} title="Simpan data?" description="Anda yakin ingin menyimpan data ini?" confirmLabel="Simpan" onCancel={() => setOpen(false)} onConfirm={() => setOpen(false)} /></div>;
}

export type { ReactNode };
