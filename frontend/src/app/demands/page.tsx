"use client";

import { AlertTriangle, CalendarClock, ClipboardList, KanbanSquare, List, ShieldAlert, TimerReset, Wrench } from "lucide-react";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

import { CompactMetrics } from "@/components/compact-metrics";
import { CustomerCreateModal } from "@/components/customer-create-modal";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { DataToolbar } from "@/components/data-toolbar";
import { DetailDrawer } from "@/components/detail-drawer";
import { EmptyState } from "@/components/empty-state";
import { FormModal } from "@/components/form-modal";
import { PageHeader } from "@/components/page-header";
import { ProtectedPage } from "@/components/protected-page";
import { RowActionsMenu } from "@/components/row-actions-menu";
import { SearchInput } from "@/components/search-input";
import { StatusPill } from "@/components/status-pill";
import { createDemand, fetchCustomers, fetchDemands, fetchEquipments, fetchUsers } from "@/lib/api";
import { getErrorMessage, settleObject } from "@/lib/async";
import { demandPriorityLabel, demandPriorityTone, demandStatusLabel, demandStatusTone } from "@/lib/crm-display";
import { buildWorkOrderCreateHref } from "@/lib/crm-links";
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
    state_registration: null,
    municipal_registration: null,
    phone: "(13) 3333-1100",
    email: "financeiro@oralprime.com.br",
    address: "Av. Ana Costa, 400",
    city: "Santos",
    state: "SP",
    zip_code: null,
    customer_type: "CLINICA",
    retains_iss: true,
    fiscal_notes: null,
    contact_name: "Fernanda",
    contact_phone: null,
    notes: null,
    average_payment_term: "28 dias",
    created_at: "2026-08-10T12:00:00Z",
    is_active: true,
  },
  {
    id: 2,
    legal_name: "Hospital Sao Lucas",
    trade_name: "Sao Lucas",
    document: "54.777.120/0001-31",
    state_registration: null,
    municipal_registration: null,
    phone: "(13) 3222-7777",
    email: "compras@saolucas.com.br",
    address: "Av. Kennedy, 1300",
    city: "Praia Grande",
    state: "SP",
    zip_code: null,
    customer_type: "HOSPITAL",
    retains_iss: false,
    fiscal_notes: null,
    contact_name: "Marcelo",
    contact_phone: null,
    notes: null,
    average_payment_term: "21 dias",
    created_at: "2026-08-09T09:30:00Z",
    is_active: true,
  },
];

const previewEquipments: Equipment[] = [
  { id: 1, customer_id: 1, unit_id: 11, name: "Autoclave Cristofoli 21L", category: "Autoclave", manufacturer: "Cristofoli", model: "Vitale 21", serial_number: "CR-21098", asset_tag: "EQ-001", status: "ATIVO", supplier_name: null, created_at: "2026-08-10T12:20:00Z" },
  { id: 2, customer_id: 2, unit_id: 21, name: "Compressor Schulz CSV 20", category: "Compressor", manufacturer: "Schulz", model: "CSV 20", serial_number: "SC-55109", asset_tag: "EQ-014", status: "AGUARDANDO_PECA", supplier_name: null, created_at: "2026-08-09T11:00:00Z" },
];

const previewUsers: CurrentUser[] = [
  { id: 2, name: "Rafael", email: "rafael@clinserv.com.br", role: "TECNICO", is_active: true, created_at: "2026-08-01T08:00:00Z" },
  { id: 3, name: "Marcos", email: "marcos@clinserv.com.br", role: "TECNICO", is_active: true, created_at: "2026-08-01T08:00:00Z" },
  { id: 5, name: "Ana Paula", email: "ana@clinserv.com.br", role: "GESTOR", is_active: true, created_at: "2026-08-01T08:00:00Z" },
];

