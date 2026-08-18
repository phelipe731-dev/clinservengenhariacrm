"use client";

import { FormEvent, useEffect, useState } from "react";
import { Filter, Plus, Search, SlidersHorizontal } from "lucide-react";
import Link from "next/link";

import { CustomerCreateModal } from "@/components/customer-create-modal";
import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { Modal } from "@/components/modal";
import { StatusPill } from "@/components/status-pill";
import { createDemand, createEquipment, createWorkOrder, fetchCustomers, fetchDemands, fetchEquipments, fetchUsers, fetchWorkOrders, workOrderPdfUrl } from "@/lib/api";
import { toneBadgeText, workOrderPartsStatusLabel, workOrderPartsStatusTone, workOrderStatusLabel, workOrderStatusTone } from "@/lib/crm-display";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import type { CurrentUser } from "@/types/auth";
import type { Customer, Demand, Equipment, WorkOrder } from "@/types/crm";

const previewWorkOrders: WorkOrder[] = [
  {
    id: 1,
    code: "OS-000124",
    customer_id: 1,
    unit_id: null,
    equipment_id: 1,
    demand_id: 1,
    technician_id: 2,
    status: "AGUARDANDO_PECA",
    parts_status: "PECA_RESERVADA",
    reported_issue: "Compressor sem pressao e aquecimento irregular.",
    inspection_notes: null,
    diagnosis: "Valvula e pressostato com desgaste.",
    probable_cause: null,
    recommended_service: "Troca do conjunto e regulagem.",
    executed_service: null,
    technical_notes: null,
    future_recommendations: null,
    total_value: 1280,
    opened_at: "2026-08-12T09:00:00Z",
    service_date: null,
    concluded_at: null
  },
  {
    id: 2,
    code: "OS-000123",
    customer_id: 2,
    unit_id: null,
    equipment_id: 2,
    demand_id: 2,
    technician_id: 3,
    status: "EXECUCAO",
    parts_status: "AGUARDANDO_CONSUMO",
    reported_issue: "Autoclave com falha no ciclo de secagem.",
    inspection_notes: null,
    diagnosis: "Resistencia com oscilacao.",
    probable_cause: null,
    recommended_service: "Substituicao da resistencia.",
    executed_service: null,
    technical_notes: null,
    future_recommendations: null,
    total_value: 890,
    opened_at: "2026-08-11T14:20:00Z",
    service_date: null,
    concluded_at: null
  },
  {
    id: 3,
    code: "OS-000122",
    customer_id: 3,
    unit_id: null,
    equipment_id: 3,
    demand_id: 3,
    technician_id: 4,
    status: "CONCLUIDA",
    parts_status: "PECA_APLICADA",
    reported_issue: "Cadeira odontologica com pedal travando.",
    inspection_notes: null,
    diagnosis: "Lubrificacao e ajuste mecanico.",
    probable_cause: null,
    recommended_service: "Revisao completa.",
    executed_service: null,
    technical_notes: null,
    future_recommendations: null,
    total_value: 420,
    opened_at: "2026-08-10T10:10:00Z",
    service_date: null,
    concluded_at: null
  }
];

