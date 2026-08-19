"use client";

import { FormEvent, useEffect, useState } from "react";
import { CircleDollarSign, PackageCheck, ShoppingCart, TriangleAlert } from "lucide-react";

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
import { createInstallmentPayment, createPurchase, fetchInventoryItems, fetchPurchases, fetchSuppliers, payPurchase, receivePurchase, reversePurchasePayment } from "@/lib/api";
import { getErrorMessage, settleObject } from "@/lib/async";
import { purchasePaymentLabel, purchasePaymentTone, purchaseStatusLabel, purchaseStatusTone } from "@/lib/crm-display";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import type { InventoryItem, Purchase, Supplier } from "@/types/crm";

const previewSuppliers: Supplier[] = [
  { id: 1, legal_name: "Dental Parts", document: "11.222.333/0001-44", contact_name: "Carlos", vendor_name: "Carlos", phone: "(13) 3333-2211", email: "vendas@dentalparts.com.br", address: null, lead_time_days: 7, notes: null, created_at: "2026-08-12T09:00:00Z" },
];

const previewItems: InventoryItem[] = [
  { id: 1, name: "Pressostato Schulz", sku: "PRS-001", category: "Peca", manufacturer: "Schulz", compatibility: null, default_cost: 120, default_price: 220, current_stock: 5, reserved_stock: 1, available_stock: 4, minimum_stock: 2, location: "A1", supplier_id: 1, supplier_name: "Dental Parts", unit: "un", notes: null, is_active: true, created_at: "2026-08-12T09:00:00Z" },
];

const previewPurchases: Purchase[] = [
  {
    id: 1,
    code: "CMP-000001",
    supplier_id: 1,
    supplier_name: "Dental Parts",
    status: "PEDIDO",
    notes: "Reposicao preventiva",
    total_value: 480,
    payment_due_date: "2026-08-20",
    created_at: "2026-08-12T10:00:00Z",
    received_at: null,
    paid_at: null,
    payment_status: "PENDENTE",
    paid_total: 0,
    outstanding_total: 480,
    items: [{ id: 1, purchase_id: 1, item_id: 1, quantity: 4, unit_cost: 120, total_cost: 480, item_name: "Pressostato Schulz", item_sku: "PRS-001" }],
    installments: [],
  },
  {
    id: 2,
    code: "CMP-000000",
    supplier_id: 1,
    supplier_name: "Dental Parts",
    status: "RECEBIDO",
    notes: "Compra parcelada de exemplo",
    total_value: 300,
    payment_due_date: "2026-08-10",
    created_at: "2026-08-05T10:00:00Z",
    received_at: "2026-08-06T09:00:00Z",
    paid_at: null,
    payment_status: "EM_ABERTO",
    paid_total: 60,
    outstanding_total: 240,
    items: [{ id: 2, purchase_id: 2, item_id: 1, quantity: 2, unit_cost: 150, total_cost: 300, item_name: "Pressostato Schulz", item_sku: "PRS-001" }],
    installments: [
      {
        id: 1,
        purchase_id: 2,
        sequence: 1,
        amount: 150,
        due_date: "2026-08-10",
        paid_amount: 60,
        remaining_amount: 90,
        paid_at: null,
        payments: [
          { id: 1, installment_id: 1, amount: 60, paid_at: "2026-08-12T10:00:00Z", notes: "Sinal", created_by_user_id: 1, created_by_user_name: "Admin", reversed_at: null, reversed_by_user_id: null, created_at: "2026-08-12T10:00:00Z" },
        ],
      },
      {
        id: 2,
        purchase_id: 2,
        sequence: 2,
        amount: 150,
        due_date: "2026-09-10",
        paid_amount: 0,
        remaining_amount: 150,
        paid_at: null,
        payments: [],
      },
    ],
  },
];

