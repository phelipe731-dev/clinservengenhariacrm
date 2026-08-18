"use client";

import { FormEvent, useEffect, useState } from "react";
import { CalendarDays, Clock3, Filter, UserRound, Wrench } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { createScheduleEntry, fetchCustomers, fetchDemands, fetchScheduleEntries, fetchUsers } from "@/lib/api";
import { scheduleStatusLabel, scheduleStatusTone, toneBadgeText, visitTypeLabel } from "@/lib/crm-display";
import { formatDateTime } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import type { CurrentUser } from "@/types/auth";
import type { Customer, Demand, ScheduleEntry } from "@/types/crm";

const previewAgendaEntries: ScheduleEntry[] = [
  { id: 1, title: "Preventiva · Cadeira odontologica", customer_id: 1, unit_id: null, equipment_id: 1, demand_id: 1, technician_id: 2, visit_type: "PREVENTIVA", status: "AGENDADO", start_at: "2026-08-12T11:30:00Z", end_at: null, address: "Clinica Oral Prime", notes: null, created_at: "2026-08-12T08:00:00Z" },
  { id: 2, title: "Corretiva · Autoclave Cristofoli", customer_id: 2, unit_id: null, equipment_id: 2, demand_id: 2, technician_id: 3, visit_type: "CORRETIVA", status: "EM_ANDAMENTO", start_at: "2026-08-12T13:15:00Z", end_at: null, address: "Hospital Sao Lucas", notes: null, created_at: "2026-08-12T08:10:00Z" },
  { id: 3, title: "Vistoria · Compressor Schulz", customer_id: 3, unit_id: null, equipment_id: 3, demand_id: 3, technician_id: 4, visit_type: "VISTORIA", status: "AGENDADO", start_at: "2026-08-12T17:00:00Z", end_at: null, address: "Consultorio Dr. Miguel", notes: null, created_at: "2026-08-12T08:20:00Z" }
];

