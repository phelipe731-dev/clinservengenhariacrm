"use client";

import { FormEvent, useEffect, useState } from "react";

import { createCustomer } from "@/lib/api";
import { getErrorMessage } from "@/lib/async";
import type { Customer } from "@/types/crm";

import { FormModal } from "./form-modal";

type CustomerCreateModalProps = {
  open: boolean;
  onClose: () => void;
  onCreated: (customer: Customer) => void;
};

const initialForm = {
  legal_name: "",
  trade_name: "",
  document: "",
  customer_type: "CLINICA",
  zip_code: "",
  address_line: "",
  address_number: "",
  address_extra: "",
  neighborhood: "",
  city: "",
  state: "",
  contact_name: "",
  phone: "",
  email: "",
  retains_iss: false,
  fiscal_notes: "",
};

function composeAddress(form: typeof initialForm): string | null {
  const primary = [form.address_line, form.address_number].filter(Boolean).join(", ");
  const secondary = [form.address_extra, form.neighborhood].filter(Boolean).join(" - ");
  return [primary, secondary].filter(Boolean).join(" | ") || null;
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{children}</div>;
}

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
      const created = await createCustomer({
        legal_name: form.legal_name,
        trade_name: form.trade_name || null,
        document: form.document,
        customer_type: form.customer_type,
        zip_code: form.zip_code || null,
        address: composeAddress(form),
        city: form.city || null,
        state: form.state || null,
        contact_name: form.contact_name || null,
        phone: form.phone || null,
        email: form.email || null,
        retains_iss: form.retains_iss,
        fiscal_notes: form.fiscal_notes || null,
      });
      onCreated(created);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao criar cliente"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Novo cliente"
      description="Cadastre um cliente com base cadastral e fiscal sem sair do fluxo atual."
      maxWidthClassName="max-w-4xl"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button className="button-secondary" type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="button-primary" form="customer-create-form" type="submit" disabled={saving}>
            {saving ? "Salvando cliente..." : "Salvar cliente"}
          </button>
        </div>
      }
    >
      <form id="customer-create-form" className="space-y-6" onSubmit={handleSubmit}>
        {error ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

        <section className="space-y-3">
          <SectionTitle>Identificacao</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="field-base" placeholder="Razao social *" value={form.legal_name} onChange={(e) => setForm({ ...form, legal_name: e.target.value })} required />
            <input className="field-base" placeholder="Nome fantasia" value={form.trade_name} onChange={(e) => setForm({ ...form, trade_name: e.target.value })} />
            <input className="field-base" placeholder="CNPJ ou CPF *" value={form.document} onChange={(e) => setForm({ ...form, document: e.target.value })} required />
            <select className="field-base" value={form.customer_type} onChange={(e) => setForm({ ...form, customer_type: e.target.value })}>
              <option value="CLINICA">Clinica</option>
              <option value="HOSPITAL">Hospital</option>
              <option value="CONSULTORIO">Consultorio</option>
              <option value="EMPRESA_PRIVADA">Empresa privada</option>
              <option value="ORGAO_PUBLICO">Orgao publico</option>
              <option value="OUTRO">Outro</option>
            </select>
          </div>
        </section>

        <section className="space-y-3">
          <SectionTitle>Localizacao</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="field-base" placeholder="CEP" value={form.zip_code} onChange={(e) => setForm({ ...form, zip_code: e.target.value })} />
            <input className="field-base" placeholder="UF" maxLength={2} value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value.toUpperCase() })} />
            <input className="field-base sm:col-span-2" placeholder="Endereco" value={form.address_line} onChange={(e) => setForm({ ...form, address_line: e.target.value })} />
            <input className="field-base" placeholder="Numero" value={form.address_number} onChange={(e) => setForm({ ...form, address_number: e.target.value })} />
            <input className="field-base" placeholder="Complemento" value={form.address_extra} onChange={(e) => setForm({ ...form, address_extra: e.target.value })} />
            <input className="field-base" placeholder="Bairro" value={form.neighborhood} onChange={(e) => setForm({ ...form, neighborhood: e.target.value })} />
            <input className="field-base" placeholder="Cidade" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </div>
        </section>

        <section className="space-y-3">
          <SectionTitle>Contato e fiscal</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="field-base" placeholder="Responsavel" value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} />
            <input className="field-base" placeholder="Telefone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <input className="field-base sm:col-span-2" placeholder="E-mail" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <label className="surface flex items-center justify-between px-3 py-2.5 sm:col-span-2">
              <span className="text-sm font-medium text-slate-700">Retencao de ISS</span>
              <input type="checkbox" checked={form.retains_iss} onChange={(e) => setForm({ ...form, retains_iss: e.target.checked })} />
            </label>
            <textarea className="textarea-base min-h-28 sm:col-span-2" placeholder="Observacoes fiscais" value={form.fiscal_notes} onChange={(e) => setForm({ ...form, fiscal_notes: e.target.value })} />
          </div>
        </section>
      </form>
    </FormModal>
  );
}