function buildInstallmentsPayload(purchase: Purchase, count: number): { amount: number; due_date: string }[] | undefined {
  if (count <= 1) return undefined;
  const base = purchase.payment_due_date ? new Date(`${purchase.payment_due_date}T00:00:00`) : new Date();
  const perInstallment = Math.round((purchase.total_value / count) * 100) / 100;
  const amounts = Array.from({ length: count }, () => perInstallment);
  const roundedSum = amounts.reduce((sum, value) => sum + value, 0);
  const diff = Math.round((purchase.total_value - roundedSum) * 100) / 100;
  amounts[amounts.length - 1] = Math.round((amounts[amounts.length - 1] + diff) * 100) / 100;
  return amounts.map((amount, index) => {
    const due = new Date(base);
    due.setDate(due.getDate() + index * 30);
    return { amount, due_date: due.toISOString().slice(0, 10) };
  });
}

export default function PurchasesPage() {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedPurchaseId, setSelectedPurchaseId] = useState<number | null>(null);
  const [form, setForm] = useState({ supplier_id: 0, notes: "", payment_due_date: "" });
  const [lines, setLines] = useState([{ item_id: 0, quantity: 1, unit_cost: 0 }]);
  const [installmentCounts, setInstallmentCounts] = useState<Record<number, number>>({});
  const [paymentDrafts, setPaymentDrafts] = useState<Record<number, number>>({});

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        if (isLocalPreviewMode()) {
          setPurchases(previewPurchases);
          setSuppliers(previewSuppliers);
          setItems(previewItems);
          setError("");
          return;
        }

        const { data, errors } = await settleObject({
          purchases: fetchPurchases(),
          suppliers: fetchSuppliers(),
          items: fetchInventoryItems(),
        });
        if (data.purchases) setPurchases(data.purchases);
        if (data.suppliers) setSuppliers(data.suppliers);
        if (data.items) setItems(data.items);

        if (errors.purchases) {
          setError(errors.purchases);
        } else {
          const warnings = [errors.suppliers, errors.items].filter(Boolean);
          setError(warnings.length ? `Carga parcial: ${warnings.join(" | ")}` : "");
        }
      } catch (err) {
        setError(getErrorMessage(err, "Erro ao carregar compras"));
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  const selectedPurchase = purchases.find((purchase) => purchase.id === selectedPurchaseId) || null;

  const filteredPurchases = purchases.filter((purchase) => {
    const matchesSearch =
      !search ||
      `${purchase.code} ${purchase.supplier_name} ${purchase.items.map((item) => item.item_name).join(" ")} ${purchase.notes || ""}`
        .toLowerCase()
        .includes(search.toLowerCase());
    const matchesStatus = statusFilter === "ALL" || purchase.status === statusFilter;
    const matchesPayment = paymentFilter === "ALL" || purchase.payment_status === paymentFilter;
    return matchesSearch && matchesStatus && matchesPayment;
  });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const created = await createPurchase({
        supplier_id: form.supplier_id,
        status: "PEDIDO",
        notes: form.notes || null,
        payment_due_date: form.payment_due_date || null,
        items: lines
          .filter((line) => line.item_id && line.quantity > 0)
          .map((line) => ({ item_id: line.item_id, quantity: line.quantity, unit_cost: line.unit_cost })),
      });
      setPurchases((prev) => [created, ...prev]);
      setForm({ supplier_id: 0, notes: "", payment_due_date: "" });
      setLines([{ item_id: 0, quantity: 1, unit_cost: 0 }]);
      setCreateModalOpen(false);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao criar compra"));
    } finally {
      setSaving(false);
    }
  }

  async function handleReceive(purchase: Purchase) {
    try {
      const installments = buildInstallmentsPayload(purchase, installmentCounts[purchase.id] || 1);
      const updated = await receivePurchase(purchase.id, installments ? { installments } : {});
      setPurchases((prev) => prev.map((item) => (item.id === purchase.id ? updated : item)));
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao receber compra"));
    }
  }

  async function handlePay(purchaseId: number) {
    try {
      const updated = await payPurchase(purchaseId);
      setPurchases((prev) => prev.map((purchase) => (purchase.id === purchaseId ? updated : purchase)));
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao quitar compra"));
    }
  }

  async function handleRegisterPayment(event: FormEvent<HTMLFormElement>, purchaseId: number, installmentId: number) {
    event.preventDefault();
    const amount = paymentDrafts[installmentId];
    if (!amount || amount <= 0) return;
    try {
      const updated = await createInstallmentPayment(purchaseId, installmentId, { amount });
      setPurchases((prev) => prev.map((purchase) => (purchase.id === purchaseId ? updated : purchase)));
      setPaymentDrafts((prev) => ({ ...prev, [installmentId]: 0 }));
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao registrar pagamento"));
    }
  }

  async function handleReversePayment(purchaseId: number, paymentId: number) {
    try {
      const updated = await reversePurchasePayment(purchaseId, paymentId);
      setPurchases((prev) => prev.map((purchase) => (purchase.id === purchaseId ? updated : purchase)));
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao reverter pagamento"));
    }
  }

  function addLine() {
    setLines((prev) => [...prev, { item_id: 0, quantity: 1, unit_cost: 0 }]);
  }

  function removeLine(index: number) {
    setLines((prev) => (prev.length === 1 ? prev : prev.filter((_, lineIndex) => lineIndex !== index)));
  }

  const columns: DataTableColumn<Purchase>[] = [
    {
      key: "purchase",
      header: "Compra",
      sortValue: (row) => row.code,
      render: (purchase) => (
        <div>
          <div className="font-medium text-slate-900">{purchase.code}</div>
          <div className="mt-1 text-xs text-slate-500">{purchase.supplier_name}</div>
        </div>
      ),
    },
    {
      key: "created_at",
      header: "Criada em",
      sortValue: (row) => row.created_at,
      render: (purchase) => formatDateTime(purchase.created_at),
    },
    {
      key: "items",
      header: "Itens",
      sortValue: (row) => row.items.length,
      render: (purchase) => `${purchase.items.length} item(ns)`,
    },
    {
      key: "status",
      header: "Operacao",
      render: (purchase) => <StatusPill tone={purchaseStatusTone(purchase.status)}>{purchaseStatusLabel(purchase.status)}</StatusPill>,
    },
    {
      key: "payment_status",
      header: "Financeiro",
      render: (purchase) => <StatusPill tone={purchasePaymentTone(purchase.payment_status)}>{purchasePaymentLabel(purchase.payment_status)}</StatusPill>,
    },
    {
      key: "total",
      header: "Total",
      sortValue: (row) => row.total_value,
      render: (purchase) => formatCurrency(purchase.total_value),
    },
    {
      key: "actions",
      header: "Acoes",
      className: "w-[80px]",
      render: (purchase) => (
        <div onClick={(event) => event.stopPropagation()}>
          <RowActionsMenu
            items={[
              {
                label: "Ver detalhes",
                onSelect: () => {
                  setSelectedPurchaseId(purchase.id);
                  setDrawerOpen(true);
                },
              },
              {
                label: "Receber compra",
                disabled: Boolean(purchase.received_at),
                onSelect: () => handleReceive(purchase),
              },
              {
                label: "Quitar tudo",
                disabled: !purchase.received_at || purchase.payment_status === "PAGO",
                onSelect: () => handlePay(purchase.id),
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
            title="Compras"
            subtitle="Pedidos de pecas e produtos com acompanhamento de recebimento e pagamento."
            actions={
              <button className="button-primary" type="button" onClick={() => setCreateModalOpen(true)}>
                + Nova compra
              </button>
            }
          />

          {error ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <CompactMetrics
            items={[
              { label: "compras", value: purchases.length, icon: ShoppingCart, tone: "blue" },
              { label: "recebidas", value: purchases.filter((purchase) => purchase.received_at).length, icon: PackageCheck, tone: "green" },
              { label: "financeiro em aberto", value: purchases.filter((purchase) => purchase.payment_status === "EM_ABERTO").length, icon: CircleDollarSign, tone: "yellow" },
              { label: "vencidas", value: purchases.filter((purchase) => purchase.payment_status === "VENCIDO").length, icon: TriangleAlert, tone: "red" },
            ]}
          />

          <DataToolbar
            search={<SearchInput value={search} onChange={setSearch} placeholder="Buscar compras" />}
            filters={
              <>
                <select className="field-base h-10 min-w-[150px]" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="ALL">Status operacional</option>
                  <option value="COTACAO">Cotacao</option>
                  <option value="PEDIDO">Pedido</option>
                  <option value="APROVADO">Aprovado</option>
                  <option value="PAGO">Pago</option>
                  <option value="ENVIADO">Enviado</option>
                  <option value="RECEBIDO">Recebido</option>
                  <option value="CANCELADO">Cancelado</option>
                </select>
                <select className="field-base h-10 min-w-[150px]" value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value)}>
                  <option value="ALL">Status financeiro</option>
                  <option value="PENDENTE">Sem financeiro</option>
                  <option value="EM_ABERTO">Em aberto</option>
                  <option value="VENCIDO">Vencido</option>
                  <option value="PAGO">Pago</option>
                </select>
              </>
            }
          />

          <DataTable
            columns={columns}
            rows={filteredPurchases}
            rowKey={(purchase) => purchase.id}
            loading={loading}
            onRowClick={(purchase) => {
              setSelectedPurchaseId(purchase.id);
              setDrawerOpen(true);
            }}
            renderMobileRow={(purchase) => (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-slate-900">{purchase.code}</div>
                    <div className="mt-1 text-xs text-slate-500">{purchase.supplier_name}</div>
                  </div>
                  <div onClick={(event) => event.stopPropagation()}>
                    <RowActionsMenu
                      items={[
                        {
                          label: "Ver detalhes",
                          onSelect: () => {
                            setSelectedPurchaseId(purchase.id);
                            setDrawerOpen(true);
                          },
                        },
                      ]}
                    />
                  </div>
                </div>
                <div className="text-sm text-slate-600">{purchase.items.map((item) => item.item_name).join(", ")}</div>
                <div className="flex flex-wrap gap-2">
                  <StatusPill tone={purchaseStatusTone(purchase.status)}>{purchaseStatusLabel(purchase.status)}</StatusPill>
                  <StatusPill tone={purchasePaymentTone(purchase.payment_status)}>{purchasePaymentLabel(purchase.payment_status)}</StatusPill>
                </div>
              </div>
            )}
            emptyState={
              <EmptyState
                title="Nenhuma compra encontrada"
                description="Cadastre o primeiro pedido para iniciar o fluxo de recebimento e financeiro."
                action={
                  <button className="button-primary" type="button" onClick={() => setCreateModalOpen(true)}>
                    + Nova compra
                  </button>
                }
              />
            }
          />

          <FormModal
            open={createModalOpen}
            onClose={() => setCreateModalOpen(false)}
            title="Nova compra"
            description="Registre o pedido de entrada para fornecedores e estoque."
            maxWidthClassName="max-w-5xl"
            footer={
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button className="button-secondary" type="button" onClick={() => setCreateModalOpen(false)}>
                  Cancelar
                </button>
                <button className="button-primary" form="purchase-form" type="submit" disabled={saving}>
                  {saving ? "Salvando..." : "Salvar compra"}
                </button>
              </div>
            }
          >
            <form id="purchase-form" className="space-y-4" onSubmit={handleSubmit}>
              <div className="grid gap-3 sm:grid-cols-2">
                <select className="field-base" value={form.supplier_id || ""} onChange={(event) => setForm({ ...form, supplier_id: Number(event.target.value) })} required>
                  <option value="">Fornecedor *</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.legal_name}
                    </option>
                  ))}
                </select>
                <input className="field-base" type="date" value={form.payment_due_date} onChange={(event) => setForm({ ...form, payment_due_date: event.target.value })} />
                <textarea className="textarea-base min-h-24 sm:col-span-2" placeholder="Observacoes" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">Itens da compra</div>
                    <div className="text-sm text-slate-500">Quantidade e custo para compor o pedido.</div>
                  </div>
                  <button className="button-secondary h-10" type="button" onClick={addLine}>
                    Adicionar item
                  </button>
                </div>

                {lines.map((line, index) => (
                  <div key={index} className="surface-muted p-4">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <div className="text-sm font-medium text-slate-900">Linha {index + 1}</div>
                      <button className="button-ghost h-8 px-2 text-rose-600 hover:bg-rose-50 hover:text-rose-700" type="button" onClick={() => removeLine(index)}>
                        Remover
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <select className="field-base sm:col-span-3" value={line.item_id || ""} onChange={(event) => setLines((prev) => prev.map((entry, entryIndex) => (entryIndex === index ? { ...entry, item_id: Number(event.target.value) } : entry)))}>
                        <option value="">Item</option>
                        {items.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                      <input className="field-base" type="number" min="0.01" step="0.01" placeholder="Quantidade" value={line.quantity} onChange={(event) => setLines((prev) => prev.map((entry, entryIndex) => (entryIndex === index ? { ...entry, quantity: Number(event.target.value) } : entry)))} />
                      <input className="field-base" type="number" min="0" step="0.01" placeholder="Custo unitario" value={line.unit_cost} onChange={(event) => setLines((prev) => prev.map((entry, entryIndex) => (entryIndex === index ? { ...entry, unit_cost: Number(event.target.value) } : entry)))} />
                      <div className="surface flex items-center justify-between px-4 py-3 text-sm text-slate-600">
                        <span>Total da linha</span>
                        <span className="font-semibold text-slate-900">{formatCurrency(line.quantity * line.unit_cost)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </form>
          </FormModal>

          <DetailDrawer
            open={drawerOpen && Boolean(selectedPurchase)}
            onClose={() => setDrawerOpen(false)}
            title={selectedPurchase?.code || "Compra"}
            description="Acompanhe recebimento, parcelas e historico financeiro."
            widthClassName="max-w-2xl"
          >
            {selectedPurchase ? (
              <div className="space-y-4">
                <section className="grid gap-3 sm:grid-cols-2">
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Fornecedor</div>
                    <div className="mt-2 text-sm text-slate-900">{selectedPurchase.supplier_name}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Criada em</div>
                    <div className="mt-2 text-sm text-slate-900">{formatDateTime(selectedPurchase.created_at)}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Operacao</div>
                    <div className="mt-2">
                      <StatusPill tone={purchaseStatusTone(selectedPurchase.status)}>{purchaseStatusLabel(selectedPurchase.status)}</StatusPill>
                    </div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Financeiro</div>
                    <div className="mt-2">
                      <StatusPill tone={purchasePaymentTone(selectedPurchase.payment_status)}>{purchasePaymentLabel(selectedPurchase.payment_status)}</StatusPill>
                    </div>
                  </div>
                </section>

                <section className="grid gap-3 sm:grid-cols-3">
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Total</div>
                    <div className="mt-2 text-sm font-semibold text-slate-900">{formatCurrency(selectedPurchase.total_value)}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Pago</div>
                    <div className="mt-2 text-sm font-semibold text-slate-900">{formatCurrency(selectedPurchase.paid_total)}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Saldo</div>
                    <div className="mt-2 text-sm font-semibold text-slate-900">{formatCurrency(selectedPurchase.outstanding_total)}</div>
                  </div>
                </section>

                <section className="surface p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">Recebimento e quitação</div>
                      <div className="text-sm text-slate-500">Controle de entrada no estoque e baixa financeira.</div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {!selectedPurchase.received_at ? (
                        <>
                          <input
                            className="field-base h-10 w-24"
                            type="number"
                            min="1"
                            max="12"
                            value={installmentCounts[selectedPurchase.id] ?? 1}
                            onChange={(event) => setInstallmentCounts((prev) => ({ ...prev, [selectedPurchase.id]: Number(event.target.value) }))}
                          />
                          <button className="button-secondary h-10" type="button" onClick={() => handleReceive(selectedPurchase)}>
                            Receber compra
                          </button>
                        </>
                      ) : null}
                      {selectedPurchase.received_at && selectedPurchase.payment_status !== "PAGO" ? (
                        <button className="button-primary h-10" type="button" onClick={() => handlePay(selectedPurchase.id)}>
                          Quitar tudo
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-slate-500">
                    <span>Vencimento: {selectedPurchase.payment_due_date ? formatDate(selectedPurchase.payment_due_date) : "Nao definido"}</span>
                    <span>Recebimento: {selectedPurchase.received_at ? formatDateTime(selectedPurchase.received_at) : "Pendente"}</span>
                    <span>Pagamento: {selectedPurchase.paid_at ? formatDateTime(selectedPurchase.paid_at) : "Em aberto"}</span>
                  </div>
                </section>

                <section>
                  <div className="mb-3 text-sm font-semibold text-slate-900">Itens</div>
                  <div className="space-y-3">
                    {selectedPurchase.items.map((item) => (
                      <div key={item.id} className="surface p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <div className="font-medium text-slate-900">{item.item_name}</div>
                            <div className="mt-1 text-sm text-slate-500">
                              {item.quantity} un. · {item.item_sku}
                            </div>
                          </div>
                          <div className="text-sm font-semibold text-slate-900">{formatCurrency(item.total_cost)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {selectedPurchase.installments.length ? (
                  <section className="space-y-3">
                    <div className="text-sm font-semibold text-slate-900">Parcelas</div>
                    {selectedPurchase.installments.map((installment) => (
                      <div key={installment.id} className="surface p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="font-medium text-slate-900">
                              Parcela {installment.sequence}/{selectedPurchase.installments.length}
                            </div>
                            <div className="mt-1 text-sm text-slate-500">
                              Vence em {formatDate(installment.due_date)} · {formatCurrency(installment.amount)}
                            </div>
                          </div>
                          <StatusPill tone={installment.paid_at ? "green" : "yellow"}>
                            {installment.paid_at ? "Quitada" : `Saldo ${formatCurrency(installment.remaining_amount)}`}
                          </StatusPill>
                        </div>

                        {installment.payments.length ? (
                          <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                            {installment.payments.map((payment) => (
                              <div key={payment.id} className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                                <span className={payment.reversed_at ? "text-slate-300 line-through" : ""}>
                                  {formatCurrency(payment.amount)} · {formatDateTime(payment.paid_at)}
                                  {payment.created_by_user_name ? ` · ${payment.created_by_user_name}` : ""}
                                </span>
                                {!payment.reversed_at ? (
                                  <button className="font-medium text-rose-600 hover:underline" type="button" onClick={() => handleReversePayment(selectedPurchase.id, payment.id)}>
                                    Reverter
                                  </button>
                                ) : (
                                  <span className="text-slate-300">Revertido</span>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : null}

                        {!installment.paid_at ? (
                          <form className="mt-3 flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row" onSubmit={(event) => handleRegisterPayment(event, selectedPurchase.id, installment.id)}>
                            <input
                              className="field-base h-10 sm:w-40"
                              type="number"
                              min="0.01"
                              step="0.01"
                              placeholder="Valor"
                              value={paymentDrafts[installment.id] ?? ""}
                              onChange={(event) => setPaymentDrafts((prev) => ({ ...prev, [installment.id]: Number(event.target.value) }))}
                            />
                            <button className="button-secondary h-10 sm:w-auto" type="submit">
                              Registrar pagamento
                            </button>
                          </form>
                        ) : null}
                      </div>
                    ))}
                  </section>
                ) : null}

                {selectedPurchase.notes ? (
                  <section className="surface p-4">
                    <div className="mb-2 text-sm font-semibold text-slate-900">Observacoes</div>
                    <div className="text-sm text-slate-600">{selectedPurchase.notes}</div>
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
