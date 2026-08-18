"use client";

import { FormEvent, useEffect, useState } from "react";
import { Activity, Boxes, Plus, ShieldCheck, Wrench } from "lucide-react";
import Link from "next/link";

import { CustomerCreateModal } from "@/components/customer-create-modal";
import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { createEquipment, fetchCustomers, fetchCustomerUnits, fetchEquipments } from "@/lib/api";
import { equipmentStatusLabel, equipmentStatusTone, toneBadgeText } from "@/lib/crm-display";
import { isLocalPreviewMode } from "@/lib/preview";
import type { Customer, CustomerUnit, Equipment } from "@/types/crm";

const previewCustomers: Customer[] = [
  {
    id: 1,
    legal_name: "Clinica Oral Prime",
    trade_name: "Oral Prime",
    document: "12.345.678/0001-90",
    phone: "(13) 3333-1100",
    email: "financeiro@oralprime.com.br",
    city: "Santos",
    state: "SP",
    customer_type: "CLINICA",
    retains_iss: true,
    fiscal_notes: "Solicita resumo fiscal antes da emissao da NFS-e.",
    contact_name: "Fernanda",
    average_payment_term: "28 dias",
    created_at: "2026-08-10T12:00:00Z",
    is_active: true
  },
  {
    id: 2,
    legal_name: "Hospital Sao Lucas",
    trade_name: "Sao Lucas",
    document: "54.777.120/0001-31",
    phone: "(13) 3222-7777",
    email: "compras@saolucas.com.br",
    city: "Praia Grande",
    state: "SP",
    customer_type: "HOSPITAL",
    retains_iss: false,
    fiscal_notes: null,
    contact_name: "Marcelo",
    average_payment_term: "21 dias",
    created_at: "2026-08-09T09:30:00Z",
    is_active: true
  }
];

const previewUnitsByCustomer: Record<number, CustomerUnit[]> = {
  1: [
    { id: 11, customer_id: 1, name: "Unidade Gonzaga", address: "Av. Ana Costa, 400", contact_name: "Julia", phone: "(13) 3333-1101", notes: null, created_at: "2026-08-10T12:00:00Z" },
    { id: 12, customer_id: 1, name: "Centro Esterilizacao", address: "Rua Tolentino Filgueiras, 78", contact_name: "Bruna", phone: "(13) 3333-1102", notes: null, created_at: "2026-08-10T12:10:00Z" }
  ],
  2: [{ id: 21, customer_id: 2, name: "Bloco Cirurgico", address: "Av. Kennedy, 1300", contact_name: "Ricardo", phone: "(13) 3222-7701", notes: null, created_at: "2026-08-09T09:40:00Z" }]
};

const previewEquipments: Equipment[] = [
  {
    id: 1,
    customer_id: 1,
    unit_id: 11,
    name: "Autoclave Cristofoli 21L",
    category: "Autoclave",
    manufacturer: "Cristofoli",
    model: "Vitale 21",
    serial_number: "CR-21098",
    asset_tag: "EQ-001",
    status: "ATIVO",
    supplier_name: "Dental Tech",
    created_at: "2026-08-10T12:20:00Z"
  },
  {
    id: 2,
    customer_id: 2,
    unit_id: 21,
    name: "Compressor Schulz CSV 20",
    category: "Compressor",
    manufacturer: "Schulz",
    model: "CSV 20",
    serial_number: "SC-55109",
    asset_tag: "EQ-014",
    status: "AGUARDANDO_PECA",
    supplier_name: "Master Ar",
    created_at: "2026-08-09T11:00:00Z"
  },
  {
    id: 3,
    customer_id: 1,
    unit_id: 12,
    name: "Seladora Evox",
    category: "Seladora",
    manufacturer: "Evox",
    model: "SE-900",
    serial_number: "EV-44021",
    asset_tag: "EQ-007",
    status: "EM_MANUTENCAO",
    supplier_name: "Dental Tech",
    created_at: "2026-08-08T10:00:00Z"
  }
];

