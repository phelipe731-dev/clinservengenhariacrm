"use client";

import { FormEvent, useEffect, useState } from "react";
import { Search, Truck } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { createSupplier, fetchSuppliers } from "@/lib/api";
import { isLocalPreviewMode } from "@/lib/preview";
import type { Supplier } from "@/types/crm";

const previewSuppliers: Supplier[] = [
  { id: 1, legal_name: "Dental Parts", document: "11.222.333/0001-44", contact_name: "Carlos", vendor_name: "Carlos", phone: "(13) 3333-2211", email: "vendas@dentalparts.com.br", address: "Santos", lead_time_days: 7, notes: null, created_at: "2026-08-12T09:00:00Z" },
  { id: 2, legal_name: "Master Ar", document: "22.444.555/0001-10", contact_name: "Luciana", vendor_name: "Luciana", phone: "(13) 3333-7711", email: "comercial@masterar.com.br", address: "Praia Grande", lead_time_days: 5, notes: null, created_at: "2026-08-12T09:10:00Z" }
];

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ legal_name: "", document: "", contact_name: "", phone: "", email: "", lead_time_days: 0 });

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setSuppliers(previewSuppliers);
      setError("");
      return;
    }
    fetchSuppliers().then(setSuppliers).catch((err) => setError(err.message));
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const created = await createSupplier(form);
      setSuppliers((prev) => [created, ...prev]);
      setForm({ legal_name: "", document: "", contact_name: "", phone: "", email: "", lead_time_days: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar fornecedor");
    }
  }

  return (
    <ProtectedPage>
      {() => (
        <div className="space-y-6">
          <PageHeader title="Fornecedores" subtitle="Base comercial para compras, prazo medio e vinculo com pecas." badge={<StatusPill tone="blue">{suppliers.length} fornecedores</StatusPill>} />
          {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <div className="grid gap-6 xl:grid-cols-[0.82fr_1.18fr]">
            <Panel title="Novo fornecedor" description="Cadastro basico para iniciar estoque e compras.">
              <form className="grid gap-3 sm:grid-cols-2" onSubmit={handleSubmit}>
                <input className="h-12 rounded-2xl border border-slate-300 px-4 sm:col-span-2" placeholder="Razao social" value={form.legal_name} onChange={(e) => setForm({ ...form, legal_name: e.target.value })} required />
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="CNPJ" value={form.document} onChange={(e) => setForm({ ...form, document: e.target.value })} />
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Contato" value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} />
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Telefone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="E-mail" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                <input className="h-12 rounded-2xl border border-slate-300 px-4 sm:col-span-2" type="number" min="0" placeholder="Prazo medio em dias" value={form.lead_time_days} onChange={(e) => setForm({ ...form, lead_time_days: Number(e.target.value) })} />
                <button className="h-12 rounded-2xl bg-brand-600 px-4 text-sm font-semibold text-white sm:col-span-2" type="submit">Salvar fornecedor</button>
              </form>
            </Panel>

            <Panel title="Base comercial" description="Consulta rapida de contato e prazo medio de atendimento.">
              <div className="mb-4 flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
                <Search className="h-4 w-4 shrink-0" />
                <span className="truncate">Buscar por fornecedor, contato ou documento</span>
              </div>
              <div className="space-y-3">
                {suppliers.map((supplier) => (
                  <div key={supplier.id} className="rounded-[22px] border border-slate-200 bg-white p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="font-medium text-slate-900">{supplier.legal_name}</div>
                        <div className="mt-1 text-sm text-slate-500">{supplier.contact_name || "Sem contato"} · {supplier.phone || "Sem telefone"}</div>
                        <div className="mt-1 text-sm text-slate-400">{supplier.email || "Sem e-mail"} · {supplier.document || "Sem documento"}</div>
                      </div>
                      <StatusPill tone="blue">{supplier.lead_time_days ? `${supplier.lead_time_days} dias` : "Sem prazo"}</StatusPill>
                    </div>
                    <div className="mt-3 flex items-center gap-2 text-sm text-slate-500"><Truck className="h-4 w-4" /> {supplier.address || "Endereco nao informado"}</div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      )}
    </ProtectedPage>
  );
}
