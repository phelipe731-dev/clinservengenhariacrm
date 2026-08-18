"use client";

import { FormEvent, useEffect, useState } from "react";
import { DollarSign, FileText, Percent, Search, TrendingUp } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { createQuote, fetchCustomers, fetchQuotes, fetchWorkOrders, quotePdfUrl } from "@/lib/api";
import { quoteStatusLabel, quoteStatusTone, toneBadgeText } from "@/lib/crm-display";
import { formatCurrency } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import type { Customer, Quote, QuoteItem, WorkOrder } from "@/types/crm";

const emptyItem = (): QuoteItem => ({
  item_type: "SERVICO",
  description: "",
  quantity: 1,
  unit_cost: 0,
  unit_price: 0,
  discount_value: 0
});

const previewQuotes: Quote[] = [
  {
    id: 1,
    code: "ORC-000091",
    customer_id: 1,
    work_order_id: 1,
    status: "ENVIADO",
    valid_until: "2026-08-19",
    lead_time: "5 dias uteis",
    notes: null,
    payment_terms: "28 dias",
    subtotal: 2280,
    discount_value: 100,
    total_value: 2180,
    total_cost: 1260,
    margin_percent: 42.2,
    created_at: "2026-08-12T09:20:00Z",
    items: [
      { id: 1, item_type: "PECA", description: "Pressostato", quantity: 1, unit_cost: 420, unit_price: 780, discount_value: 0 },
      { id: 2, item_type: "SERVICO", description: "Regulagem e instalacao", quantity: 1, unit_cost: 0, unit_price: 1500, discount_value: 100 }
    ]
  },
  {
    id: 2,
    code: "ORC-000090",
    customer_id: 2,
    work_order_id: 2,
    status: "APROVADO",
    valid_until: "2026-08-18",
    lead_time: "3 dias uteis",
    notes: null,
    payment_terms: "21 dias",
    subtotal: 980,
    discount_value: 0,
    total_value: 980,
    total_cost: 430,
    margin_percent: 56.12,
    created_at: "2026-08-11T15:10:00Z",
    items: [
      { id: 3, item_type: "SERVICO", description: "Troca da resistencia", quantity: 1, unit_cost: 430, unit_price: 980, discount_value: 0 }
    ]
  }
];