const previewDemands: Demand[] = [
  { id: 1, code: "DEM-000201", customer_id: 1, unit_id: 11, equipment_id: 1, requester_name: "Fernanda", requester_phone: "(13) 99999-1100", title: "Autoclave com falha de aquecimento", description: "Equipamento parou no ciclo final e nao seca a carga.", origin: "WHATSAPP", priority: "URGENTE", status: "TRIAGEM", assigned_user_id: 5, created_by_user_id: 5, created_at: "2026-08-12T10:15:00Z", updated_at: "2026-08-12T10:15:00Z" },
  { id: 2, code: "DEM-000200", customer_id: 2, unit_id: 21, equipment_id: 2, requester_name: "Ricardo", requester_phone: "(13) 99999-2200", title: "Compressor com oscilacao de pressao", description: "Equipe relata perda de rendimento no bloco cirurgico.", origin: "TELEFONE", priority: "ALTA", status: "AGUARDANDO_ORCAMENTO", assigned_user_id: 2, created_by_user_id: 2, created_at: "2026-08-11T15:30:00Z", updated_at: "2026-08-11T16:00:00Z" },
  { id: 3, code: "DEM-000199", customer_id: 1, unit_id: 12, equipment_id: null, requester_name: "Bruna", requester_phone: "(13) 99999-3300", title: "Solicitacao de vistoria preventiva", description: "Cliente quer revisar cronograma do centro de esterilizacao.", origin: "EMAIL", priority: "NORMAL", status: "AGENDADA", assigned_user_id: 3, created_by_user_id: 5, created_at: "2026-08-10T09:00:00Z", updated_at: "2026-08-10T09:20:00Z" },
];

const kanbanGroups = [
  { label: "Triagem", statuses: ["NOVA", "TRIAGEM"] },
  { label: "Em espera", statuses: ["AGUARDANDO_DIAGNOSTICO", "AGUARDANDO_ORCAMENTO", "AGUARDANDO_APROVACAO", "AGUARDANDO_PECA"] },
  { label: "Atendimento", statuses: ["AGENDADA", "ATENDIMENTO", "EXECUCAO"] },
  { label: "Concluidas", statuses: ["CONCLUIDA", "CANCELADA"] },
];

