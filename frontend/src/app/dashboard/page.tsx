"use client";

import { useEffect, useState } from "react";
import { Activity, ArrowUpRight, CalendarClock, CircleDollarSign, ClipboardCheck, Wrench } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { fetchDashboard } from "@/lib/api";
import { toneBadgeText } from "@/lib/crm-display";
import { isLocalPreviewMode } from "@/lib/preview";
import type { DashboardMetric, DashboardResponse } from "@/types/dashboard";

const emptyDashboard: DashboardResponse = {
  operational: [],
  commercial: [],
  financial: [],
  attention: []
};

const previewDashboard: DashboardResponse = {
  operational: [
    { label: "Demandas abertas", value: "24", tone: "blue" },
    { label: "Atendimentos hoje", value: "11", tone: "slate" },
    { label: "OS em andamento", value: "18", tone: "yellow" },
    { label: "Itens com estoque baixo", value: "6", tone: "red" },
    { label: "Reservas ativas", value: "9", tone: "blue" }
  ],
  commercial: [
    { label: "Enviados", value: "12", tone: "blue" },
    { label: "Pendentes", value: "7", tone: "yellow" },
    { label: "Aprovados", value: "9", tone: "green" },
    { label: "Valor em orçamento", value: "R$ 52.800", tone: "slate" }
  ],
  financial: [
    { label: "Faturamento do mes", value: "R$ 38.450", tone: "green" },
    { label: "Compras em aberto", value: "R$ 14.900", tone: "yellow" },
    { label: "Compras vencidas", value: "3", tone: "red" },
    { label: "Margem real OS", value: "41%", tone: "blue" },
    { label: "Estoque reservado", value: "28,00", tone: "slate" }
  ],
  attention: [
    { title: "OS-000124 aguardando peca", detail: "Compressor Schulz parado ha 5 dias.", status: "aguardando" },
    { title: "Orcamento ORC-000091 sem retorno", detail: "Clinica Oral Prime · enviado ha 4 dias.", status: "pendente" },
    { title: "Preventiva atrasada", detail: "Hospital Sao Lucas · cadeira odontologica sala 3.", status: "atrasado" }
  ]
};

