"use client";

import { useEffect, useState } from "react";
import { Activity, CalendarClock, CircleDollarSign, ClipboardCheck, TriangleAlert } from "lucide-react";

import { CompactMetrics } from "@/components/compact-metrics";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { fetchDashboard } from "@/lib/api";
import { getErrorMessage } from "@/lib/async";
import { isLocalPreviewMode } from "@/lib/preview";
import type { AttentionItem, DashboardMetric, DashboardResponse } from "@/types/dashboard";

const emptyDashboard: DashboardResponse = {
  operational: [],
  commercial: [],
  financial: [],
  attention: [],
};

const previewDashboard: DashboardResponse = {
  operational: [
    { label: "Demandas abertas", value: "24", tone: "blue" },
    { label: "Atendimentos hoje", value: "11", tone: "slate" },
    { label: "OS em andamento", value: "18", tone: "yellow" },
    { label: "Itens com estoque baixo", value: "6", tone: "red" },
    { label: "Reservas ativas", value: "9", tone: "blue" },
  ],
  commercial: [
    { label: "Enviados", value: "12", tone: "blue" },
    { label: "Pendentes", value: "7", tone: "yellow" },
    { label: "Aprovados", value: "9", tone: "green" },
    { label: "Valor em orçamento", value: "R$ 52.800", tone: "slate" },
  ],
  financial: [
    { label: "Faturamento do mes", value: "R$ 38.450", tone: "green" },
    { label: "Compras em aberto", value: "R$ 14.900", tone: "yellow" },
    { label: "Compras vencidas", value: "3", tone: "red" },
    { label: "Margem real OS", value: "41%", tone: "blue" },
    { label: "Estoque reservado", value: "28,00", tone: "slate" },
  ],
  attention: [
    { title: "OS-000124 aguardando peca", detail: "Compressor Schulz parado ha 5 dias.", status: "aguardando" },
    { title: "Orcamento ORC-000091 sem retorno", detail: "Clinica Oral Prime · enviado ha 4 dias.", status: "pendente" },
    { title: "Preventiva atrasada", detail: "Hospital Sao Lucas · cadeira odontologica sala 3.", status: "atrasado" },
  ],
};

function metricIcon(label: string) {
  const normalized = label.toLowerCase();
  if (normalized.includes("orcamento") || normalized.includes("enviado") || normalized.includes("aprovado")) return ClipboardCheck;
  if (normalized.includes("compra") || normalized.includes("faturamento") || normalized.includes("margem")) return CircleDollarSign;
  if (normalized.includes("estoque")) return TriangleAlert;
  if (normalized.includes("hoje") || normalized.includes("reserva")) return CalendarClock;
  return Activity;
}

function metricTone(metric: DashboardMetric): "default" | "blue" | "green" | "yellow" | "red" {
  if (metric.tone === "slate") return "default";
  return metric.tone;
}

function attentionTone(status: string): "blue" | "yellow" | "red" | "green" | "slate" {
  const normalized = status.toLowerCase();
  if (normalized.includes("atras")) return "red";
  if (normalized.includes("aguard")) return "yellow";
  if (normalized.includes("ok") || normalized.includes("normal")) return "green";
  if (normalized.includes("pend")) return "blue";
  return "slate";
}

function DashboardMetricSection({
  title,
  description,
  metrics,
}: {
  title: string;
  description: string;
  metrics: DashboardMetric[];
}) {
  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <p className="text-sm text-slate-500">{description}</p>
        </div>
        <StatusPill tone="blue">{metrics.length} indicadores</StatusPill>
      </div>
      <CompactMetrics
        items={metrics.map((metric) => ({
          label: metric.label.toLowerCase(),
          value: metric.value,
          icon: metricIcon(metric.label),
          tone: metricTone(metric),
        }))}
      />
    </section>
  );
}

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState<DashboardResponse>(emptyDashboard);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        if (isLocalPreviewMode()) {
          setDashboard(previewDashboard);
          setError("");
          return;
        }

        setDashboard(await fetchDashboard());
        setError("");
      } catch (err) {
        setError(getErrorMessage(err, "Erro ao carregar dashboard"));
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  const attentionColumns: DataTableColumn<AttentionItem>[] = [
    {
      key: "title",
      header: "Ponto de atencao",
      sortValue: (row) => row.title,
      render: (item) => (
        <div>
          <div className="font-medium text-slate-900">{item.title}</div>
          <div className="mt-1 text-xs text-slate-500">{item.detail}</div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Situacao",
      render: (item) => <StatusPill tone={attentionTone(item.status)}>{item.status}</StatusPill>,
    },
  ];

  return (
    <ProtectedPage>
      {() => (
        <div className="space-y-5">
          <PageHeader
            title="Dashboard"
            subtitle="Leitura operacional, comercial e financeira da Clinserv em um painel mais leve."
            badge={<StatusPill tone="blue">{dashboard.attention.length} alertas</StatusPill>}
          />

          {error ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <DashboardMetricSection title="Operacional" description="Fila tecnica, agenda do dia e saude da execucao." metrics={dashboard.operational} />
          <DashboardMetricSection title="Comercial" description="Andamento dos orcamentos e conversao recente." metrics={dashboard.commercial} />
          <DashboardMetricSection title="Financeiro" description="Receita, compras e leitura de margem." metrics={dashboard.financial} />

          <section className="space-y-3">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Atencao necessaria</h2>
                <p className="text-sm text-slate-500">Pendencias que merecem acompanhamento direto do time.</p>
              </div>
              <StatusPill tone={dashboard.attention.length ? "yellow" : "green"}>
                {dashboard.attention.length ? "Monitoramento ativo" : "Sem alertas"}
              </StatusPill>
            </div>

            <DataTable
              columns={attentionColumns}
              rows={dashboard.attention}
              rowKey={(item) => item.title}
              loading={loading}
              renderMobileRow={(item) => (
                <div className="space-y-3">
                  <div>
                    <div className="font-medium text-slate-900">{item.title}</div>
                    <div className="mt-1 text-sm text-slate-500">{item.detail}</div>
                  </div>
                  <StatusPill tone={attentionTone(item.status)}>{item.status}</StatusPill>
                </div>
              )}
              emptyState={<EmptyState title="Sem alertas no momento" description="O dashboard nao identificou pendencias criticas para acompanhamento." />}
            />
          </section>

          <section className="grid gap-3 lg:grid-cols-3">
            {[
              {
                title: "Leitura operacional",
                detail: dashboard.operational[0]?.label ? `${dashboard.operational[0].label}: ${dashboard.operational[0].value}` : "Sem leitura operacional disponivel.",
              },
              {
                title: "Leitura comercial",
                detail: dashboard.commercial[0]?.label ? `${dashboard.commercial[0].label}: ${dashboard.commercial[0].value}` : "Sem leitura comercial disponivel.",
              },
              {
                title: "Leitura financeira",
                detail: dashboard.financial[0]?.label ? `${dashboard.financial[0].label}: ${dashboard.financial[0].value}` : "Sem leitura financeira disponivel.",
              },
            ].map((item) => (
              <div key={item.title} className="surface p-4">
                <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                <div className="mt-2 text-sm text-slate-500">{item.detail}</div>
              </div>
            ))}
          </section>
        </div>
      )}
    </ProtectedPage>
  );
}