export default function DemandsPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [users, setUsers] = useState<CurrentUser[]>([]);
  const [demands, setDemands] = useState<Demand[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"LIST" | "KANBAN">("LIST");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [ownerFilter, setOwnerFilter] = useState("ALL");
  const [originFilter, setOriginFilter] = useState("ALL");
  const [selectedDemand, setSelectedDemand] = useState<Demand | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [demandModalOpen, setDemandModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({
    customer_id: 0,
    equipment_id: 0,
    title: "",
    requester_name: "",
    requester_phone: "",
    priority: "NORMAL",
    origin: "WHATSAPP",
    description: "",
    assigned_user_id: 0,
  });

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        if (isLocalPreviewMode()) {
          setCustomers(previewCustomers);
          setEquipments(previewEquipments);
          setUsers(previewUsers);
          setDemands(previewDemands);
          setError("");
          return;
        }

        const { data, errors } = await settleObject({
          customers: fetchCustomers(),
          equipments: fetchEquipments(),
          users: fetchUsers(),
          demands: fetchDemands(),
        });
        if (data.customers) setCustomers(data.customers);
        if (data.equipments) setEquipments(data.equipments);
        if (data.users) setUsers(data.users);
        if (data.demands) setDemands(data.demands);

        if (errors.demands) {
          setError(errors.demands);
        } else {
          const warnings = [errors.customers, errors.equipments, errors.users].filter(Boolean);
          setError(warnings.length ? `Carga parcial: ${warnings.join(" | ")}` : "");
        }
      } catch (err) {
        setError(getErrorMessage(err, "Erro ao carregar demandas"));
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  function handleCustomerCreated(customer: Customer) {
    setCustomers((prev) => [...prev, customer].sort((left, right) => left.legal_name.localeCompare(right.legal_name)));
    setForm((prev) => ({ ...prev, customer_id: customer.id }));
  }

  async function handleCreateDemand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const created = await createDemand({
        ...form,
        equipment_id: form.equipment_id || null,
        assigned_user_id: form.assigned_user_id || null,
        requester_name: form.requester_name || null,
        requester_phone: form.requester_phone || null,
        description: form.description || null,
      });
      setDemands((prev) => [created, ...prev]);
      setDemandModalOpen(false);
      setForm({
        customer_id: 0,
        equipment_id: 0,
        title: "",
        requester_name: "",
        requester_phone: "",
        priority: "NORMAL",
        origin: "WHATSAPP",
        description: "",
        assigned_user_id: 0,
      });
    } catch (err) {
      setFormError(getErrorMessage(err, "Erro ao criar demanda"));
    } finally {
      setSaving(false);
    }
  }

  const filteredDemands = demands.filter((demand) => {
    const customer = customers.find((item) => item.id === demand.customer_id);
    const equipment = equipments.find((item) => item.id === demand.equipment_id);
    const owner = users.find((item) => item.id === demand.assigned_user_id);
    const matchesSearch =
      !search ||
      `${demand.code} ${demand.title} ${customer?.legal_name || ""} ${equipment?.name || ""} ${demand.requester_name || ""}`.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "ALL" || demand.status === statusFilter;
    const matchesPriority = priorityFilter === "ALL" || demand.priority === priorityFilter;
    const matchesOwner = ownerFilter === "ALL" || demand.assigned_user_id === Number(ownerFilter);
    const matchesOrigin = originFilter === "ALL" || demand.origin === originFilter;
    return matchesSearch && matchesStatus && matchesPriority && matchesOwner && matchesOrigin;
  });

  const columns: DataTableColumn<Demand>[] = [
    {
      key: "demand",
      header: "Demanda",
      sortValue: (row) => row.code,
      render: (demand) => (
        <div>
          <div className="font-medium text-slate-900">{demand.code}</div>
          <div className="mt-1 text-xs text-slate-500">{demand.title}</div>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Cliente",
      render: (demand) => customers.find((item) => item.id === demand.customer_id)?.trade_name || customers.find((item) => item.id === demand.customer_id)?.legal_name || "-",
    },
    {
      key: "equipment",
      header: "Equipamento",
      render: (demand) => equipments.find((item) => item.id === demand.equipment_id)?.name || "-",
    },
    {
      key: "requester",
      header: "Solicitante",
      render: (demand) => demand.requester_name || "-",
    },
    {
      key: "priority",
      header: "Prioridade",
      render: (demand) => <StatusPill tone={demandPriorityTone(demand.priority)}>{demandPriorityLabel(demand.priority)}</StatusPill>,
    },
    {
      key: "owner",
      header: "Responsavel",
      render: (demand) => users.find((item) => item.id === demand.assigned_user_id)?.name || "-",
    },
    {
      key: "opening",
      header: "Abertura",
      sortValue: (row) => row.created_at,
      render: (demand) => formatDateTime(demand.created_at),
    },
    {
      key: "status",
      header: "Status",
      render: (demand) => <StatusPill tone={demandStatusTone(demand.status)}>{demandStatusLabel(demand.status)}</StatusPill>,
    },
    {
      key: "actions",
      header: "Acoes",
      className: "w-[80px]",
      render: (demand) => (
        <div onClick={(event) => event.stopPropagation()}>
          <RowActionsMenu
            items={[
              {
                label: "Ver detalhes",
                onSelect: () => {
                  setSelectedDemand(demand);
                  setDrawerOpen(true);
                },
              },
              {
                label: "Criar OS",
                onSelect: () => {
                  window.location.href = buildWorkOrderCreateHref({
                    preview: isLocalPreviewMode(),
                    customerId: demand.customer_id,
                    unitId: demand.unit_id,
                    equipmentId: demand.equipment_id,
                    demandId: demand.id,
                  });
                },
              },
            ]}
          />
        </div>
      ),
    },
  ];

  return (
    <ProtectedPage>
      {() => (
        <div className="space-y-5">
          <PageHeader
            title="Demandas"
            subtitle="Acompanhe a fila operacional de chamados, triagem e pendencias."
            actions={
              <button className="button-primary" type="button" onClick={() => setDemandModalOpen(true)}>
                + Nova demanda
              </button>
            }
          />

          {error ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <CompactMetrics
            items={[
              { label: "abertas", value: demands.filter((item) => item.status !== "CONCLUIDA" && item.status !== "CANCELADA").length, icon: ClipboardList, tone: "blue" },
              { label: "urgentes", value: demands.filter((item) => item.priority === "URGENTE").length, icon: ShieldAlert, tone: "red" },
              { label: "em espera", value: demands.filter((item) => item.status.includes("AGUARDANDO")).length, icon: TimerReset, tone: "yellow" },
              { label: "em triagem", value: demands.filter((item) => item.status === "NOVA" || item.status === "TRIAGEM").length, icon: AlertTriangle, tone: "default" },
            ]}
          />

          <DataToolbar
            search={<SearchInput value={search} onChange={setSearch} placeholder="Buscar demandas" />}
            filters={
              <>
                <select className="field-base h-10 min-w-[140px]" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="ALL">Status</option>
                  {[...new Set(demands.map((demand) => demand.status))].map((status) => (
                    <option key={status} value={status}>
                      {demandStatusLabel(status)}
                    </option>
                  ))}
                </select>
                <select className="field-base h-10 min-w-[140px]" value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)}>
                  <option value="ALL">Prioridade</option>
                  <option value="BAIXA">Baixa</option>
                  <option value="NORMAL">Normal</option>
                  <option value="ALTA">Alta</option>
                  <option value="URGENTE">Urgente</option>
                </select>
                <select className="field-base h-10 min-w-[140px]" value={ownerFilter} onChange={(event) => setOwnerFilter(event.target.value)}>
                  <option value="ALL">Responsavel</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
                <select className="field-base h-10 min-w-[140px]" value={originFilter} onChange={(event) => setOriginFilter(event.target.value)}>
                  <option value="ALL">Canal</option>
                  {[...new Set(demands.map((demand) => demand.origin))].map((origin) => (
                    <option key={origin} value={origin}>
                      {origin}
                    </option>
                  ))}
                </select>
              </>
            }
            actions={
              <div className="inline-flex rounded-lg border border-slate-300 bg-white p-1">
                <button className={`button-ghost h-9 rounded-md ${viewMode === "LIST" ? "bg-slate-100 text-slate-900" : ""}`} type="button" onClick={() => setViewMode("LIST")}>
                  <List className="h-4 w-4" />
                  Lista
                </button>
                <button className={`button-ghost h-9 rounded-md ${viewMode === "KANBAN" ? "bg-slate-100 text-slate-900" : ""}`} type="button" onClick={() => setViewMode("KANBAN")}>
                  <KanbanSquare className="h-4 w-4" />
                  Kanban
                </button>
              </div>
            }
          />

          {viewMode === "LIST" ? (
            <DataTable
              columns={columns}
              rows={filteredDemands}
              rowKey={(demand) => demand.id}
              loading={loading}
              onRowClick={(demand) => {
                setSelectedDemand(demand);
                setDrawerOpen(true);
              }}
              renderMobileRow={(demand) => (
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-medium text-slate-900">{demand.code}</div>
                      <div className="mt-1 text-xs text-slate-500">{demand.title}</div>
                    </div>
                    <div onClick={(event) => event.stopPropagation()}>
                      <RowActionsMenu
                        items={[
                          {
                            label: "Ver detalhes",
                            onSelect: () => {
                              setSelectedDemand(demand);
                              setDrawerOpen(true);
                            },
                          },
                        ]}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <StatusPill tone={demandPriorityTone(demand.priority)}>{demandPriorityLabel(demand.priority)}</StatusPill>
                    <StatusPill tone={demandStatusTone(demand.status)}>{demandStatusLabel(demand.status)}</StatusPill>
                  </div>
                  <div className="text-xs text-slate-500">{formatDateTime(demand.created_at)}</div>
                </div>
              )}
              emptyState={
                <EmptyState
                  title="Nenhuma demanda registrada"
                  description="Registre a primeira demanda para iniciar a fila operacional de chamados."
                  action={
                    <button className="button-primary" type="button" onClick={() => setDemandModalOpen(true)}>
                      + Nova demanda
                    </button>
                  }
                />
              }
            />
          ) : (
            <div className="grid gap-4 xl:grid-cols-4">
              {kanbanGroups.map((group) => {
                const groupItems = filteredDemands.filter((demand) => group.statuses.includes(demand.status));
                return (
                  <section key={group.label} className="surface p-4">
                    <div className="mb-4 flex items-center justify-between">
                      <div className="text-sm font-semibold text-slate-900">{group.label}</div>
                      <StatusPill>{groupItems.length}</StatusPill>
                    </div>
                    <div className="space-y-3">
                      {groupItems.length ? (
                        groupItems.map((demand) => (
                          <button
                            key={demand.id}
                            className="surface w-full p-4 text-left hover:border-brand-300"
                            type="button"
                            onClick={() => {
                              setSelectedDemand(demand);
                              setDrawerOpen(true);
                            }}
                          >
                            <div className="font-medium text-slate-900">{demand.code}</div>
                            <div className="mt-1 text-sm text-slate-600">{demand.title}</div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <StatusPill tone={demandPriorityTone(demand.priority)}>{demandPriorityLabel(demand.priority)}</StatusPill>
                            </div>
                          </button>
                        ))
                      ) : (
                        <div className="rounded-lg border border-dashed border-slate-300 px-3 py-8 text-center text-sm text-slate-500">
                          Sem demandas neste estágio.
                        </div>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          <CustomerCreateModal open={customerModalOpen} onClose={() => setCustomerModalOpen(false)} onCreated={handleCustomerCreated} />

          <FormModal
            open={demandModalOpen}
            onClose={() => setDemandModalOpen(false)}
            title="Nova demanda"
            description="Registre o chamado para alimentar triagem, agenda e ordens de servico."
            maxWidthClassName="max-w-4xl"
            footer={
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                <button className="button-secondary" type="button" onClick={() => setCustomerModalOpen(true)}>
                  Novo cliente
                </button>
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <button className="button-secondary" type="button" onClick={() => setDemandModalOpen(false)}>
                    Cancelar
                  </button>
                  <button className="button-primary" form="demand-create-form" type="submit" disabled={saving}>
                    {saving ? "Salvando demanda..." : "Salvar demanda"}
                  </button>
                </div>
              </div>
            }
          >
            <form id="demand-create-form" className="space-y-4" onSubmit={handleCreateDemand}>
              {formError ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</div> : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <select className="field-base sm:col-span-2" value={form.customer_id || ""} onChange={(event) => setForm({ ...form, customer_id: Number(event.target.value), equipment_id: 0 })} required>
                  <option value="">Cliente *</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.legal_name}
                    </option>
                  ))}
                </select>
                <select className="field-base sm:col-span-2" value={form.equipment_id || ""} onChange={(event) => setForm({ ...form, equipment_id: Number(event.target.value) })}>
                  <option value="">Equipamento</option>
                  {equipments.filter((equipment) => !form.customer_id || equipment.customer_id === form.customer_id).map((equipment) => (
                    <option key={equipment.id} value={equipment.id}>
                      {equipment.name}
                    </option>
                  ))}
                </select>
                <input className="field-base sm:col-span-2" placeholder="Titulo do chamado *" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required />
                <input className="field-base" placeholder="Solicitante" value={form.requester_name} onChange={(event) => setForm({ ...form, requester_name: event.target.value })} />
                <input className="field-base" placeholder="Telefone do solicitante" value={form.requester_phone} onChange={(event) => setForm({ ...form, requester_phone: event.target.value })} />
                <select className="field-base" value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}>
                  <option value="BAIXA">Baixa</option>
                  <option value="NORMAL">Normal</option>
                  <option value="ALTA">Alta</option>
                  <option value="URGENTE">Urgente</option>
                </select>
                <select className="field-base" value={form.origin} onChange={(event) => setForm({ ...form, origin: event.target.value })}>
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="TELEFONE">Telefone</option>
                  <option value="EMAIL">E-mail</option>
                  <option value="CONTRATO">Contrato</option>
                  <option value="PRESENCIAL">Presencial</option>
                </select>
                <select className="field-base sm:col-span-2" value={form.assigned_user_id || ""} onChange={(event) => setForm({ ...form, assigned_user_id: Number(event.target.value) })}>
                  <option value="">Responsavel</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
                <textarea className="textarea-base min-h-28 sm:col-span-2" placeholder="Descricao do problema" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
              </div>
            </form>
          </FormModal>

          <DetailDrawer
            open={drawerOpen && Boolean(selectedDemand)}
            onClose={() => setDrawerOpen(false)}
            title={selectedDemand ? `${selectedDemand.code} · ${selectedDemand.title}` : "Demanda"}
            description="Consulta rapida do chamado, contexto operacional e proximas acoes."
            footer={
              selectedDemand ? (
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <Link className="button-secondary" href={`/agenda${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                    <CalendarClock className="h-4 w-4" />
                    Agendar
                  </Link>
                  <Link
                    className="button-secondary"
                    href={buildWorkOrderCreateHref({
                      preview: isLocalPreviewMode(),
                      customerId: selectedDemand.customer_id,
                      unitId: selectedDemand.unit_id,
                      equipmentId: selectedDemand.equipment_id,
                      demandId: selectedDemand.id,
                    })}
                  >
                    <Wrench className="h-4 w-4" />
                    Criar OS
                  </Link>
                  <Link className="button-primary" href={`/demands/${selectedDemand.id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                    Abrir demanda
                  </Link>
                </div>
              ) : null
            }
          >
            {selectedDemand ? (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <StatusPill tone={demandPriorityTone(selectedDemand.priority)}>{demandPriorityLabel(selectedDemand.priority)}</StatusPill>
                  <StatusPill tone={demandStatusTone(selectedDemand.status)}>{demandStatusLabel(selectedDemand.status)}</StatusPill>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Cliente</div>
                    <div className="mt-2 text-sm text-slate-900">{customers.find((item) => item.id === selectedDemand.customer_id)?.legal_name || "-"}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Equipamento</div>
                    <div className="mt-2 text-sm text-slate-900">{equipments.find((item) => item.id === selectedDemand.equipment_id)?.name || "Nao vinculado"}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Solicitante</div>
                    <div className="mt-2 text-sm text-slate-900">{selectedDemand.requester_name || "Nao informado"}</div>
                    <div className="mt-1 text-sm text-slate-500">{selectedDemand.requester_phone || "Sem telefone"}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Responsavel</div>
                    <div className="mt-2 text-sm text-slate-900">{users.find((item) => item.id === selectedDemand.assigned_user_id)?.name || "Nao definido"}</div>
                  </div>
                </div>
                <section className="surface p-4">
                  <div className="text-xs uppercase tracking-wide text-slate-400">Descricao</div>
                  <div className="mt-2 text-sm text-slate-700">{selectedDemand.description || "Sem descricao registrada."}</div>
                </section>
                <section className="surface p-4">
                  <div className="text-xs uppercase tracking-wide text-slate-400">Historico</div>
                  <div className="mt-2 text-sm text-slate-700">
                    Abertura em {formatDateTime(selectedDemand.created_at)} via {selectedDemand.origin}.
                  </div>
                </section>
              </div>
            ) : null}
          </DetailDrawer>
        </div>
      )}
    </ProtectedPage>
  );
}
