"use client";

import { FormEvent, useEffect, useState } from "react";

import { createCustomer } from "@/lib/api";
import type { Customer } from "@/types/crm";

import { Modal } from "./modal";

type CustomerCreateModalProps = {
  open: boolean;
  onClose: () => void;
  onCreated: (customer: Customer) => void;
};

const initialForm = {
  legal_name: "",
  trade_name: "",
  document: "",
  city: "",
  state: "",
  customer_type: "CLINICA"
};

export function CustomerCreateModal({ open, onClose, onCreated }: CustomerCreateModalProps) {
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setForm(initialForm);
      setError("");
      setSaving(false);
    }
  }, [open]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const created = await createCustomer(form);
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar cliente");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Novo cliente" description="Cadastro rapido para seguir sem sair da tela.">
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={handleSubmit}>
        {error ? <div className="sm:col-span-2 rounded-2xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}
        <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Razao social" value={form.legal_name} onChange={(e) => setForm({ ...form, legal_name: e.target.value })} required />
        <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Nome fantasia" value={form.trade_name} onChange={(e) => setForm({ ...form, trade_name: e.target.value })} />
        <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="CNPJ ou CPF" value={form.document} onChange={(e) => setForm({ ...form, document: e.target.value })} required />
        <select className="h-12 rounded-2xl border border-slate-300 px-4" value={form.customer_type} onChange={(e) => setForm({ ...form, customer_type: e.target.value })}>
          <option value="CLINICA">Clinica</option>
          <option value="HOSPITAL">Hospital</option>
          <option value="CONSULTORIO">Consultorio</option>
          <option value="EMPRESA_PRIVADA">Empresa privada</option>
          <option value="ORGAO_PUBLICO">Orgao publico</option>
          <option value="OUTRO">Outro</option>
        </select>
        <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Cidade" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
        <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="UF" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value.toUpperCase() })} maxLength={2} />
        <button className="h-12 rounded-2xl bg-brand-600 px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70 sm:col-span-2" type="submit" disabled={saving}>
          {saving ? "Salvando..." : "Salvar cliente"}
        </button>
      </form>
    </Modal>
  );
}
