"use client";

import { FormEvent, useEffect, useState } from "react";
import { AlertTriangle, ClipboardList, Plus, Search, ShieldAlert, TimerReset } from "lucide-react";
import Link from "next/link";

import { CustomerCreateModal } from "@/components/customer-create-modal";
import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { createDemand, fetchCustomers, fetchDemands, fetchEquipments, fetchUsers } from "@/lib/api";
import { demandPriorityLabel, demandPriorityTone, demandStatusLabel, demandStatusTone, toneBadgeText } from "@/lib/crm-display";
import { formatDateTime } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import type { CurrentUser } from "@/types/auth";
import type { Customer, Demand, Equipment } from "@/types/crm";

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
    fiscal_notes: null,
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

const previewEquipments: Equipment[] = [
  { id: 1, customer_id: 1, unit_id: 11, name: "Autoclave Cristofoli 21L", category: "Autoclave", manufacturer: "Cristofoli", model: "Vitale 21", serial_number: "CR-21098", asset_tag: "EQ-001", status: "ATIVO", supplier_name: null, created_at: "2026-08-10T12:20:00Z" },
  { id: 2, customer_id: 2, unit_id: 21, name: "Compressor Schulz CSV 20", category: "Compressor", manufacturer: "Schulz", model: "CSV 20", serial_number: "SC-55109", asset_tag: "EQ-014", status: "AGUARDANDO_PECA", supplier_name: null, created_at: "2026-08-09T11:00:00Z" }
];

const previewUsers: CurrentUser[] = [
  { id: 2, name: "Rafael", email: "rafael@clinserv.com.br", role: "TECNICO", is_active: true, created_at: "2026-08-01T08:00:00Z" },
  { id: 3, name: "Marcos", email: "marcos@clinserv.com.br", role: "TECNICO", is_active: true, created_at: "2026-08-01T08:00:00Z" },
  { id: 5, name: "Ana Paula", email: "ana@clinserv.com.br", role: "GESTOR", is_active: true, created_at: "2026-08-01T08:00:00Z" }
];

const previewDemands: Demand[] = [
  { id: 1, code: "DEM-000201", customer_id: 1, unit_id: 11, equipment_id: 1, requester_name: "Fernanda", requester_phone: "(13) 99999-1100", title: "Autoclave com falha de aquecimento", description: "Equipamento parou no ciclo final e nao seca a carga.", origin: "WHATSAPP", priority: "URGENTE", status: "TRIAGEM", assigned_user_id: 5, created_by_user_id: 5, created_at: "2026-08-12T10:15:00Z", updated_at: "2026-08-12T10:15:00Z" },
  { id: 2, code: "DEM-000200", customer_id: 2, unit_id: 21, equipment_id: 2, requester_name: "Ricardo", requester_phone: "(13) 99999-2200", title: "Compressor com oscilacao de pressao", description: "Equipe relata perda de rendimento no bloco cirurgico.", origin: "TELEFONE", priority: "ALTA", status: "AGUARDANDO_ORCAMENTO", assigned_user_id: 2, created_by_user_id: 2, created_at: "2026-08-11T15:30:00Z", updated_at: "2026-08-11T16:00:00Z" },
  { id: 3, code: "DEM-000199", customer_id: 1, unit_id: 12, equipment_id: null, requester_name: "Bruna", requester_phone: "(13) 99999-3300", title: "Solicitacao de vistoria preventiva", description: "Cliente quer revisar cronograma do centro de esterilizacao.", origin: "EMAIL", priority: "NORMAL", status: "AGENDADA", assigned_user_id: 3, created_by_user_id: 5, created_at: "2026-08-10T09:00:00Z", updated_at: "2026-08-10T09:20:00Z" }
];

