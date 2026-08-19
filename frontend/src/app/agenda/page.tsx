"use client";

import { FormEvent, useEffect, useState } from "react";
import { CalendarDays, Clock3, UserRound, Wrench } from "lucide-react";
import Link from "next/link";

import { CompactMetrics } from "@/components/compact-metrics";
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
import { createScheduleEntry, fetchCustomers, fetchDemands, fetchScheduleEntries, fetchUsers } from "@/lib/api";
import { getErrorMessage, settleObject } from "@/lib/async";
import { scheduleStatusLabel, scheduleStatusTone, visitTypeLabel } from "@/lib/crm-display";
import { formatDateTime } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import type { CurrentUser } from "@/types/auth";
import type { Customer, Demand, ScheduleEntry } from "@/types/crm";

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
    contact_name: "Ricardo",
    contact_phone: null,
    notes: null,
    average_payment_term: "21 dias",
    created_at: "2026-08-09T09:30:00Z",
    is_active: true,
  },
  {
    id: 3,
    legal_name: "Consultorio Dr. Miguel",
    trade_name: "Dr. Miguel",
    document: "98.111.550/0001-22",
    state_registration: null,
    municipal_registration: null,
    phone: "(13) 3444-2211",
    email: "contato@drmiguel.com.br",
    address: "Rua Jacob Emerick, 200",
    city: "Sao Vicente",
    state: "SP",
    zip_code: null,
    customer_type: "CONSULTORIO",
    retains_iss: false,
    fiscal_notes: null,
    contact_name: "Miguel",
    contact_phone: null,
    notes: null,
    average_payment_term: "14 dias",
    created_at: "2026-08-08T15:15:00Z",
    is_active: true,
  },
];

const previewDemands: Demand[] = [
  { id: 1, code: "DEM-000201", customer_id: 1, unit_id: 11, equipment_id: 1, requester_name: "Fernanda", requester_phone: "(13) 99999-1100", title: "Autoclave com falha de aquecimento", description: "Equipamento parou no ciclo final e nao seca a carga.", origin: "WHATSAPP", priority: "URGENTE", status: "TRIAGEM", assigned_user_id: 5, created_by_user_id: 5, created_at: "2026-08-12T10:15:00Z", updated_at: "2026-08-12T10:15:00Z" },
  { id: 2, code: "DEM-000200", customer_id: 2, unit_id: 21, equipment_id: 2, requester_name: "Ricardo", requester_phone: "(13) 99999-2200", title: "Compressor com oscilacao de pressao", description: "Equipe relata perda de rendimento no bloco cirurgico.", origin: "TELEFONE", priority: "ALTA", status: "AGUARDANDO_ORCAMENTO", assigned_user_id: 2, created_by_user_id: 2, created_at: "2026-08-11T15:30:00Z", updated_at: "2026-08-11T16:00:00Z" },
  { id: 3, code: "DEM-000199", customer_id: 3, unit_id: 31, equipment_id: null, requester_name: "Miguel", requester_phone: "(13) 99999-3300", title: "Solicitacao de vistoria preventiva", description: "Cliente quer revisar cronograma da unidade.", origin: "EMAIL", priority: "NORMAL", status: "AGENDADA", assigned_user_id: 4, created_by_user_id: 5, created_at: "2026-08-10T09:00:00Z", updated_at: "2026-08-10T09:20:00Z" },
];

const previewUsers: CurrentUser[] = [
  { id: 2, name: "Rafael", email: "rafael@clinserv.com.br", role: "TECNICO", is_active: true, created_at: "2026-08-01T08:00:00Z" },
  { id: 3, name: "Marcos", email: "marcos@clinserv.com.br", role: "TECNICO", is_active: true, created_at: "2026-08-01T08:00:00Z" },
  { id: 4, name: "Camila", email: "camila@clinserv.com.br", role: "TECNICO", is_active: true, created_at: "2026-08-01T08:00:00Z" },
];

const previewAgendaEntries: ScheduleEntry[] = [
  { id: 1, title: "Preventiva · Cadeira odontologica", customer_id: 1, unit_id: null, equipment_id: 1, demand_id: 1, technician_id: 2, visit_type: "PREVENTIVA", status: "AGENDADO", start_at: "2026-08-12T11:30:00Z", end_at: null, address: "Clinica Oral Prime", notes: null, created_at: "2026-08-12T08:00:00Z" },
  { id: 2, title: "Corretiva · Autoclave Cristofoli", customer_id: 2, unit_id: null, equipment_id: 2, demand_id: 2, technician_id: 3, visit_type: "CORRETIVA", status: "EM_ANDAMENTO", start_at: "2026-08-12T13:15:00Z", end_at: null, address: "Hospital Sao Lucas", notes: "Cliente pediu contato 30 min antes da chegada.", created_at: "2026-08-12T08:10:00Z" },
  { id: 3, title: "Vistoria · Compressor Schulz", customer_id: 3, unit_id: null, equipment_id: null, demand_id: 3, technician_id: 4, visit_type: "VISTORIA", status: "AGENDADO", start_at: "2026-08-12T17:00:00Z", end_at: null, address: "Consultorio Dr. Miguel", notes: null, created_at: "2026-08-12T08:20:00Z" },
];