export default function QuotesPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [error, setError] = useState("");
  const [items, setItems] = useState<QuoteItem[]>([emptyItem(), emptyItem()]);
  const [form, setForm] = useState({
    customer_id: 0,
    work_order_id: 0,
    status: "RASCUNHO",
    valid_until: "",
    lead_time: "",
    notes: "",
    payment_terms: "",
    discount_value: 0
  });

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setQuotes(previewQuotes);
      setError("");
      return;
    }
    Promise.all([fetchCustomers(), fetchWorkOrders(), fetchQuotes()])
      .then(([customersData, workOrdersData, quotesData]) => {
        setCustomers(customersData);
        setWorkOrders(workOrdersData);
        setQuotes(quotesData);
      })
      .catch((err) => setError(err.message));
  }, []);

  function updateItem(index: number, field: keyof QuoteItem, value: string) {
    setItems((prev) =>
      prev.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]: field === "description" || field === "item_type" ? value : Number(value)
            }
          : item
      )
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const created = await createQuote({
        ...form,
        work_order_id: form.work_order_id || null,
        valid_until: form.valid_until || null,
        items: items.filter((item) => item.description.trim())
      });
      setQuotes((prev) => [created, ...prev]);
      setForm({ customer_id: 0, work_order_id: 0, status: "RASCUNHO", valid_until: "", lead_time: "", notes: "", payment_terms: "", discount_value: 0 });
      setItems([emptyItem(), emptyItem()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar orcamento");
    }
  }

  return (
    <ProtectedPage>
      {() => (
        <div className="space-y-6">
          <PageHeader
            title="Orcamentos"
            subtitle="Proposta vinculada a OS com itens, custo, margem e PDF de envio."
            badge={<StatusPill tone="green">{quotes.length} orcamentos</StatusPill>}
          />
          {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <div className="grid gap-4 xl:grid-cols-4">
            {[
              { label: "Em pipeline", value: quotes.length.toString(), icon: FileText, tone: "blue" as const },
              { label: "Aprovados", value: quotes.filter((item) => item.status === "APROVADO").length.toString(), icon: TrendingUp, tone: "green" as const },
              { label: "Ticket medio", value: formatCurrency(quotes.reduce((sum, item) => sum + item.total_value, 0) / Math.max(quotes.length, 1)), icon: DollarSign, tone: "slate" as const },
              { label: "Margem media", value: `${(quotes.reduce((sum, item) => sum + item.margin_percent, 0) / Math.max(quotes.length, 1)).toFixed(0)}%`, icon: Percent, tone: "yellow" as const }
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

          <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
            <Panel title="Novo orcamento" description="Monte a proposta sem sair do fluxo da OS.">
              <form className="grid gap-3" onSubmit={handleSubmit}>
                <select className="h-12 rounded-2xl border border-slate-300 px-4" value={form.customer_id || ""} onChange={(e) => setForm({ ...form, customer_id: Number(e.target.value), work_order_id: 0 })} required>
                  <option value="">Cliente</option>
                  {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.legal_name}</option>)}
                </select>
                <select className="h-12 rounded-2xl border border-slate-300 px-4" value={form.work_order_id || ""} onChange={(e) => setForm({ ...form, work_order_id: Number(e.target.value) })}>
                  <option value="">OS opcional</option>
                  {workOrders.filter((item) => !form.customer_id || item.customer_id === form.customer_id).map((workOrder) => <option key={workOrder.id} value={workOrder.id}>{workOrder.code}</option>)}
                </select>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input className="h-12 rounded-2xl border border-slate-300 px-4" type="date" value={form.valid_until} onChange={(e) => setForm({ ...form, valid_until: e.target.value })} />
                  <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Prazo" value={form.lead_time} onChange={(e) => setForm({ ...form, lead_time: e.target.value })} />
                </div>
                <textarea className="min-h-20 rounded-2xl border border-slate-300 px-4 py-3" placeholder="Condicoes de pagamento" value={form.payment_terms} onChange={(e) => setForm({ ...form, payment_terms: e.target.value })} />
                <input className="h-12 rounded-2xl border border-slate-300 px-4" type="number" min="0" step="0.01" placeholder="Desconto global" value={form.discount_value} onChange={(e) => setForm({ ...form, discount_value: Number(e.target.value) })} />
                <div className="space-y-3">
                  {items.map((item, index) => (
                    <div key={index} className="grid gap-3 rounded-[22px] border border-slate-200 bg-slate-50 p-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <select className="h-11 rounded-2xl border border-slate-300 px-3" value={item.item_type} onChange={(e) => updateItem(index, "item_type", e.target.value)}>
                          <option value="SERVICO">Servico</option>
                          <option value="PECA">Peca</option>
                          <option value="PRODUTO">Produto</option>
                          <option value="DESLOCAMENTO">Deslocamento</option>
                        </select>
                        <input className="h-11 rounded-2xl border border-slate-300 px-3" placeholder="Descricao" value={item.description} onChange={(e) => updateItem(index, "description", e.target.value)} />
                      </div>
                      <div className="grid gap-3 sm:grid-cols-4">
                        <input className="h-11 rounded-2xl border border-slate-300 px-3" type="number" min="0" step="0.01" placeholder="Qtd" value={item.quantity} onChange={(e) => updateItem(index, "quantity", e.target.value)} />
                        <input className="h-11 rounded-2xl border border-slate-300 px-3" type="number" min="0" step="0.01" placeholder="Custo" value={item.unit_cost} onChange={(e) => updateItem(index, "unit_cost", e.target.value)} />
                        <input className="h-11 rounded-2xl border border-slate-300 px-3" type="number" min="0" step="0.01" placeholder="Preco" value={item.unit_price} onChange={(e) => updateItem(index, "unit_price", e.target.value)} />
                        <input className="h-11 rounded-2xl border border-slate-300 px-3" type="number" min="0" step="0.01" placeholder="Desc." value={item.discount_value} onChange={(e) => updateItem(index, "discount_value", e.target.value)} />
                      </div>
                    </div>
                  ))}
                </div>
                <button className="h-12 rounded-2xl bg-brand-600 px-4 text-sm font-semibold text-white" type="submit">
                  Salvar orcamento
                </button>
              </form>
            </Panel>

            <Panel title="Pipeline comercial" description="Acompanhe ticket, margem e status de aprovacao.">
              <div className="mb-4 flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
                <Search className="h-4 w-4 shrink-0" />
                <span className="truncate">Buscar por orcamento, cliente, OS ou condicao comercial</span>
              </div>
              <div className="space-y-3">
                {quotes.map((quote) => (
                  <div key={quote.id} className="rounded-[22px] border border-slate-200 bg-white p-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <Link className="font-mono text-sm font-semibold text-slate-900 hover:text-brand-600" href={`/quotes/${quote.id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                          {quote.code}
                        </Link>
                        <div className="text-sm text-slate-500">{quote.items.length} itens · margem {quote.margin_percent}%{quote.work_order_id ? ` · OS #${quote.work_order_id}` : ""}</div>
                      </div>
                      <div className="flex gap-2">
                        <StatusPill tone={quoteStatusTone(quote.status)}>{quoteStatusLabel(quote.status)}</StatusPill>
                        <a className="rounded-md border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700" href={quotePdfUrl(quote.id)} target="_blank" rel="noreferrer">
                          PDF
                        </a>
                      </div>
                    </div>
                    <div className="mt-3 text-sm text-slate-600">{formatCurrency(quote.total_value)} · custo {formatCurrency(quote.total_cost)}</div>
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
