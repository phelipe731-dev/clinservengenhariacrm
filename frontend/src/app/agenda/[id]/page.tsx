"use client";

import { CalendarDays, ClipboardList, MapPin, UserRound, Wrench } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { fetchScheduleEntryDetail } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import { scheduleStatusLabel, scheduleStatusTone, toneBadgeText, visitTypeLabel } from "@/lib/crm-display";
import type { ScheduleEntryDetail } from "@/types/crm";

const previewEntry: ScheduleEntryDetail = {
  id: 2,
  title: "Corretiva · Autoclave Cristofoli",
  customer_id: 2,
  unit_id: 21,
  equipment_id: 2,
  demand_id: 2,
  technician_id: 3,
  visit_type: "CORRETIVA",
  status: "EM_ANDAMENTO",
  start_at: "2026-08-12T13:15:00Z",
  end_at: null,
  address: "Hospital Sao Lucas",
  notes: "Cliente pediu contato 30 min antes da chegada.",
  created_at: "2026-08-12T08:10:00Z",
  customer_name: "Hospital Sao Lucas",
  unit_name: "Bloco Cirurgico",
  equipment_name: "Autoclave Cristofoli 21L",
  technician_name: "Marcos",
  demand_code: "DEM-000200"
};

export default function AgendaDetailPage() {
  const params = useParams<{ id: string }>();
  const entryId = Number(params.id);
  const [entry, setEntry] = useState<ScheduleEntryDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setEntry(previewEntry);
      setError("");
      return;
    }
    fetchScheduleEntryDetail(entryId).then(setEntry).catch((err) => setError(err instanceof Error ? err.message : "Erro ao carregar agenda"));
  }, [entryId]);

  return (
    <ProtectedPage>
      {() => {
        if (!entry && !error) return <div className="text-sm text-slate-500">Carregando compromisso...</div>;
        return (
          <div className="space-y-6">
            <PageHeader
              title={entry?.title || "Compromisso"}
              subtitle="Detalhe da visita com tecnico, endereco, demanda e ativo vinculado."
              badge={entry ? <StatusPill tone={scheduleStatusTone(entry.status)}>{scheduleStatusLabel(entry.status)}</StatusPill> : undefined}
            />
            {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}
            {entry ? (
              <>
                <div className="grid gap-4 xl:grid-cols-4">
                  {[
                    { label: "Tipo", value: visitTypeLabel(entry.visit_type), icon: CalendarDays, tone: "blue" as const },
                    { label: "Tecnico", value: entry.technician_name || "Nao definido", icon: UserRound, tone: "green" as const },
                    { label: "Demanda", value: entry.demand_code || "Sem demanda", icon: ClipboardList, tone: "yellow" as const },
                    { label: "Equipamento", value: entry.equipment_name || "Nao vinculado", icon: Wrench, tone: "slate" as const }
                  ].map((card) => {
                    const Icon = card.icon;
                    return (
                      <div key={card.label} className="rounded-[24px] border border-white/70 bg-white/90 p-5 shadow-soft">
                        <div className="flex items-center justify-between">
                          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-sky-50 text-sky-700"><Icon className="h-5 w-5" /></div>
                          <StatusPill tone={card.tone}>{toneBadgeText(card.tone)}</StatusPill>
                        </div>
                        <div className="mt-5 text-2xl font-semibold text-slate-950">{card.value}</div>
                        <div className="mt-2 text-sm text-slate-500">{card.label}</div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
                  <Panel title="Resumo da visita" description="Onde, quando e para quem a equipe vai atender.">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div><div className="text-xs uppercase text-slate-400">Cliente</div><div className="mt-1 text-sm font-medium text-slate-900">{entry.customer_name}</div></div>
                      <div><div className="text-xs uppercase text-slate-400">Unidade</div><div className="mt-1 text-sm text-slate-900">{entry.unit_name || "Nao vinculada"}</div></div>
                      <div><div className="text-xs uppercase text-slate-400">Inicio</div><div className="mt-1 text-sm text-slate-900">{formatDateTime(entry.start_at)}</div></div>
                      <div><div className="text-xs uppercase text-slate-400">Fim</div><div className="mt-1 text-sm text-slate-900">{formatDateTime(entry.end_at)}</div></div>
                    </div>
                    <div className="mt-5 rounded-[22px] border border-slate-200 bg-slate-50 p-4">
                      <div className="flex items-center gap-2 text-sm font-medium text-slate-900"><MapPin className="h-4 w-4 text-sky-700" /> Endereco</div>
                      <div className="mt-2 text-sm text-slate-600">{entry.address || "Endereco nao informado"}</div>
                    </div>
                  </Panel>

                  <Panel title="Orientacoes operacionais" description="Notas para alinhamento da equipe e do cliente.">
                    <div className="space-y-3">
                      <div className="rounded-[22px] border border-slate-200 bg-white p-4">
                        <div className="text-xs uppercase text-slate-400">Observacoes</div>
                        <div className="mt-2 text-sm text-slate-700">{entry.notes || "Sem orientacoes adicionais."}</div>
                      </div>
                      <div className="rounded-[22px] border border-slate-200 bg-white p-4">
                        <div className="text-xs uppercase text-slate-400">Status</div>
                        <div className="mt-2"><StatusPill tone={scheduleStatusTone(entry.status)}>{scheduleStatusLabel(entry.status)}</StatusPill></div>
                      </div>
                    </div>
                  </Panel>
                </div>

                <div className="grid gap-6 xl:grid-cols-3">
                  <Panel title="Acoes rapidas">
                    <div className="grid gap-3">
                      <Link className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:text-brand-600" href={`/customers/${entry.customer_id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>Abrir cliente<UserRound className="h-4 w-4" /></Link>
                      {entry.demand_id ? <Link className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:text-brand-600" href={`/demands/${entry.demand_id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>Abrir demanda<ClipboardList className="h-4 w-4" /></Link> : <Link className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:text-brand-600" href={`/demands${isLocalPreviewMode() ? "?preview=1" : ""}`}>Ver demandas<ClipboardList className="h-4 w-4" /></Link>}
                      {entry.equipment_id ? <Link className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:text-brand-600" href={`/equipments/${entry.equipment_id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>Abrir equipamento<Wrench className="h-4 w-4" /></Link> : <Link className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:text-brand-600" href={`/work-orders${isLocalPreviewMode() ? "?preview=1" : ""}`}>Ver OS<Wrench className="h-4 w-4" /></Link>}
                    </div>
                  </Panel>
                </div>
              </>
            ) : null}
          </div>
        );
      }}
    </ProtectedPage>
  );
}
