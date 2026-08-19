"use client";

import { CircleDollarSign, FileSpreadsheet, Percent, ReceiptText, Wrench } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { CompactMetrics } from "@/components/compact-metrics";
import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { fetchQuoteDetail, openQuotePdf } from "@/lib/api";
import { getErrorMessage } from "@/lib/async";
import { quoteStatusLabel, quoteStatusTone } from "@/lib/crm-display";
import { formatCurrency, formatDate } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import type { QuoteDetail } from "@/types/crm";

const previewQuote: QuoteDetail = {
  id: 1,
  code: "ORC-000091",
  customer_id: 1,
  work_order_id: 1,
  status: "ENVIADO",
  valid_until: "2026-08-19",
  lead_time: "5 dias uteis",
  notes: "Aprovacao condicionada ao aceite do financeiro.",
  payment_terms: "28 dias",
  subtotal: 2280,
  discount_value: 100,
  total_value: 2180,
  total_cost: 1260,
  margin_percent: 42.2,
  created_at: "2026-08-12T09:20:00Z",
  customer_name: "Clinica Oral Prime Ltda",
  work_order_code: "OS-000124",
  items: [
    { id: 1, item_type: "PECA", description: "Pressostato", quantity: 1, unit_cost: 420, unit_price: 780, discount_value: 0 },
    { id: 2, item_type: "SERVICO", description: "Regulagem e instalacao", quantity: 1, unit_cost: 0, unit_price: 1500, discount_value: 100 }
  ]
};

export default function QuoteDetailPage() {
  const params = useParams<{ id: string }>();
  const quoteId = Number(params.id);
  const [quote, setQuote] = useState<QuoteDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setQuote(previewQuote);
      setError("");
      return;
    }
    fetchQuoteDetail(quoteId).then(setQuote).catch((err) => setError(getErrorMessage(err, "Erro ao carregar orcamento")));
  }, [quoteId]);

  return (
    <ProtectedPage>
      {() => {
        if (!quote && !error) return <div className="text-sm text-slate-500">Carregando orcamento...</div>;
        return (
          <div className="space-y-6">
            <PageHeader
              title={quote?.code || "Orcamento"}
              subtitle="Visao comercial com itens, custos, margem e vinculo com a OS."
              badge={quote ? <StatusPill tone={quoteStatusTone(quote.status)}>{quoteStatusLabel(quote.status)}</StatusPill> : undefined}
            />
            {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}
            {quote ? (
              <>
                <CompactMetrics
                  items={[
                    { label: "total", value: formatCurrency(quote.total_value), icon: CircleDollarSign, tone: "green" },
                    { label: "margem", value: `${quote.margin_percent}%`, icon: Percent, tone: "blue" },
                    { label: "validade", value: quote.valid_until ? formatDate(quote.valid_until) : "Sem data", icon: ReceiptText, tone: "yellow" },
                    { label: "os vinculada", value: quote.work_order_code || "Sem OS", icon: Wrench, tone: "default" },
                  ]}
                />

                <div className="grid gap-6 xl:grid-cols-[0.92fr_1.08fr]">
                  <Panel title="Resumo comercial" description="Condicoes, prazo e contexto da proposta.">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div><div className="text-xs uppercase text-slate-400">Cliente</div><div className="mt-1 text-sm font-medium text-slate-900">{quote.customer_name}</div></div>
                      <div><div className="text-xs uppercase text-slate-400">Criado em</div><div className="mt-1 text-sm text-slate-900">{formatDate(quote.created_at)}</div></div>
                      <div><div className="text-xs uppercase text-slate-400">Prazo</div><div className="mt-1 text-sm text-slate-900">{quote.lead_time || "Nao definido"}</div></div>
                      <div><div className="text-xs uppercase text-slate-400">Pagamento</div><div className="mt-1 text-sm text-slate-900">{quote.payment_terms || "Nao informado"}</div></div>
                    </div>
                    <div className="mt-5 grid gap-3 sm:grid-cols-3">
                      <div className="surface-muted p-4"><div className="text-xs uppercase text-slate-400">Subtotal</div><div className="mt-2 text-sm font-semibold text-slate-900">{formatCurrency(quote.subtotal)}</div></div>
                      <div className="surface-muted p-4"><div className="text-xs uppercase text-slate-400">Desconto</div><div className="mt-2 text-sm font-semibold text-slate-900">{formatCurrency(quote.discount_value)}</div></div>
                      <div className="surface-muted p-4"><div className="text-xs uppercase text-slate-400">Custo</div><div className="mt-2 text-sm font-semibold text-slate-900">{formatCurrency(quote.total_cost)}</div></div>
                    </div>
                  </Panel>

                  <Panel title="Itens do orcamento" description="Composicao financeira da proposta enviada ao cliente.">
                    <div className="space-y-3">
                      {quote.items.map((item) => (
                        <div key={item.id ?? item.description} className="surface p-4">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <div className="font-medium text-slate-900">{item.description}</div>
                              <div className="mt-1 text-sm text-slate-500">{item.item_type} · {item.quantity} un.</div>
                            </div>
                            <div className="text-right text-sm">
                              <div className="font-semibold text-slate-900">{formatCurrency(item.quantity * item.unit_price - item.discount_value)}</div>
                              <div className="text-slate-500">custo {formatCurrency(item.quantity * item.unit_cost)}</div>
                            </div>
                          </div>
                        </div>
                      ))}
                      {quote.notes ? <div className="surface-muted p-4 text-sm text-slate-600">{quote.notes}</div> : null}
                    </div>
                  </Panel>
                </div>

                <div className="grid gap-6 xl:grid-cols-3">
                  <Panel title="Acoes rapidas">
                    <div className="grid gap-3">
                      <Link className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" href={`/customers/${quote.customer_id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>Abrir cliente<ReceiptText className="h-4 w-4" /></Link>
                      {quote.work_order_id ? <Link className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" href={`/work-orders/${quote.work_order_id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>Abrir OS vinculada<FileSpreadsheet className="h-4 w-4" /></Link> : <Link className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" href={`/work-orders${isLocalPreviewMode() ? "?preview=1" : ""}`}>Ver ordens de servico<FileSpreadsheet className="h-4 w-4" /></Link>}
                      <button className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" type="button" onClick={() => openQuotePdf(quote.id).catch((err) => setError(getErrorMessage(err, "Erro ao abrir PDF")))}>Abrir PDF<ReceiptText className="h-4 w-4" /></button>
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