export default function AgendaPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [demands, setDemands] = useState<Demand[]>([]);
  const [users, setUsers] = useState<CurrentUser[]>([]);
  const [entries, setEntries] = useState<ScheduleEntry[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    title: "",
    customer_id: 0,
    demand_id: 0,
    technician_id: 0,
    visit_type: "VISITA_TECNICA",
    status: "AGENDADO",
    start_at: ""
  });

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setCustomers([]);
      setDemands([]);
      setUsers([
        { id: 2, name: "Rafael", email: "rafael@clinserv.com.br", role: "TECNICO" },
        { id: 3, name: "Marcos", email: "marcos@clinserv.com.br", role: "TECNICO" },
        { id: 4, name: "Camila", email: "camila@clinserv.com.br", role: "TECNICO" }
      ]);
      setEntries(previewAgendaEntries);
      setError("");
      return;
    }
    Promise.all([fetchCustomers(), fetchDemands(), fetchUsers(), fetchScheduleEntries()])
      .then(([customersData, demandsData, usersData, entriesData]) => {
        setCustomers(customersData);
        setDemands(demandsData);
        setUsers(usersData);
        setEntries(entriesData);
      })
      .catch((err) => setError(err.message));
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const created = await createScheduleEntry({
        ...form,
        demand_id: form.demand_id || null,
        technician_id: form.technician_id || null,
        start_at: new Date(form.start_at).toISOString()
      });
      setEntries((prev) => [created, ...prev]);
      setForm({ title: "", customer_id: 0, demand_id: 0, technician_id: 0, visit_type: "VISITA_TECNICA", status: "AGENDADO", start_at: "" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar agenda");
    }
  }

  return (
    <ProtectedPage>
      {() => (
        <div className="space-y-6">
          <PageHeader
            title="Agenda operacional"
            subtitle="Planejamento de visitas, corretivas e vistoria com tecnico responsavel."
            badge={<StatusPill tone="blue">{entries.length} compromissos</StatusPill>}
          />
          {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <div className="grid gap-4 xl:grid-cols-4">
            {[
              { label: "Hoje", value: entries.length.toString(), icon: CalendarDays, tone: "blue" as const },
              { label: "Em andamento", value: entries.filter((item) => item.status === "EM_ANDAMENTO").length.toString(), icon: Clock3, tone: "yellow" as const },
              { label: "Tecnicos alocados", value: "3", icon: UserRound, tone: "slate" as const },
              { label: "Corretivas", value: entries.filter((item) => item.visit_type === "CORRETIVA").length.toString(), icon: Wrench, tone: "green" as const }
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

          <div className="grid gap-6 xl:grid-cols-[0.82fr_1.18fr]">
            <Panel title="Novo compromisso" description="Entrada rapida para visitas tecnicas e reagendamentos.">
              <form className="grid gap-3" onSubmit={handleSubmit}>
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Titulo" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
                <select className="h-12 rounded-2xl border border-slate-300 px-4" value={form.customer_id || ""} onChange={(e) => setForm({ ...form, customer_id: Number(e.target.value) })} required>
                  <option value="">Cliente</option>
                  {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.legal_name}</option>)}
                </select>
                <select className="h-12 rounded-2xl border border-slate-300 px-4" value={form.demand_id || ""} onChange={(e) => setForm({ ...form, demand_id: Number(e.target.value) })}>
                  <option value="">Demanda opcional</option>
                  {demands.filter((item) => !form.customer_id || item.customer_id === form.customer_id).map((demand) => <option key={demand.id} value={demand.id}>{demand.code} · {demand.title}</option>)}
                </select>
                <select className="h-12 rounded-2xl border border-slate-300 px-4" value={form.technician_id || ""} onChange={(e) => setForm({ ...form, technician_id: Number(e.target.value) })}>
                  <option value="">Tecnico</option>
                  {users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
                </select>
                <div className="grid gap-3 sm:grid-cols-2">
                  <select className="h-12 rounded-2xl border border-slate-300 px-4" value={form.visit_type} onChange={(e) => setForm({ ...form, visit_type: e.target.value })}>
                    <option value="VISITA_TECNICA">Visita tecnica</option>
                    <option value="CORRETIVA">Corretiva</option>
                    <option value="PREVENTIVA">Preventiva</option>
                    <option value="VISTORIA">Vistoria</option>
                  </select>
                  <input className="h-12 rounded-2xl border border-slate-300 px-4" type="datetime-local" value={form.start_at} onChange={(e) => setForm({ ...form, start_at: e.target.value })} required />
                </div>
                <button className="h-12 rounded-2xl bg-brand-600 px-4 text-sm font-semibold text-white" type="submit">
                  Agendar
                </button>
              </form>
            </Panel>

            <Panel title="Proximos atendimentos" description="Leitura rapida da agenda do dia por tecnico e tipo de visita.">
              <div className="mb-4 flex items-center gap-2">
                <button className="flex h-11 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600" type="button">
                  <Filter className="h-4 w-4" />
                  Filtrar tecnico
                </button>
                <button className="flex h-11 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600" type="button">
                  <CalendarDays className="h-4 w-4" />
                  Hoje
                </button>
              </div>
              <div className="space-y-3">
                {entries.map((entry) => (
                  <div key={entry.id} className="rounded-[22px] border border-slate-200 bg-white p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                        <Link className="font-medium text-slate-900 hover:text-brand-600" href={`/agenda/${entry.id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                          {entry.title}
                        </Link>
                        <div className="mt-1 text-sm text-slate-500">{formatDateTime(entry.start_at)}</div>
                        <div className="mt-1 text-sm text-slate-400">{entry.address || "Endereco nao informado"}</div>
                      </div>
                      <div className="flex gap-2">
                        <StatusPill tone={entry.visit_type === "CORRETIVA" ? "yellow" : "blue"}>{visitTypeLabel(entry.visit_type)}</StatusPill>
                        <StatusPill tone={scheduleStatusTone(entry.status)}>{scheduleStatusLabel(entry.status)}</StatusPill>
                      </div>
                    </div>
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