export default function AgendaPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [demands, setDemands] = useState<Demand[]>([]);
  const [users, setUsers] = useState<CurrentUser[]>([]);
  const [entries, setEntries] = useState<ScheduleEntry[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [technicianFilter, setTechnicianFilter] = useState("ALL");
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<ScheduleEntry | null>(null);
  const [form, setForm] = useState({
    title: "",
    customer_id: 0,
    demand_id: 0,
    technician_id: 0,
    visit_type: "VISITA_TECNICA",
    status: "AGENDADO",
    start_at: "",
  });

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        if (isLocalPreviewMode()) {
          setCustomers(previewCustomers);
          setDemands(previewDemands);
          setUsers(previewUsers);
          setEntries(previewAgendaEntries);
          setError("");
          return;
        }

        const { data, errors } = await settleObject({
          customers: fetchCustomers(),
          demands: fetchDemands(),
          users: fetchUsers(),
          entries: fetchScheduleEntries(),
        });
        if (data.customers) setCustomers(data.customers);
        if (data.demands) setDemands(data.demands);
        if (data.users) setUsers(data.users);
        if (data.entries) setEntries(data.entries);

        if (errors.entries) {
          setError(errors.entries);
        } else {
          const warnings = [errors.customers, errors.demands, errors.users].filter(Boolean);
          setError(warnings.length ? `Carga parcial: ${warnings.join(" | ")}` : "");
        }
      } catch (err) {
        setError(getErrorMessage(err, "Erro ao carregar agenda"));
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const created = await createScheduleEntry({
        ...form,
        demand_id: form.demand_id || null,
        technician_id: form.technician_id || null,
        start_at: new Date(form.start_at).toISOString(),
      });
      setEntries((prev) => [created, ...prev]);
      setCreateModalOpen(false);
      setForm({ title: "", customer_id: 0, demand_id: 0, technician_id: 0, visit_type: "VISITA_TECNICA", status: "AGENDADO", start_at: "" });
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao criar agenda"));
    } finally {
      setSaving(false);
    }
  }

  function customerName(customerId: number): string {
    return customers.find((customer) => customer.id === customerId)?.trade_name || customers.find((customer) => customer.id === customerId)?.legal_name || "-";
  }

  function technicianName(technicianId: number | null): string {
    if (!technicianId) return "-";
    return users.find((user) => user.id === technicianId)?.name || "-";
  }

  function demandSummary(demandId: number | null): string {
    if (!demandId) return "Sem demanda";
    const demand = demands.find((item) => item.id === demandId);
    return demand ? `${demand.code} · ${demand.title}` : `Demanda #${demandId}`;
  }

  const filteredEntries = entries.filter((entry) => {
    const matchesSearch =
      !search ||
      `${entry.title} ${customerName(entry.customer_id)} ${technicianName(entry.technician_id)} ${entry.address || ""} ${demandSummary(entry.demand_id)}`
        .toLowerCase()
        .includes(search.toLowerCase());
    const matchesStatus = statusFilter === "ALL" || entry.status === statusFilter;
    const matchesType = typeFilter === "ALL" || entry.visit_type === typeFilter;
    const matchesTechnician = technicianFilter === "ALL" || entry.technician_id === Number(technicianFilter);
    return matchesSearch && matchesStatus && matchesType && matchesTechnician;
  });

  const columns: DataTableColumn<ScheduleEntry>[] = [
    {
      key: "title",
      header: "Compromisso",
      sortValue: (row) => row.title,
      render: (entry) => (
        <div>
          <div className="font-medium text-slate-900">{entry.title}</div>
          <div className="mt-1 text-xs text-slate-500">{customerName(entry.customer_id)}</div>
        </div>
      ),
    },
    {
      key: "start_at",
      header: "Inicio",
      sortValue: (row) => row.start_at,
      render: (entry) => formatDateTime(entry.start_at),
    },
    {
      key: "technician",
      header: "Tecnico",
      render: (entry) => technicianName(entry.technician_id),
    },
    {
      key: "visit_type",
      header: "Tipo",
      render: (entry) => <StatusPill tone={entry.visit_type === "CORRETIVA" ? "yellow" : "blue"}>{visitTypeLabel(entry.visit_type)}</StatusPill>,
    },
    {
      key: "status",
      header: "Status",
      render: (entry) => <StatusPill tone={scheduleStatusTone(entry.status)}>{scheduleStatusLabel(entry.status)}</StatusPill>,
    },
    {
      key: "actions",
      header: "Acoes",
      className: "w-[80px]",
      render: (entry) => (
        <div onClick={(event) => event.stopPropagation()}>
          <RowActionsMenu
            items={[
              {
                label: "Ver detalhes",
                onSelect: () => {
                  setSelectedEntry(entry);
                  setDrawerOpen(true);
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
            title="Agenda"
            subtitle="Planeje visitas tecnicas, corretivas e vistoria com leitura rapida da equipe."
            actions={
              <button className="button-primary" type="button" onClick={() => setCreateModalOpen(true)}>
                + Novo compromisso
              </button>
            }
          />

          {error ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <CompactMetrics
            items={[
              { label: "compromissos", value: entries.length, icon: CalendarDays, tone: "blue" },
              { label: "em andamento", value: entries.filter((entry) => entry.status === "EM_ANDAMENTO").length, icon: Clock3, tone: "yellow" },
              { label: "tecnicos alocados", value: new Set(entries.map((entry) => entry.technician_id).filter(Boolean)).size, icon: UserRound, tone: "default" },
              { label: "corretivas", value: entries.filter((entry) => entry.visit_type === "CORRETIVA").length, icon: Wrench, tone: "green" },
            ]}
          />

          <DataToolbar
            search={<SearchInput value={search} onChange={setSearch} placeholder="Buscar agenda" />}
            filters={
              <>
                <select className="field-base h-10 min-w-[140px]" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="ALL">Status</option>
                  <option value="AGENDADO">Agendado</option>
                  <option value="EM_ANDAMENTO">Em andamento</option>
                  <option value="CONCLUIDO">Concluido</option>
                  <option value="CANCELADO">Cancelado</option>
                </select>
                <select className="field-base h-10 min-w-[160px]" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
                  <option value="ALL">Tipo de visita</option>
                  <option value="VISITA_TECNICA">Visita tecnica</option>
                  <option value="CORRETIVA">Corretiva</option>
                  <option value="PREVENTIVA">Preventiva</option>
                  <option value="VISTORIA">Vistoria</option>
                </select>
                <select className="field-base h-10 min-w-[150px]" value={technicianFilter} onChange={(event) => setTechnicianFilter(event.target.value)}>
                  <option value="ALL">Tecnico</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
              </>
            }
          />

          <DataTable
            columns={columns}
            rows={filteredEntries}
            rowKey={(entry) => entry.id}
            loading={loading}
            onRowClick={(entry) => {
              setSelectedEntry(entry);
              setDrawerOpen(true);
            }}
            renderMobileRow={(entry) => (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-slate-900">{entry.title}</div>
                    <div className="mt-1 text-xs text-slate-500">{formatDateTime(entry.start_at)}</div>
                  </div>
                  <div onClick={(event) => event.stopPropagation()}>
                    <RowActionsMenu
                      items={[
                        {
                          label: "Ver detalhes",
                          onSelect: () => {
                            setSelectedEntry(entry);
                            setDrawerOpen(true);
                          },
                        },
                      ]}
                    />
                  </div>
                </div>
                <div className="text-sm text-slate-600">{customerName(entry.customer_id)} · {technicianName(entry.technician_id)}</div>
                <div className="flex flex-wrap gap-2">
                  <StatusPill tone={entry.visit_type === "CORRETIVA" ? "yellow" : "blue"}>{visitTypeLabel(entry.visit_type)}</StatusPill>
                  <StatusPill tone={scheduleStatusTone(entry.status)}>{scheduleStatusLabel(entry.status)}</StatusPill>
                </div>
              </div>
            )}
            emptyState={
              <EmptyState
                title="Nenhum compromisso encontrado"
                description="Cadastre o primeiro atendimento para iniciar a agenda operacional."
                action={
                  <button className="button-primary" type="button" onClick={() => setCreateModalOpen(true)}>
                    + Novo compromisso
                  </button>
                }
              />
            }
          />

          <FormModal
            open={createModalOpen}
            onClose={() => setCreateModalOpen(false)}
            title="Novo compromisso"
            description="Agende visitas tecnicas, corretivas e vistorias."
            maxWidthClassName="max-w-3xl"
            footer={
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button className="button-secondary" type="button" onClick={() => setCreateModalOpen(false)}>
                  Cancelar
                </button>
                <button className="button-primary" form="schedule-entry-form" type="submit" disabled={saving}>
                  {saving ? "Agendando..." : "Salvar compromisso"}
                </button>
              </div>
            }
          >
            <form id="schedule-entry-form" className="space-y-4" onSubmit={handleSubmit}>
              <div className="grid gap-3 sm:grid-cols-2">
                <input className="field-base sm:col-span-2" placeholder="Titulo *" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required />
                <select className="field-base" value={form.customer_id || ""} onChange={(event) => setForm({ ...form, customer_id: Number(event.target.value), demand_id: 0 })} required>
                  <option value="">Cliente *</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.legal_name}
                    </option>
                  ))}
                </select>
                <select className="field-base" value={form.technician_id || ""} onChange={(event) => setForm({ ...form, technician_id: Number(event.target.value) })}>
                  <option value="">Tecnico</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
                <select className="field-base sm:col-span-2" value={form.demand_id || ""} onChange={(event) => setForm({ ...form, demand_id: Number(event.target.value) })}>
                  <option value="">Demanda opcional</option>
                  {demands
                    .filter((demand) => !form.customer_id || demand.customer_id === form.customer_id)
                    .map((demand) => (
                      <option key={demand.id} value={demand.id}>
                        {demand.code} · {demand.title}
                      </option>
                    ))}
                </select>
                <select className="field-base" value={form.visit_type} onChange={(event) => setForm({ ...form, visit_type: event.target.value })}>
                  <option value="VISITA_TECNICA">Visita tecnica</option>
                  <option value="CORRETIVA">Corretiva</option>
                  <option value="PREVENTIVA">Preventiva</option>
                  <option value="VISTORIA">Vistoria</option>
                </select>
                <select className="field-base" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
                  <option value="AGENDADO">Agendado</option>
                  <option value="EM_ANDAMENTO">Em andamento</option>
                  <option value="CONCLUIDO">Concluido</option>
                  <option value="CANCELADO">Cancelado</option>
                </select>
                <input className="field-base sm:col-span-2" type="datetime-local" value={form.start_at} onChange={(event) => setForm({ ...form, start_at: event.target.value })} required />
              </div>
            </form>
          </FormModal>

          <DetailDrawer
            open={drawerOpen && Boolean(selectedEntry)}
            onClose={() => setDrawerOpen(false)}
            title={selectedEntry?.title || "Compromisso"}
            description="Consulta rapida do atendimento agendado."
            footer={
              selectedEntry ? (
                <div className="flex justify-end">
                  <Link className="button-primary" href={`/agenda/${selectedEntry.id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                    Abrir agenda completa
                  </Link>
                </div>
              ) : null
            }
          >
            {selectedEntry ? (
              <div className="space-y-4">
                <section className="grid gap-3 sm:grid-cols-2">
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Cliente</div>
                    <div className="mt-2 text-sm text-slate-900">{customerName(selectedEntry.customer_id)}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Tecnico</div>
                    <div className="mt-2 text-sm text-slate-900">{technicianName(selectedEntry.technician_id)}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Inicio</div>
                    <div className="mt-2 text-sm text-slate-900">{formatDateTime(selectedEntry.start_at)}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Status</div>
                    <div className="mt-2">
                      <StatusPill tone={scheduleStatusTone(selectedEntry.status)}>{scheduleStatusLabel(selectedEntry.status)}</StatusPill>
                    </div>
                  </div>
                </section>

                <section className="surface p-4">
                  <div className="mb-2 text-sm font-semibold text-slate-900">Tipo de visita</div>
                  <div className="text-sm text-slate-600">{visitTypeLabel(selectedEntry.visit_type)}</div>
                </section>

                <section className="surface p-4">
                  <div className="mb-2 text-sm font-semibold text-slate-900">Endereco</div>
                  <div className="text-sm text-slate-600">{selectedEntry.address || "Endereco nao informado."}</div>
                </section>

                <section className="surface p-4">
                  <div className="mb-2 text-sm font-semibold text-slate-900">Demanda vinculada</div>
                  <div className="text-sm text-slate-600">{demandSummary(selectedEntry.demand_id)}</div>
                </section>

                {selectedEntry.notes ? (
                  <section className="surface p-4">
                    <div className="mb-2 text-sm font-semibold text-slate-900">Observacoes</div>
                    <div className="text-sm text-slate-600">{selectedEntry.notes}</div>
                  </section>
                ) : null}
              </div>
            ) : null}
          </DetailDrawer>
        </div>
      )}
    </ProtectedPage>
  );
}