export default function EquipmentsPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [units, setUnits] = useState<CustomerUnit[]>([]);
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [error, setError] = useState("");
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [form, setForm] = useState({
    customer_id: 0,
    unit_id: 0,
    name: "",
    category: "Autoclave",
    serial_number: "",
    manufacturer: "",
    model: "",
    status: "ATIVO"
  });

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setCustomers(previewCustomers);
      setEquipments(previewEquipments);
      setUnits([]);
      setError("");
      return;
    }
    Promise.all([fetchCustomers(), fetchEquipments()])
      .then(([customersData, equipmentsData]) => {
        setCustomers(customersData);
        setEquipments(equipmentsData);
      })
      .catch((err) => setError(err.message));
  }, []);

  function handleCustomerCreated(created: Customer) {
    setCustomers((prev) => [...prev, created].sort((a, b) => a.legal_name.localeCompare(b.legal_name)));
    setForm((prev) => ({ ...prev, customer_id: created.id, unit_id: 0 }));
  }

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setUnits(form.customer_id ? previewUnitsByCustomer[form.customer_id] ?? [] : []);
      return;
    }
    if (!form.customer_id) {
      setUnits([]);
      return;
    }
    fetchCustomerUnits(form.customer_id).then(setUnits).catch((err) => setError(err.message));
  }, [form.customer_id]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const payload = { ...form, unit_id: form.unit_id || null };
      const created = await createEquipment(payload);
      setEquipments((prev) => [created, ...prev]);
      setForm({
        customer_id: 0,
        unit_id: 0,
        name: "",
        category: "Autoclave",
        serial_number: "",
        manufacturer: "",
        model: "",
        status: "ATIVO"
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar equipamento");
    }
  }

  return (
    <ProtectedPage>
      {() => (
        <div className="space-y-6">
          <PageHeader
            title="Equipamentos"
            subtitle="Cadastro tecnico com cliente, unidade, categoria, serie e status operacional."
            badge={<StatusPill tone="blue">{equipments.length} ativos no cadastro</StatusPill>}
          />
          {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <div className="grid gap-4 xl:grid-cols-4">
            {[
              { label: "Inventario ativo", value: equipments.length.toString(), icon: Boxes, tone: "blue" as const },
              { label: "Em manutencao", value: equipments.filter((item) => item.status === "EM_MANUTENCAO").length.toString(), icon: Wrench, tone: "yellow" as const },
              { label: "Operacionais", value: equipments.filter((item) => item.status === "ATIVO").length.toString(), icon: ShieldCheck, tone: "green" as const },
              { label: "Sob analise", value: equipments.filter((item) => item.status === "AGUARDANDO_PECA" || item.status === "CONDENADO").length.toString(), icon: Activity, tone: "slate" as const }
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.label} className="rounded-[24px] border border-white/70 bg-white/90 p-5 shadow-soft">
                  <div className="flex items-center justify-between">
                    <div className="grid h-11 w-11 place-items-center rounded-2xl bg-sky-50 text-sky-700">
                      <Icon className="h-5 w-5" />
                    </div>
                    <StatusPill tone={card.tone}>{toneBadgeText(card.tone)}</StatusPill>
                  </div>
                  <div className="mt-5 text-3xl font-semibold text-slate-950">{card.value}</div>
                  <div className="mt-2 text-sm text-slate-500">{card.label}</div>
                </div>
              );
            })}
          </div>

          <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
            <Panel title="Novo equipamento">
              <form className="grid gap-3 sm:grid-cols-2" onSubmit={handleSubmit}>
                <div className="flex gap-2 sm:col-span-2">
                  <select className="h-11 min-w-0 flex-1 rounded-md border border-slate-300 px-3" value={form.customer_id || ""} onChange={(e) => setForm({ ...form, customer_id: Number(e.target.value), unit_id: 0 })} required>
                    <option value="">Cliente</option>
                    {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.legal_name}</option>)}
                  </select>
                  <button className="grid h-11 w-11 shrink-0 place-items-center rounded-md border border-slate-300 bg-white text-slate-600 hover:border-brand-400 hover:text-brand-600" type="button" aria-label="Criar cliente" onClick={() => setCustomerModalOpen(true)}>
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <select className="h-11 rounded-md border border-slate-300 px-3 sm:col-span-2" value={form.unit_id || ""} onChange={(e) => setForm({ ...form, unit_id: Number(e.target.value) })}>
                  <option value="">Unidade opcional</option>
                  {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
                </select>
                <input className="h-11 rounded-md border border-slate-300 px-3 sm:col-span-2" placeholder="Nome do equipamento" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                <input className="h-11 rounded-md border border-slate-300 px-3" placeholder="Categoria" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required />
                <input className="h-11 rounded-md border border-slate-300 px-3" placeholder="Numero de serie" value={form.serial_number} onChange={(e) => setForm({ ...form, serial_number: e.target.value })} />
                <input className="h-11 rounded-md border border-slate-300 px-3" placeholder="Fabricante" value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} />
                <input className="h-11 rounded-md border border-slate-300 px-3" placeholder="Modelo" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
                <select className="h-11 rounded-md border border-slate-300 px-3 sm:col-span-2" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="ATIVO">Ativo</option>
                  <option value="EM_MANUTENCAO">Em manutencao</option>
                  <option value="AGUARDANDO_PECA">Aguardando peca</option>
                  <option value="CONDENADO">Condenado</option>
                </select>
                <button className="h-11 rounded-md bg-brand-600 px-4 text-sm font-semibold text-white sm:col-span-2" type="submit">
                  Salvar equipamento
                </button>
              </form>
            </Panel>

            <Panel title="Inventario tecnico">
              <div className="space-y-3">
                {equipments.map((equipment) => (
                  <div key={equipment.id} className="flex flex-col gap-2 rounded-md border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <Link className="font-medium text-slate-900 hover:text-brand-600" href={`/equipments/${equipment.id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                        {equipment.name}
                      </Link>
                      <div className="text-sm text-slate-500">
                        {equipment.category} {equipment.model ? `| ${equipment.model}` : ""} {equipment.serial_number ? `| ${equipment.serial_number}` : ""}
                      </div>
                    </div>
                    <StatusPill tone={equipmentStatusTone(equipment.status)}>
                      {equipmentStatusLabel(equipment.status)}
                    </StatusPill>
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          <CustomerCreateModal open={customerModalOpen} onClose={() => setCustomerModalOpen(false)} onCreated={handleCustomerCreated} />
        </div>
      )}
    </ProtectedPage>
  );
}
