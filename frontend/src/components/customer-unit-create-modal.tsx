"use client";

import { FormEvent, useEffect, useState } from "react";

import { createCustomerUnit } from "@/lib/api";
import { getErrorMessage } from "@/lib/async";
import type { Customer, CustomerUnit } from "@/types/crm";

import { FormModal } from "./form-modal";

type CustomerUnitCreateModalProps = {
  open: boolean;
  onClose: () => void;
  customers: Customer[];
  initialCustomerId?: number | null;
  onCreated: (unit: CustomerUnit) => void;
};

const initialForm = {
  customer_id: 0,
  name: "",
  zip_code: "",
  address_line: "",
  address_number: "",
  address_extra: "",
  neighborhood: "",
  city: "",
  state: "",
  contact_name: "",
  phone: "",
  notes: "",
};

function composeAddress(form: typeof initialForm): string | null {
  const address = [form.address_line, form.address_number].filter(Boolean).join(", ");
  const extra = [form.address_extra, form.neighborhood, form.city, form.state, form.zip_code].filter(Boolean).join(" - ");
  return [address, extra].filter(Boolean).join(" | ") || null;
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{children}</div>;
}

export function CustomerUnitCreateModal({
  open,
  onClose,
  customers,
  initialCustomerId,
  onCreated,
}: CustomerUnitCreateModalProps) {
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setForm({ ...initialForm, customer_id: initialCustomerId || 0 });
      setError("");
      setSaving(false);
    }
  }, [initialCustomerId, open]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const created = await createCustomerUnit({
        customer_id: form.customer_id,
        name: form.name,
        address: composeAddress(form),
        contact_name: form.contact_name || null,
        phone: form.phone || null,
        notes: form.notes || null,
      });
      onCreated(created);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao criar unidade"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormModal
      open={open}
      onClose={onClose}
      title="Nova unidade"
      description="Registre a base operacional do cliente para agenda, OS e equipamentos."
      maxWidthClassName="max-w-4xl"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button className="button-secondary" type="button" onClick={onClose}>
            Cancelar
          </button>
          <button className="button-primary" form="customer-unit-create-form" type="submit" disabled={saving}>
            {saving ? "Salvando unidade..." : "Salvar unidade"}
          </button>
        </div>
      }
    >
      <form id="customer-unit-create-form" className="space-y-6" onSubmit={handleSubmit}>
        {error ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

        <section className="space-y-3">
          <SectionTitle>Vinculo</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <select className="field-base sm:col-span-2" value={form.customer_id || ""} onChange={(e) => setForm({ ...form, customer_id: Number(e.target.value) })} required>
              <option value="">Cliente vinculado *</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.legal_name}
                </option>
              ))}
            </select>
            <input className="field-base sm:col-span-2" placeholder="Nome da unidade *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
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
          <SectionTitle>Contato</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="field-base" placeholder="Responsavel" value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} />
            <input className="field-base" placeholder="Telefone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <textarea className="textarea-base min-h-28 sm:col-span-2" placeholder="Observacoes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </section>
      </form>
    </FormModal>
  );
}
