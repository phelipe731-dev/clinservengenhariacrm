"use client";

import { FormEvent, useEffect, useState } from "react";
import { CircleDollarSign, FileText, Percent, ReceiptText } from "lucide-react";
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
import { createQuote, fetchCustomers, fetchQuotes, fetchWorkOrders, openQuotePdf } from "@/lib/api";
import { getErrorMessage, settleObject } from "@/lib/async";
import { quoteStatusLabel, quoteStatusTone } from "@/lib/crm-display";
import { formatCurrency, formatDate } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import type { Customer, Quote, QuoteItem, WorkOrder } from "@/types/crm";

const emptyItem = (): QuoteItem => ({
  item_type: "SERVICO",
  description: "",
  quantity: 1,
  unit_cost: 0,
  unit_price: 0,
  discount_value: 0,
});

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
];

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
    concluded_at: null,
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
    concluded_at: null,
  },
];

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
      { id: 2, item_type: "SERVICO", description: "Regulagem e instalacao", quantity: 1, unit_cost: 0, unit_price: 1500, discount_value: 100 },
    ],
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
    items: [{ id: 3, item_type: "SERVICO", description: "Troca da resistencia", quantity: 1, unit_cost: 430, unit_price: 980, discount_value: 0 }],
  },
];

export default function QuotesPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [customerFilter, setCustomerFilter] = useState("ALL");
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedQuote, setSelectedQuote] = useState<Quote | null>(null);
  const [items, setItems] = useState<QuoteItem[]>([emptyItem(), emptyItem()]);
  const [form, setForm] = useState({
    customer_id: 0,
    work_order_id: 0,
    status: "RASCUNHO",
    valid_until: "",
    lead_time: "",
    notes: "",
    payment_terms: "",
    discount_value: 0,
  });

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        if (isLocalPreviewMode()) {
          setCustomers(previewCustomers);
          setWorkOrders(previewWorkOrders);
          setQuotes(previewQuotes);
          setError("");
          return;
        }

        const { data, errors } = await settleObject({
          customers: fetchCustomers(),
          workOrders: fetchWorkOrders(),
          quotes: fetchQuotes(),
        });
        if (data.customers) setCustomers(data.customers);
        if (data.workOrders) setWorkOrders(data.workOrders);
        if (data.quotes) setQuotes(data.quotes);

        if (errors.quotes) {
          setError(errors.quotes);
        } else {
          const warnings = [errors.customers, errors.workOrders].filter(Boolean);
          setError(warnings.length ? `Carga parcial: ${warnings.join(" | ")}` : "");
        }
      } catch (err) {
        setError(getErrorMessage(err, "Erro ao carregar orcamentos"));
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  function customerName(customerId: number): string {
    return customers.find((customer) => customer.id === customerId)?.trade_name || customers.find((customer) => customer.id === customerId)?.legal_name || "-";
  }

  function workOrderCode(workOrderId: number | null): string {
    if (!workOrderId) return "-";
    return workOrders.find((workOrder) => workOrder.id === workOrderId)?.code || `OS #${workOrderId}`;
  }

  function updateItem(index: number, field: keyof QuoteItem, value: string) {
    setItems((prev) =>
      prev.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]: field === "description" || field === "item_type" ? value : Number(value),
            }
          : item
      )
    );
  }

  function addItem() {
    setItems((prev) => [...prev, emptyItem()]);
  }

  function removeItem(index: number) {
    setItems((prev) => (prev.length === 1 ? prev : prev.filter((_, itemIndex) => itemIndex !== index)));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const created = await createQuote({
        ...form,
        work_order_id: form.work_order_id || null,
        valid_until: form.valid_until || null,
        items: items.filter((item) => item.description.trim()),
      });
      setQuotes((prev) => [created, ...prev]);
      setCreateModalOpen(false);
      setForm({ customer_id: 0, work_order_id: 0, status: "RASCUNHO", valid_until: "", lead_time: "", notes: "", payment_terms: "", discount_value: 0 });
      setItems([emptyItem(), emptyItem()]);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao criar orcamento"));
    } finally {
      setSaving(false);
    }
  }

  const filteredQuotes = quotes.filter((quote) => {
    const matchesSearch =
      !search ||
      `${quote.code} ${customerName(quote.customer_id)} ${workOrderCode(quote.work_order_id)} ${quote.items.map((item) => item.description).join(" ")} ${quote.payment_terms || ""}`
        .toLowerCase()
        .includes(search.toLowerCase());
    const matchesStatus = statusFilter === "ALL" || quote.status === statusFilter;
    const matchesCustomer = customerFilter === "ALL" || quote.customer_id === Number(customerFilter);
    return matchesSearch && matchesStatus && matchesCustomer;
  });

  const columns: DataTableColumn<Quote>[] = [
    {
      key: "code",
      header: "Orcamento",
      sortValue: (row) => row.code,
      render: (quote) => (
        <div>
          <div className="font-medium text-slate-900">{quote.code}</div>
          <div className="mt-1 text-xs text-slate-500">{customerName(quote.customer_id)}</div>
        </div>
      ),
    },
    {
      key: "work_order",
      header: "OS",
      render: (quote) => workOrderCode(quote.work_order_id),
    },
    {
      key: "items",
      header: "Itens",
      sortValue: (row) => row.items.length,
      render: (quote) => `${quote.items.length} item(ns)`,
    },
    {
      key: "margin",
      header: "Margem",
      sortValue: (row) => row.margin_percent,
      render: (quote) => `${quote.margin_percent.toFixed(1)}%`,
    },
    {
      key: "value",
      header: "Total",
      sortValue: (row) => row.total_value,
      render: (quote) => formatCurrency(quote.total_value),
    },
    {
      key: "status",
      header: "Status",
      render: (quote) => <StatusPill tone={quoteStatusTone(quote.status)}>{quoteStatusLabel(quote.status)}</StatusPill>,
    },
    {
      key: "actions",
      header: "Acoes",
      className: "w-[80px]",
      render: (quote) => (
        <div onClick={(event) => event.stopPropagation()}>
          <RowActionsMenu
            items={[
              {
                label: "Ver detalhes",
                onSelect: () => {
                  setSelectedQuote(quote);
                  setDrawerOpen(true);
                },
              },
              {
                label: "Abrir PDF",
                onSelect: () => {
                  openQuotePdf(quote.id).catch((err) => setError(getErrorMessage(err, "Erro ao abrir PDF")));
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
            title="Orcamentos"
            subtitle="Propostas vinculadas a OS com itens, custo, margem e PDF de envio."
            actions={
              <button className="button-primary" type="button" onClick={() => setCreateModalOpen(true)}>
                + Novo orcamento
              </button>
            }
          />

          {error ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <CompactMetrics
            items={[
              { label: "em pipeline", value: quotes.length, icon: FileText, tone: "blue" },
              { label: "aprovados", value: quotes.filter((quote) => quote.status === "APROVADO").length, icon: CircleDollarSign, tone: "green" },
              { label: "ticket medio", value: formatCurrency(quotes.reduce((sum, quote) => sum + quote.total_value, 0) / Math.max(quotes.length, 1)), icon: ReceiptText, tone: "default" },
              { label: "margem media", value: `${(quotes.reduce((sum, quote) => sum + quote.margin_percent, 0) / Math.max(quotes.length, 1)).toFixed(0)}%`, icon: Percent, tone: "yellow" },
            ]}
          />

          <DataToolbar
            search={<SearchInput value={search} onChange={setSearch} placeholder="Buscar orcamentos" />}
            filters={
              <>
                <select className="field-base h-10 min-w-[150px]" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="ALL">Status</option>
                  <option value="RASCUNHO">Rascunho</option>
                  <option value="ENVIADO">Enviado</option>
                  <option value="VISUALIZADO">Visualizado</option>
                  <option value="APROVADO">Aprovado</option>
                  <option value="RECUSADO">Recusado</option>
                  <option value="EXPIRADO">Expirado</option>
                </select>
                <select className="field-base h-10 min-w-[170px]" value={customerFilter} onChange={(event) => setCustomerFilter(event.target.value)}>
                  <option value="ALL">Cliente</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.legal_name}
                    </option>
                  ))}
                </select>
              </>
            }
          />

          <DataTable
            columns={columns}
            rows={filteredQuotes}
            rowKey={(quote) => quote.id}
            loading={loading}
            onRowClick={(quote) => {
              setSelectedQuote(quote);
              setDrawerOpen(true);
            }}
            renderMobileRow={(quote) => (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-slate-900">{quote.code}</div>
                    <div className="mt-1 text-xs text-slate-500">{customerName(quote.customer_id)}</div>
                  </div>
                  <div onClick={(event) => event.stopPropagation()}>
                    <RowActionsMenu
                      items={[
                        {
                          label: "Ver detalhes",
                          onSelect: () => {
                            setSelectedQuote(quote);
                            setDrawerOpen(true);
                          },
                        },
                      ]}
                    />
                  </div>
                </div>
                <div className="text-sm text-slate-600">{quote.items.length} item(ns) · {workOrderCode(quote.work_order_id)}</div>
                <div className="flex items-center justify-between gap-3">
                  <StatusPill tone={quoteStatusTone(quote.status)}>{quoteStatusLabel(quote.status)}</StatusPill>
                  <span className="text-sm font-medium text-slate-900">{formatCurrency(quote.total_value)}</span>
                </div>
              </div>
            )}
            emptyState={
              <EmptyState
                title="Nenhum orcamento encontrado"
                description="Crie a primeira proposta comercial para iniciar o pipeline."
                action={
                  <button className="button-primary" type="button" onClick={() => setCreateModalOpen(true)}>
                    + Novo orcamento
                  </button>
                }
              />
            }
          />

          <FormModal
            open={createModalOpen}
            onClose={() => setCreateModalOpen(false)}
            title="Novo orcamento"
            description="Monte a proposta comercial sem sair do fluxo operacional."
            maxWidthClassName="max-w-5xl"
            footer={
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button className="button-secondary" type="button" onClick={() => setCreateModalOpen(false)}>
                  Cancelar
                </button>
                <button className="button-primary" form="quote-form" type="submit" disabled={saving}>
                  {saving ? "Salvando..." : "Salvar orcamento"}
                </button>
              </div>
            }
          >
            <form id="quote-form" className="space-y-4" onSubmit={handleSubmit}>
              <div className="grid gap-3 sm:grid-cols-2">
                <select className="field-base" value={form.customer_id || ""} onChange={(event) => setForm({ ...form, customer_id: Number(event.target.value), work_order_id: 0 })} required>
                  <option value="">Cliente *</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.legal_name}
                    </option>
                  ))}
                </select>
                <select className="field-base" value={form.work_order_id || ""} onChange={(event) => setForm({ ...form, work_order_id: Number(event.target.value) })}>
                  <option value="">OS opcional</option>
                  {workOrders
                    .filter((workOrder) => !form.customer_id || workOrder.customer_id === form.customer_id)
                    .map((workOrder) => (
                      <option key={workOrder.id} value={workOrder.id}>
                        {workOrder.code}
                      </option>
                    ))}
                </select>
                <select className="field-base" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
                  <option value="RASCUNHO">Rascunho</option>
                  <option value="ENVIADO">Enviado</option>
                  <option value="VISUALIZADO">Visualizado</option>
                  <option value="APROVADO">Aprovado</option>
                </select>
                <input className="field-base" type="date" value={form.valid_until} onChange={(event) => setForm({ ...form, valid_until: event.target.value })} />
                <input className="field-base" placeholder="Prazo" value={form.lead_time} onChange={(event) => setForm({ ...form, lead_time: event.target.value })} />
                <input className="field-base" type="number" min="0" step="0.01" placeholder="Desconto global" value={form.discount_value} onChange={(event) => setForm({ ...form, discount_value: Number(event.target.value) })} />
                <textarea className="textarea-base min-h-24 sm:col-span-2" placeholder="Condicoes de pagamento" value={form.payment_terms} onChange={(event) => setForm({ ...form, payment_terms: event.target.value })} />
                <textarea className="textarea-base min-h-24 sm:col-span-2" placeholder="Observacoes comerciais" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">Itens do orcamento</div>
                    <div className="text-sm text-slate-500">Pecas, servicos, deslocamento e descontos por linha.</div>
                  </div>
                  <button className="button-secondary h-10" type="button" onClick={addItem}>
                    Adicionar item
                  </button>
                </div>

                {items.map((item, index) => (
                  <div key={`${item.description}-${index}`} className="surface-muted p-4">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <div className="text-sm font-medium text-slate-900">Item {index + 1}</div>
                      <button className="button-ghost h-8 px-2 text-rose-600 hover:bg-rose-50 hover:text-rose-700" type="button" onClick={() => removeItem(index)}>
                        Remover
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <select className="field-base" value={item.item_type} onChange={(event) => updateItem(index, "item_type", event.target.value)}>
                        <option value="SERVICO">Servico</option>
                        <option value="PECA">Peca</option>
                        <option value="PRODUTO">Produto</option>
                        <option value="DESLOCAMENTO">Deslocamento</option>
                      </select>
                      <input className="field-base sm:col-span-1 lg:col-span-3" placeholder="Descricao" value={item.description} onChange={(event) => updateItem(index, "description", event.target.value)} />
                      <input className="field-base" type="number" min="0" step="0.01" placeholder="Qtd" value={item.quantity} onChange={(event) => updateItem(index, "quantity", event.target.value)} />
                      <input className="field-base" type="number" min="0" step="0.01" placeholder="Custo" value={item.unit_cost} onChange={(event) => updateItem(index, "unit_cost", event.target.value)} />
                      <input className="field-base" type="number" min="0" step="0.01" placeholder="Preco" value={item.unit_price} onChange={(event) => updateItem(index, "unit_price", event.target.value)} />
                      <input className="field-base" type="number" min="0" step="0.01" placeholder="Desconto" value={item.discount_value} onChange={(event) => updateItem(index, "discount_value", event.target.value)} />
                    </div>
                  </div>
                ))}
              </div>
            </form>
          </FormModal>

          <DetailDrawer
            open={drawerOpen && Boolean(selectedQuote)}
            onClose={() => setDrawerOpen(false)}
            title={selectedQuote?.code || "Orcamento"}
            description="Consulta rapida dos itens, margem e vinculos comerciais."
            footer={
              selectedQuote ? (
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <button className="button-secondary" type="button" onClick={() => openQuotePdf(selectedQuote.id).catch((err) => setError(getErrorMessage(err, "Erro ao abrir PDF")))}>
                    Abrir PDF
                  </button>
                  <Link className="button-primary" href={`/quotes/${selectedQuote.id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                    Abrir detalhe completo
                  </Link>
                </div>
              ) : null
            }
          >
            {selectedQuote ? (
              <div className="space-y-4">
                <section className="grid gap-3 sm:grid-cols-2">
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Cliente</div>
                    <div className="mt-2 text-sm text-slate-900">{customerName(selectedQuote.customer_id)}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Status</div>
                    <div className="mt-2">
                      <StatusPill tone={quoteStatusTone(selectedQuote.status)}>{quoteStatusLabel(selectedQuote.status)}</StatusPill>
                    </div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">OS vinculada</div>
                    <div className="mt-2 text-sm text-slate-900">{workOrderCode(selectedQuote.work_order_id)}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Validade</div>
                    <div className="mt-2 text-sm text-slate-900">{selectedQuote.valid_until ? formatDate(selectedQuote.valid_until) : "Sem data"}</div>
                  </div>
                </section>

                <section className="grid gap-3 sm:grid-cols-3">
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Subtotal</div>
                    <div className="mt-2 text-sm font-semibold text-slate-900">{formatCurrency(selectedQuote.subtotal)}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Custo total</div>
                    <div className="mt-2 text-sm font-semibold text-slate-900">{formatCurrency(selectedQuote.total_cost)}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Margem</div>
                    <div className="mt-2 text-sm font-semibold text-slate-900">{selectedQuote.margin_percent.toFixed(1)}%</div>
                  </div>
                </section>

                <section>
                  <div className="mb-3 text-sm font-semibold text-slate-900">Itens</div>
                  <div className="space-y-3">
                    {selectedQuote.items.map((item, index) => (
                      <div key={`${item.description}-${index}`} className="surface p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <div className="font-medium text-slate-900">{item.description}</div>
                            <div className="mt-1 text-sm text-slate-500">
                              {item.item_type} · {item.quantity} un.
                            </div>
                          </div>
                          <div className="text-right text-sm">
                            <div className="font-semibold text-slate-900">{formatCurrency(item.quantity * item.unit_price - item.discount_value)}</div>
                            <div className="text-slate-500">custo {formatCurrency(item.quantity * item.unit_cost)}</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {selectedQuote.payment_terms ? (
                  <section className="surface p-4">
                    <div className="mb-2 text-sm font-semibold text-slate-900">Pagamento</div>
                    <div className="text-sm text-slate-600">{selectedQuote.payment_terms}</div>
                  </section>
                ) : null}

                {selectedQuote.notes ? (
                  <section className="surface p-4">
                    <div className="mb-2 text-sm font-semibold text-slate-900">Observacoes</div>
                    <div className="text-sm text-slate-600">{selectedQuote.notes}</div>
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