export default function DemandsPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [users, setUsers] = useState<CurrentUser[]>([]);
  const [demands, setDemands] = useState<Demand[]>([]);
  const [error, setError] = useState("");
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [form, setForm] = useState({
    customer_id: 0,
    equipment_id: 0,
    title: "",
    requester_name: "",
    priority: "NORMAL",
    origin: "WHATSAPP",
    description: "",
    assigned_user_id: 0
  });

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setCustomers(previewCustomers);
      setEquipments(previewEquipments);
      setUsers(previewUsers);
      setDemands(previewDemands);
      setError("");
      return;
    }
    Promise.all([fetchCustomers(), fetchEquipments(), fetchUsers(), fetchDemands()])
      .then(([customersData, equipmentsData, usersData, demandsData]) => {
        setCustomers(customersData);
        setEquipments(equipmentsData);
        setUsers(usersData);
        setDemands(demandsData);
      })
      .catch((err) => setError(err.message));
  }, []);

  function handleCustomerCreated(created: Customer) {
    setCustomers((prev) => [...prev, created].sort((a, b) => a.legal_name.localeCompare(b.legal_name)));
    setForm((prev) => ({ ...prev, customer_id: created.id }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const created = await createDemand({
        ...form,
        equipment_id: form.equipment_id || null,
        assigned_user_id: form.assigned_user_id || null
      });
      setDemands((prev) => [created, ...prev]);
      setForm({
        customer_id: 0,
        equipment_id: 0,
        title: "",
        requester_name: "",
        priority: "NORMAL",
        origin: "WHATSAPP",
        description: "",
        assigned_user_id: 0
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar demanda");
    }
  }

  return (
    <ProtectedPage>
      {() => (
        <div className="space-y-6">
          <PageHeader
            title="Demandas e chamados"
            subtitle="Entrada unica das solicitacoes para alimentar agenda, OS e historico do equipamento."
            badge={<StatusPill tone="yellow">{demands.filter((item) => item.status !== "CONCLUIDA").length} abertas</StatusPill>}
          />
          {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <div className="grid gap-4 xl:grid-cols-4">
            {[
              { label: "Abertas", value: demands.filter((item) => item.status !== "CONCLUIDA" && item.status !== "CANCELADA").length.toString(), icon: ClipboardList, tone: "blue" as const },
              { label: "Urgentes", value: demands.filter((item) => item.priority === "URGENTE").length.toString(), icon: ShieldAlert, tone: "red" as const },
              { label: "Em espera", value: demands.filter((item) => item.status.includes("AGUARDANDO")).length.toString(), icon: TimerReset, tone: "yellow" as const },
              { label: "Triagem", value: demands.filter((item) => item.status === "NOVA" || item.status === "TRIAGEM").length.toString(), icon: AlertTriangle, tone: "slate" as const }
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

          <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
            <Panel title="Nova demanda" description="Entrada unica do chamado para triagem, agenda e OS.">
              <form className="grid gap-3" onSubmit={handleSubmit}>
                <div className="flex gap-2">
                  <select className="h-12 min-w-0 flex-1 rounded-2xl border border-slate-300 px-4" value={form.customer_id || ""} onChange={(e) => setForm({ ...form, customer_id: Number(e.target.value) })} required>
                    <option value="">Cliente</option>
                    {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.legal_name}</option>)}
                  </select>
                  <button className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-slate-300 bg-white text-slate-600 hover:border-brand-400 hover:text-brand-600" type="button" aria-label="Criar cliente" onClick={() => setCustomerModalOpen(true)}>
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <select className="h-12 rounded-2xl border border-slate-300 px-4" value={form.equipment_id || ""} onChange={(e) => setForm({ ...form, equipment_id: Number(e.target.value) })}>
                  <option value="">Equipamento opcional</option>
                  {equipments.filter((item) => !form.customer_id || item.customer_id === form.customer_id).map((equipment) => <option key={equipment.id} value={equipment.id}>{equipment.name}</option>)}
                </select>
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Titulo do chamado" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Solicitante" value={form.requester_name} onChange={(e) => setForm({ ...form, requester_name: e.target.value })} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <select className="h-12 rounded-2xl border border-slate-300 px-4" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                    <option value="BAIXA">Baixa</option>
                    <option value="NORMAL">Normal</option>
                    <option value="ALTA">Alta</option>
                    <option value="URGENTE">Urgente</option>
                  </select>
                  <select className="h-12 rounded-2xl border border-slate-300 px-4" value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })}>
                    <option value="WHATSAPP">WhatsApp</option>
                    <option value="TELEFONE">Telefone</option>
                    <option value="EMAIL">E-mail</option>
                    <option value="CONTRATO">Contrato</option>
                    <option value="PRESENCIAL">Presencial</option>
                  </select>
                </div>
                <select className="h-12 rounded-2xl border border-slate-300 px-4" value={form.assigned_user_id || ""} onChange={(e) => setForm({ ...form, assigned_user_id: Number(e.target.value) })}>
                  <option value="">Responsavel opcional</option>
                  {users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
                </select>
                <textarea className="min-h-28 rounded-2xl border border-slate-300 px-4 py-3" placeholder="Descricao do problema" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                <button className="h-12 rounded-2xl bg-brand-600 px-4 text-sm font-semibold text-white" type="submit">
                  Registrar demanda
                </button>
              </form>
            </Panel>

            <Panel title="Fila tecnica" description="Leitura rapida da carteira de chamados e proximos gargalos.">
              <div className="mb-4 flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
                <Search className="h-4 w-4 shrink-0" />
                <span className="truncate">Buscar por demanda, cliente, solicitante ou equipamento</span>
              </div>
              <div className="space-y-3">
                {demands.map((demand) => (
                  <div key={demand.id} className="rounded-[22px] border border-slate-200 bg-white p-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <Link className="font-medium text-slate-900 hover:text-brand-600" href={`/demands/${demand.id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                          {demand.code} · {demand.title}
                        </Link>
                        <div className="mt-1 text-sm text-slate-500">{formatDateTime(demand.created_at)} · {demand.requester_name || "Solicitante nao informado"}</div>
                      </div>
                      <div className="flex gap-2">
                        <StatusPill tone={demandPriorityTone(demand.priority)}>{demandPriorityLabel(demand.priority)}</StatusPill>
                        <StatusPill tone={demandStatusTone(demand.status)}>{demandStatusLabel(demand.status)}</StatusPill>
                      </div>
                    </div>
                    {demand.description ? <p className="mt-3 text-sm text-slate-600">{demand.description}</p> : null}
                    <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-400">
                      <span className="rounded-full bg-slate-100 px-3 py-1">{demand.origin}</span>
                      {demand.equipment_id ? <span className="rounded-full bg-slate-100 px-3 py-1">Equipamento vinculado</span> : null}
                      {demand.assigned_user_id ? <span className="rounded-full bg-slate-100 px-3 py-1">Responsavel definido</span> : null}
                    </div>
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
