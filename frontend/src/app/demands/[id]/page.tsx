"use client";

import { AlertTriangle, Building2, ClipboardList, LifeBuoy, Phone, UserRound } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { fetchDemandDetail } from "@/lib/api";
import { demandPriorityLabel, demandPriorityTone, demandStatusLabel, demandStatusTone, toneBadgeText } from "@/lib/crm-display";
import { formatDateTime } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import type { DemandDetail } from "@/types/crm";

const previewDemand: DemandDetail = {
  id: 1,
  code: "DEM-000201",
  customer_id: 1,
  unit_id: 11,
  equipment_id: 1,
  requester_name: "Fernanda",
  requester_phone: "(13) 99999-1100",
  title: "Autoclave com falha de aquecimento",
  description: "Equipamento parou no ciclo final e nao seca a carga.",
  origin: "WHATSAPP",
  priority: "URGENTE",
  status: "TRIAGEM",
  assigned_user_id: 5,
  created_by_user_id: 5,
  created_at: "2026-08-12T10:15:00Z",
  updated_at: "2026-08-12T10:30:00Z",
  customer_name: "Clinica Oral Prime Ltda",
  unit_name: "Unidade Gonzaga",
  equipment_name: "Autoclave Cristofoli 21L",
  assigned_user_name: "Ana Paula",
  created_by_user_name: "Ana Paula"
};

export default function DemandDetailPage() {
  const params = useParams<{ id: string }>();
  const demandId = Number(params.id);
  const [demand, setDemand] = useState<DemandDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setDemand(previewDemand);
      setError("");
      return;
    }
    fetchDemandDetail(demandId).then(setDemand).catch((err) => setError(err instanceof Error ? err.message : "Erro ao carregar demanda"));
  }, [demandId]);

  return (
    <ProtectedPage>
      {() => {
        if (!demand && !error) return <div className="text-sm text-slate-500">Carregando demanda...</div>;
        return (
          <div className="space-y-6">
            <PageHeader
              title={demand?.code || "Demanda"}
              subtitle={demand?.title || "Detalhe da demanda"}
              badge={demand ? <StatusPill tone={demandStatusTone(demand.status)}>{demandStatusLabel(demand.status)}</StatusPill> : undefined}
            />
            {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}
            {demand ? (
              <>
                <div className="grid gap-4 xl:grid-cols-4">
                  {[
                    { label: "Prioridade", value: demandPriorityLabel(demand.priority), icon: AlertTriangle, tone: demandPriorityTone(demand.priority) },
                    { label: "Responsavel", value: demand.assigned_user_name || "Nao definido", icon: UserRound, tone: "blue" as const },
                    { label: "Origem", value: demand.origin, icon: LifeBuoy, tone: "slate" as const },
                    { label: "Atualizada", value: formatDateTime(demand.updated_at), icon: ClipboardList, tone: "green" as const }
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
                  <Panel title="Contexto do chamado" description="Quem pediu, onde ocorreu e qual ativo foi citado.">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div><div className="text-xs uppercase text-slate-400">Cliente</div><div className="mt-1 text-sm font-medium text-slate-900">{demand.customer_name}</div></div>
                      <div><div className="text-xs uppercase text-slate-400">Unidade</div><div className="mt-1 text-sm text-slate-900">{demand.unit_name || "Nao vinculada"}</div></div>
                      <div><div className="text-xs uppercase text-slate-400">Equipamento</div><div className="mt-1 text-sm text-slate-900">{demand.equipment_name || "Nao informado"}</div></div>
                      <div><div className="text-xs uppercase text-slate-400">Criada em</div><div className="mt-1 text-sm text-slate-900">{formatDateTime(demand.created_at)}</div></div>
                    </div>
                    <div className="mt-5 rounded-[22px] border border-slate-200 bg-slate-50 p-4">
                      <div className="text-xs uppercase text-slate-400">Descricao</div>
                      <div className="mt-2 text-sm text-slate-700">{demand.description || "Sem descricao detalhada."}</div>
                    </div>
                  </Panel>

                  <Panel title="Contato e fluxo" description="Dados de origem e encaminhamento da demanda.">
                    <div className="space-y-4">
                      <div className="rounded-[22px] border border-slate-200 bg-white p-4">
                        <div className="flex items-center gap-3 text-sm font-medium text-slate-900"><Phone className="h-4 w-4 text-sky-700" /> Solicitante</div>
                        <div className="mt-2 text-sm text-slate-600">{demand.requester_name || "Nao informado"} · {demand.requester_phone || "Sem telefone"}</div>
                      </div>
                      <div className="rounded-[22px] border border-slate-200 bg-white p-4">
                        <div className="flex items-center gap-3 text-sm font-medium text-slate-900"><UserRound className="h-4 w-4 text-sky-700" /> Encaminhamento</div>
                        <div className="mt-2 text-sm text-slate-600">Criado por {demand.created_by_user_name || "usuario interno"} e em acompanhamento por {demand.assigned_user_name || "fila geral"}.</div>
                      </div>
                      <div className="rounded-[22px] border border-slate-200 bg-white p-4">
                        <div className="text-xs uppercase text-slate-400">Status atual</div>
                        <div className="mt-2"><StatusPill tone={demandStatusTone(demand.status)}>{demandStatusLabel(demand.status)}</StatusPill></div>
                      </div>
                    </div>
                  </Panel>
                </div>

                <div className="grid gap-6 xl:grid-cols-3">
                  <Panel title="Acoes rapidas">
                    <div className="grid gap-3">
                      <Link className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:text-brand-600" href={`/customers/${demand.customer_id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>Abrir cliente<Building2 className="h-4 w-4" /></Link>
                      {demand.equipment_id ? <Link className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:text-brand-600" href={`/equipments/${demand.equipment_id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>Abrir equipamento<ClipboardList className="h-4 w-4" /></Link> : null}
                      <Link className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:text-brand-600" href={`/agenda${isLocalPreviewMode() ? "?preview=1" : ""}`}>Ir para agenda<ClipboardList className="h-4 w-4" /></Link>
                      <Link className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:text-brand-600" href={`/work-orders${isLocalPreviewMode() ? "?preview=1" : ""}`}>Ver OS relacionadas<ClipboardList className="h-4 w-4" /></Link>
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