export default function WorkOrdersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [demands, setDemands] = useState<Demand[]>([]);
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [users, setUsers] = useState<CurrentUser[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [error, setError] = useState("");
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [demandModalOpen, setDemandModalOpen] = useState(false);
  const [equipmentModalOpen, setEquipmentModalOpen] = useState(false);
  const [demandDraft, setDemandDraft] = useState({
    customer_id: 0,
    title: "",
    requester_name: "",
    description: ""
  });
  const [equipmentDraft, setEquipmentDraft] = useState({
    customer_id: 0,
    unit_id: 0,
    name: "",
    category: "",
    manufacturer: "",
    model: "",
    serial_number: ""
  });
  const [demandModalError, setDemandModalError] = useState("");
  const [equipmentModalError, setEquipmentModalError] = useState("");
  const [demandSaving, setDemandSaving] = useState(false);
  const [equipmentSaving, setEquipmentSaving] = useState(false);
  const [form, setForm] = useState({
    customer_id: 0,
    demand_id: 0,
    equipment_id: 0,
    technician_id: 0,
    reported_issue: "",
    diagnosis: "",
    recommended_service: "",
    total_value: 0
  });

  function openCustomerModal() {
    setCustomerModalOpen(true);
  }

  function openDemandModal() {
    setDemandDraft({
      customer_id: form.customer_id,
      title: "",
      requester_name: "",
      description: ""
    });
    setDemandModalError("");
    setDemandModalOpen(true);
  }

  function openEquipmentModal() {
    setEquipmentDraft({
      customer_id: form.customer_id,
      unit_id: 0,
      name: "",
      category: "",
      manufacturer: "",
      model: "",
      serial_number: ""
    });
    setEquipmentModalError("");
    setEquipmentModalOpen(true);
  }

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setWorkOrders(previewWorkOrders);
      setError("");
      return;
    }

    Promise.all([fetchCustomers(), fetchDemands(), fetchEquipments(), fetchUsers(), fetchWorkOrders()])
      .then(([customersData, demandsData, equipmentsData, usersData, workOrdersData]) => {
        setCustomers(customersData);
        setDemands(demandsData);
        setEquipments(equipmentsData);
        setUsers(usersData);
        setWorkOrders(workOrdersData);
      })
      .catch((err) => setError(err.message));
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const created = await createWorkOrder({
        ...form,
        demand_id: form.demand_id || null,
        equipment_id: form.equipment_id || null,
        technician_id: form.technician_id || null
      });
      setWorkOrders((prev) => [created, ...prev]);
      setForm({ customer_id: 0, demand_id: 0, equipment_id: 0, technician_id: 0, reported_issue: "", diagnosis: "", recommended_service: "", total_value: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar OS");
    }
  }

  function handleCustomerCreated(created: Customer) {
    setCustomers((prev) => [...prev, created].sort((a, b) => a.legal_name.localeCompare(b.legal_name)));
    setForm((prev) => ({ ...prev, customer_id: created.id }));
  }

  async function handleCreateDemand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDemandSaving(true);
    setDemandModalError("");
    try {
      const created = await createDemand({
        customer_id: demandDraft.customer_id,
        title: demandDraft.title,
        requester_name: demandDraft.requester_name || null,
        description: demandDraft.description || null,
        origin: "WHATSAPP",
        priority: "NORMAL"
      });
      setDemands((prev) => [created, ...prev]);
      setForm((prev) => ({ ...prev, customer_id: created.customer_id, demand_id: created.id }));
      setDemandModalOpen(false);
    } catch (err) {
      setDemandModalError(err instanceof Error ? err.message : "Erro ao criar demanda");
    } finally {
      setDemandSaving(false);
    }
  }

  async function handleCreateEquipment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEquipmentSaving(true);
    setEquipmentModalError("");
    try {
      const created = await createEquipment({
        customer_id: equipmentDraft.customer_id,
        unit_id: equipmentDraft.unit_id || null,
        name: equipmentDraft.name,
        category: equipmentDraft.category || "Equipamento",
        manufacturer: equipmentDraft.manufacturer || null,
        model: equipmentDraft.model || null,
        serial_number: equipmentDraft.serial_number || null,
        status: "ATIVO"
      });
      setEquipments((prev) => [created, ...prev]);
      setForm((prev) => ({ ...prev, customer_id: created.customer_id, equipment_id: created.id }));
      setEquipmentModalOpen(false);
    } catch (err) {
      setEquipmentModalError(err instanceof Error ? err.message : "Erro ao criar equipamento");
    } finally {
      setEquipmentSaving(false);
    }
  }

  return (
    <ProtectedPage>
      {() => (
        <div className="space-y-6">
          <PageHeader
            title="Ordens de servico"
            subtitle="Nucleo do atendimento tecnico conectando demanda, equipamento, diagnostico e valor."
            badge={<StatusPill tone="yellow">{workOrders.length} OS registradas</StatusPill>}
          />
          {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <div className="grid gap-4 xl:grid-cols-4">
            {[
              { label: "Abertas", value: workOrders.length.toString(), tone: "blue" as const },
              { label: "Execucao", value: workOrders.filter((item) => item.status === "EXECUCAO").length.toString(), tone: "yellow" as const },
              { label: "Aguardando peca", value: workOrders.filter((item) => item.status === "AGUARDANDO_PECA").length.toString(), tone: "slate" as const },
              { label: "Valor previsto", value: formatCurrency(workOrders.reduce((sum, item) => sum + item.total_value, 0)), tone: "green" as const }
            ].map((card) => (
              <div key={card.label} className="rounded-[24px] border border-white/70 bg-white/90 p-5 shadow-soft">
                <div className="text-xs uppercase tracking-wide text-slate-400">{card.label}</div>
                <div className="mt-3 text-3xl font-semibold text-slate-950">{card.value}</div>
                <div className="mt-3">
                  <StatusPill tone={card.tone}>{toneBadgeText(card.tone)}</StatusPill>
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-6 xl:grid-cols-[0.72fr_1.28fr]">
            <Panel title="Nova OS" description="Entrada rapida para chamados que ja precisam virar ordem de servico.">
              <form className="grid gap-3" onSubmit={handleSubmit}>
                <div className="flex gap-2">
                  <select className="h-11 min-w-0 flex-1 rounded-md border border-slate-300 px-3" value={form.customer_id || ""} onChange={(e) => setForm({ ...form, customer_id: Number(e.target.value), demand_id: 0, equipment_id: 0 })} required>
                    <option value="">Cliente</option>
                    {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.legal_name}</option>)}
                  </select>
                  <button className="grid h-11 w-11 shrink-0 place-items-center rounded-md border border-slate-300 bg-white text-slate-600 hover:border-brand-400 hover:text-brand-600" type="button" aria-label="Criar cliente" onClick={openCustomerModal}>
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex gap-2">
                  <select className="h-11 min-w-0 flex-1 rounded-md border border-slate-300 px-3" value={form.demand_id || ""} onChange={(e) => setForm({ ...form, demand_id: Number(e.target.value) })}>
                    <option value="">Demanda opcional</option>
                    {demands.filter((item) => !form.customer_id || item.customer_id === form.customer_id).map((demand) => <option key={demand.id} value={demand.id}>{demand.code} · {demand.title}</option>)}
                  </select>
                  <button className="grid h-11 w-11 shrink-0 place-items-center rounded-md border border-slate-300 bg-white text-slate-600 hover:border-brand-400 hover:text-brand-600" type="button" aria-label="Criar demanda" onClick={openDemandModal}>
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex gap-2">
                  <select className="h-11 min-w-0 flex-1 rounded-md border border-slate-300 px-3" value={form.equipment_id || ""} onChange={(e) => setForm({ ...form, equipment_id: Number(e.target.value) })}>
                    <option value="">Equipamento opcional</option>
                    {equipments.filter((item) => !form.customer_id || item.customer_id === form.customer_id).map((equipment) => <option key={equipment.id} value={equipment.id}>{equipment.name}</option>)}
                  </select>
                  <button className="grid h-11 w-11 shrink-0 place-items-center rounded-md border border-slate-300 bg-white text-slate-600 hover:border-brand-400 hover:text-brand-600" type="button" aria-label="Criar equipamento" onClick={openEquipmentModal}>
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <select className="h-11 rounded-md border border-slate-300 px-3" value={form.technician_id || ""} onChange={(e) => setForm({ ...form, technician_id: Number(e.target.value) })}>
                  <option value="">Tecnico</option>
                  {users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
                </select>
                <textarea className="min-h-24 rounded-md border border-slate-300 px-3 py-3" placeholder="Defeito relatado" value={form.reported_issue} onChange={(e) => setForm({ ...form, reported_issue: e.target.value })} />
                <textarea className="min-h-24 rounded-md border border-slate-300 px-3 py-3" placeholder="Diagnostico" value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} />
                <textarea className="min-h-24 rounded-md border border-slate-300 px-3 py-3" placeholder="Servico recomendado" value={form.recommended_service} onChange={(e) => setForm({ ...form, recommended_service: e.target.value })} />
                <input className="h-11 rounded-md border border-slate-300 px-3" type="number" min="0" step="0.01" placeholder="Valor previsto" value={form.total_value} onChange={(e) => setForm({ ...form, total_value: Number(e.target.value) })} />
                <button className="h-11 rounded-md bg-brand-600 px-4 text-sm font-semibold text-white" type="submit">
                  Abrir OS
                </button>
              </form>
            </Panel>

            <Panel title="Fila de OS" description="Busca, filtros e leitura rapida da operacao em andamento.">
              <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
                  <Search className="h-4 w-4 shrink-0" />
                  <span className="truncate">Buscar por OS, cliente, tecnico ou equipamento</span>
                </div>
                <div className="flex gap-2">
                  <button className="flex h-11 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600" type="button">
                    <Filter className="h-4 w-4" />
                    Status
                  </button>
                  <button className="flex h-11 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600" type="button">
                    <SlidersHorizontal className="h-4 w-4" />
                    Prioridade
                  </button>
                </div>
              </div>

              <div className="overflow-hidden rounded-[24px] border border-slate-100">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-medium">OS</th>
                      <th className="px-4 py-3 font-medium">Abertura</th>
                      <th className="px-4 py-3 font-medium">Diagnostico</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium">Pecas</th>
                      <th className="px-4 py-3 font-medium">Valor</th>
                      <th className="px-4 py-3 font-medium">Acoes</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    {workOrders.map((workOrder) => (
                      <tr key={workOrder.id} className="border-t border-slate-100">
                        <td className="px-4 py-4">
                          <Link className="font-mono text-sm font-semibold text-slate-900 hover:text-brand-600" href={`/work-orders/${workOrder.id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                            {workOrder.code}
                          </Link>
                          <div className="mt-1 text-xs text-slate-500">{workOrder.reported_issue || "Sem defeito relatado"}</div>
                        </td>
                        <td className="px-4 py-4 text-slate-600">{formatDateTime(workOrder.opened_at)}</td>
                        <td className="px-4 py-4 text-slate-600">{workOrder.diagnosis || "-"}</td>
                        <td className="px-4 py-4">
                          <StatusPill tone={workOrderStatusTone(workOrder.status)}>
                            {workOrderStatusLabel(workOrder.status)}
                          </StatusPill>
                        </td>
                        <td className="px-4 py-4">
                          <StatusPill tone={workOrderPartsStatusTone(workOrder.parts_status)}>
                            {workOrderPartsStatusLabel(workOrder.parts_status)}
                          </StatusPill>
                        </td>
                        <td className="px-4 py-4 font-semibold text-slate-900">{formatCurrency(workOrder.total_value)}</td>
                        <td className="px-4 py-4">
                          <a className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700" href={workOrderPdfUrl(workOrder.id)} target="_blank" rel="noreferrer">
                            PDF
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>

          <CustomerCreateModal open={customerModalOpen} onClose={() => setCustomerModalOpen(false)} onCreated={handleCustomerCreated} />

          <Modal open={demandModalOpen} onClose={() => setDemandModalOpen(false)} title="Nova demanda" description="Abra o chamado e vincule a OS depois, sem sair da tela." maxWidthClassName="max-w-xl">
            <form className="grid gap-3 sm:grid-cols-2" onSubmit={handleCreateDemand}>
              {demandModalError ? <div className="sm:col-span-2 rounded-2xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{demandModalError}</div> : null}
              <select className="h-12 rounded-2xl border border-slate-300 px-4 sm:col-span-2" value={demandDraft.customer_id || ""} onChange={(e) => setDemandDraft({ ...demandDraft, customer_id: Number(e.target.value) })} required>
                <option value="">Cliente</option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.legal_name}
                  </option>
                ))}
              </select>
              <input className="h-12 rounded-2xl border border-slate-300 px-4 sm:col-span-2" placeholder="Titulo do chamado" value={demandDraft.title} onChange={(e) => setDemandDraft({ ...demandDraft, title: e.target.value })} required />
              <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Solicitante" value={demandDraft.requester_name} onChange={(e) => setDemandDraft({ ...demandDraft, requester_name: e.target.value })} />
              <div className="hidden sm:block" />
              <textarea className="min-h-28 rounded-2xl border border-slate-300 px-4 py-3 sm:col-span-2" placeholder="Descricao do problema" value={demandDraft.description} onChange={(e) => setDemandDraft({ ...demandDraft, description: e.target.value })} />
              <button className="h-12 rounded-2xl bg-brand-600 px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70 sm:col-span-2" type="submit" disabled={demandSaving}>
                {demandSaving ? "Criando..." : "Criar demanda"}
              </button>
            </form>
          </Modal>

          <Modal open={equipmentModalOpen} onClose={() => setEquipmentModalOpen(false)} title="Novo equipamento" description="Cadastre o ativo e siga direto para a OS." maxWidthClassName="max-w-xl">
            <form className="grid gap-3 sm:grid-cols-2" onSubmit={handleCreateEquipment}>
              {equipmentModalError ? <div className="sm:col-span-2 rounded-2xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{equipmentModalError}</div> : null}
              <select className="h-12 rounded-2xl border border-slate-300 px-4 sm:col-span-2" value={equipmentDraft.customer_id || ""} onChange={(e) => setEquipmentDraft({ ...equipmentDraft, customer_id: Number(e.target.value) })} required>
                <option value="">Cliente</option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.legal_name}
                  </option>
                ))}
              </select>
              <input className="h-12 rounded-2xl border border-slate-300 px-4 sm:col-span-2" placeholder="Nome do equipamento" value={equipmentDraft.name} onChange={(e) => setEquipmentDraft({ ...equipmentDraft, name: e.target.value })} required />
              <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Categoria" value={equipmentDraft.category} onChange={(e) => setEquipmentDraft({ ...equipmentDraft, category: e.target.value })} required />
              <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Fabricante" value={equipmentDraft.manufacturer} onChange={(e) => setEquipmentDraft({ ...equipmentDraft, manufacturer: e.target.value })} />
              <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Modelo" value={equipmentDraft.model} onChange={(e) => setEquipmentDraft({ ...equipmentDraft, model: e.target.value })} />
              <input className="h-12 rounded-2xl border border-slate-300 px-4 sm:col-span-2" placeholder="Numero de serie" value={equipmentDraft.serial_number} onChange={(e) => setEquipmentDraft({ ...equipmentDraft, serial_number: e.target.value })} />
              <button className="h-12 rounded-2xl bg-brand-600 px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70 sm:col-span-2" type="submit" disabled={equipmentSaving}>
                {equipmentSaving ? "Criando..." : "Criar equipamento"}
              </button>
            </form>
          </Modal>
        </div>
      )}
    </ProtectedPage>
  );
}