function MetricCard({ metric }: { metric: DashboardMetric }) {
  const iconMap = {
    blue: ClipboardCheck,
    slate: Activity,
    yellow: CalendarClock,
    red: ArrowUpRight,
    green: CircleDollarSign
  };
  const toneMap = {
    blue: "bg-sky-100 text-sky-700",
    slate: "bg-slate-100 text-slate-700",
    yellow: "bg-amber-100 text-amber-700",
    red: "bg-rose-100 text-rose-700",
    green: "bg-emerald-100 text-emerald-700"
  } as const;
  const Icon = iconMap[metric.tone];
  return (
    <div className="rounded-[24px] border border-white/70 bg-white/88 p-5 shadow-soft">
      <div className="flex items-start justify-between gap-4">
        <div className={`grid h-12 w-12 place-items-center rounded-2xl ${toneMap[metric.tone]}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="text-right text-xs text-slate-400">vs. semana</div>
      </div>
      <div className="mt-6 text-4xl font-semibold tracking-normal text-slate-950">{metric.value}</div>
      <div className="mt-2 text-sm text-slate-500">{metric.label}</div>
      <div className="mt-4">
        <StatusPill tone={metric.tone}>{toneBadgeText(metric.tone)}</StatusPill>
      </div>
    </div>
  );
}

function MetricSection({ title, metrics }: { title: string; metrics: DashboardMetric[] }) {
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-normal text-slate-500">{title}</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
        {metrics.map((metric) => (
          <MetricCard key={metric.label} metric={metric} />
        ))}
      </div>
    </section>
  );
}

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState<DashboardResponse>(emptyDashboard);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setDashboard(previewDashboard);
      setError("");
      return;
    }

    fetchDashboard()
      .then(setDashboard)
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Erro ao carregar dashboard");
      });
  }, []);

  return (
    <ProtectedPage>
      {() => (
        <>
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <PageHeader
              title="Dashboard"
              subtitle="Visao operacional da Clinserv com fila tecnica, agenda, OS e orcamentos."
              badge={<StatusPill tone="blue">Fase 1</StatusPill>}
            />
          </div>

          {error ? <div className="mb-4 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <div className="space-y-7">
            <MetricSection title="Operacional" metrics={dashboard.operational} />
            <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
              <Panel title="Receita mensal" description="Ultimos 6 meses · 2026">
                <div className="rounded-[24px] bg-[linear-gradient(180deg,rgba(3,105,161,0.08),rgba(3,105,161,0.01))] p-4">
                  <svg viewBox="0 0 520 220" className="h-56 w-full">
                    <defs>
                      <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
                        <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    {[20, 70, 120, 170].map((y) => (
                      <line key={y} x1="0" y1={y} x2="520" y2={y} stroke="#d8e4ef" strokeDasharray="4 6" />
                    ))}
                    <path
                      d="M0 160 C45 146, 60 120, 95 125 C140 132, 155 150, 198 145 C245 138, 266 88, 302 78 C338 68, 365 112, 410 102 C455 92, 478 65, 520 28 L520 220 L0 220 Z"
                      fill="url(#areaFill)"
                    />
                    <path
                      d="M0 160 C45 146, 60 120, 95 125 C140 132, 155 150, 198 145 C245 138, 266 88, 302 78 C338 68, 365 112, 410 102 C455 92, 478 65, 520 28"
                      fill="none"
                      stroke="#0369a1"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    <circle cx="302" cy="78" r="6" fill="#14b8a6" />
                    <circle cx="520" cy="28" r="7" fill="#0369a1" />
                  </svg>
                </div>
              </Panel>

              <Panel title="Resumo comercial" description="Pipeline e situacao atual das propostas">
                <div className="space-y-4">
                  <div className="rounded-[22px] border border-slate-100 bg-white p-4">
                    <div className="text-sm text-slate-500">Valor em orcamento</div>
                    <div className="mt-2 text-3xl font-semibold">{dashboard.commercial[3]?.value ?? "R$ 0,00"}</div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {dashboard.commercial.slice(0, 3).map((metric) => (
                      <div key={metric.label} className="rounded-[20px] border border-slate-100 bg-slate-50 p-4">
                        <div className="text-xs uppercase text-slate-400">{metric.label}</div>
                        <div className="mt-2 text-2xl font-semibold text-slate-900">{metric.value}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </Panel>
            </div>

            <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
              <Panel title="Ultimas OS" description="Atendimentos mais recentes da operacao">
                <div className="space-y-3">
                  {[
                    { code: "OS-000124", client: "Clinica Oral Prime", status: "Aguardando peca", tone: "yellow" as const },
                    { code: "OS-000123", client: "Hospital Sao Lucas", status: "Em atendimento", tone: "blue" as const },
                    { code: "OS-000122", client: "Consultorio Dr. Miguel", status: "Concluida", tone: "green" as const }
                  ].map((item) => (
                    <div key={item.code} className="flex items-center justify-between rounded-[20px] border border-slate-100 bg-white p-4">
                      <div>
                        <div className="font-mono text-sm font-semibold text-slate-900">{item.code}</div>
                        <div className="mt-1 text-sm text-slate-500">{item.client}</div>
                      </div>
                      <StatusPill tone={item.tone}>{item.status}</StatusPill>
                    </div>
                  ))}
                </div>
              </Panel>

              <Panel title="Agenda de hoje" description="Equipe tecnica e fila de visitas">
                <div className="space-y-3">
                  {[
                    { time: "08:30", title: "Preventiva · Cadeira odontologica", tech: "Rafael" },
                    { time: "10:15", title: "Corretiva · Autoclave Cristofoli", tech: "Marcos" },
                    { time: "14:00", title: "Vistoria · Compressor Schulz", tech: "Camila" }
                  ].map((item) => (
                    <div key={`${item.time}-${item.title}`} className="flex items-center gap-4 rounded-[20px] border border-slate-100 bg-white p-4">
                      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-mint-50 text-sm font-semibold text-mint-600">
                        <Wrench className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                        <div className="mt-1 text-sm text-slate-500">
                          {item.time} · {item.tech}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>

            <MetricSection title="Financeiro" metrics={dashboard.financial} />

            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-normal text-slate-500">Atencao necessaria</h2>
              <div className="overflow-hidden rounded-[28px] border border-white/70 bg-white/88 shadow-soft">
                {dashboard.attention.map((item) => (
                  <div key={item.title} className="flex flex-col gap-2 border-b border-slate-100 p-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="font-medium text-slate-900">{item.title}</div>
                      <div className="text-sm text-slate-500">{item.detail}</div>
                    </div>
                    <StatusPill tone="slate">{item.status}</StatusPill>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </ProtectedPage>
  );
}
