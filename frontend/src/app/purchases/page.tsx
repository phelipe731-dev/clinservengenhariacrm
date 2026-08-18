"use client";

import { FormEvent, useEffect, useState } from "react";
import { PackageCheck, Search, ShoppingCart } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { createInstallmentPayment, createPurchase, fetchInventoryItems, fetchPurchases, fetchSuppliers, payPurchase, receivePurchase, reversePurchasePayment } from "@/lib/api";
import { purchasePaymentLabel, purchasePaymentTone, purchaseStatusLabel, purchaseStatusTone } from "@/lib/crm-display";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import type { InventoryItem, Purchase, Supplier } from "@/types/crm";

const previewSuppliers: Supplier[] = [
  { id: 1, legal_name: "Dental Parts", document: "11.222.333/0001-44", contact_name: "Carlos", vendor_name: "Carlos", phone: "(13) 3333-2211", email: "vendas@dentalparts.com.br", address: null, lead_time_days: 7, notes: null, created_at: "2026-08-12T09:00:00Z" }
];

const previewItems: InventoryItem[] = [
  { id: 1, name: "Pressostato Schulz", sku: "PRS-001", category: "Peca", manufacturer: "Schulz", compatibility: null, default_cost: 120, default_price: 220, current_stock: 5, reserved_stock: 1, available_stock: 4, minimum_stock: 2, location: "A1", supplier_id: 1, supplier_name: "Dental Parts", unit: "un", notes: null, is_active: true, created_at: "2026-08-12T09:00:00Z" }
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
    installments: []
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
          { id: 1, installment_id: 1, amount: 60, paid_at: "2026-08-12T10:00:00Z", notes: "Sinal", created_by_user_id: 1, created_by_user_name: "Admin", reversed_at: null, reversed_by_user_id: null, created_at: "2026-08-12T10:00:00Z" }
        ]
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
        payments: []
      }
    ]
  }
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
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [form, setForm] = useState({ supplier_id: 0, notes: "", payment_due_date: "" });
  const [lines, setLines] = useState([{ item_id: 0, quantity: 1, unit_cost: 0 }]);
  const [installmentCounts, setInstallmentCounts] = useState<Record<number, number>>({});
  const [paymentDrafts, setPaymentDrafts] = useState<Record<number, number>>({});

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setPurchases(
        previewPurchases.filter(
          (purchase) =>
            (!statusFilter || purchase.status === statusFilter) &&
            (!paymentFilter || purchase.payment_status === paymentFilter) &&
            (!search || `${purchase.code} ${purchase.supplier_name} ${purchase.items.map((item) => item.item_name).join(" ")}`.toLowerCase().includes(search.toLowerCase()))
        )
      );
      setSuppliers(previewSuppliers);
      setItems(previewItems);
      return;
    }
    Promise.all([fetchPurchases({ status: statusFilter || undefined, payment_status: paymentFilter || undefined }), fetchSuppliers(), fetchInventoryItems()])
      .then(([purchaseData, supplierData, itemData]) => {
        setPurchases(
          purchaseData.filter((purchase) =>
            !search ? true : `${purchase.code} ${purchase.supplier_name} ${purchase.items.map((item) => item.item_name).join(" ")}`.toLowerCase().includes(search.toLowerCase())
          )
        );
        setSuppliers(supplierData);
        setItems(itemData);
      })
      .catch((err) => setError(err.message));
  }, [search, statusFilter, paymentFilter]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const created = await createPurchase({
        supplier_id: form.supplier_id,
        status: "PEDIDO",
        notes: form.notes || null,
        payment_due_date: form.payment_due_date || null,
        items: lines.filter((line) => line.item_id && line.quantity > 0).map((line) => ({ item_id: line.item_id, quantity: line.quantity, unit_cost: line.unit_cost }))
      });
      setPurchases((prev) => [created, ...prev]);
      setForm({ supplier_id: 0, notes: "", payment_due_date: "" });
      setLines([{ item_id: 0, quantity: 1, unit_cost: 0 }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar compra");
    }
  }

  async function handleReceive(purchase: Purchase) {
    try {
      const installments = buildInstallmentsPayload(purchase, installmentCounts[purchase.id] || 1);
      const updated = await receivePurchase(purchase.id, installments ? { installments } : {});
      setPurchases((prev) => prev.map((item) => (item.id === purchase.id ? updated : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao receber compra");
    }
  }

  async function handlePay(purchaseId: number) {
    try {
      const updated = await payPurchase(purchaseId);
      setPurchases((prev) => prev.map((purchase) => (purchase.id === purchaseId ? updated : purchase)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao quitar compra");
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao registrar pagamento");
    }
  }

  async function handleReversePayment(purchaseId: number, paymentId: number) {
    try {
      const updated = await reversePurchasePayment(purchaseId, paymentId);
      setPurchases((prev) => prev.map((purchase) => (purchase.id === purchaseId ? updated : purchase)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao reverter pagamento");
    }
  }

  return (
    <ProtectedPage>
      {() => (
        <div className="space-y-6">
          <PageHeader title="Compras" subtitle="Pedidos de pecas e produtos com entrada automatica em estoque no recebimento." badge={<StatusPill tone="blue">{purchases.length} compras</StatusPill>} />
          {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <div className="grid gap-6 xl:grid-cols-[0.82fr_1.18fr]">
            <Panel title="Nova compra" description="Pedido enxuto para alimentar o estoque sem retrabalho.">
              <form className="grid gap-3" onSubmit={handleSubmit}>
                <select className="h-12 rounded-2xl border border-slate-300 px-4" value={form.supplier_id || ""} onChange={(e) => setForm({ ...form, supplier_id: Number(e.target.value) })} required>
                  <option value="">Fornecedor</option>
                  {suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.legal_name}</option>)}
                </select>
                <div className="space-y-3">
                  {lines.map((line, index) => (
                    <div key={index} className="grid gap-3 rounded-[22px] border border-slate-200 bg-slate-50 p-3">
                      <select className="h-12 rounded-2xl border border-slate-300 px-4" value={line.item_id || ""} onChange={(e) => setLines((prev) => prev.map((entry, entryIndex) => (entryIndex === index ? { ...entry, item_id: Number(e.target.value) } : entry)))}>
                        <option value="">Item</option>
                        {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                      </select>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input className="h-12 rounded-2xl border border-slate-300 px-4" type="number" min="0.01" step="0.01" value={line.quantity} onChange={(e) => setLines((prev) => prev.map((entry, entryIndex) => (entryIndex === index ? { ...entry, quantity: Number(e.target.value) } : entry)))} />
                        <input className="h-12 rounded-2xl border border-slate-300 px-4" type="number" min="0" step="0.01" value={line.unit_cost} onChange={(e) => setLines((prev) => prev.map((entry, entryIndex) => (entryIndex === index ? { ...entry, unit_cost: Number(e.target.value) } : entry)))} />
                      </div>
                    </div>
                  ))}
                  <button className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600" type="button" onClick={() => setLines((prev) => [...prev, { item_id: 0, quantity: 1, unit_cost: 0 }])}>
                    Adicionar item
                  </button>
                </div>
                <input className="h-12 rounded-2xl border border-slate-300 px-4" type="date" value={form.payment_due_date} onChange={(e) => setForm({ ...form, payment_due_date: e.target.value })} />
                <textarea className="min-h-24 rounded-2xl border border-slate-300 px-4 py-3" placeholder="Observacoes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                <button className="h-12 rounded-2xl bg-brand-600 px-4 text-sm font-semibold text-white" type="submit">Salvar compra</button>
              </form>
            </Panel>

            <Panel title="Pedidos e recebimentos" description="Ao receber, o sistema ja lança a entrada no estoque.">
              <div className="mb-4 flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
                <Search className="h-4 w-4 shrink-0" />
                <input className="min-w-0 flex-1 bg-transparent outline-none" placeholder="Buscar por compra, fornecedor ou item" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <div className="mb-4 flex gap-2">
                {["", "PEDIDO", "RECEBIDO"].map((status) => (
                  <button key={status || "todos"} className={`rounded-2xl border px-4 py-2 text-sm font-medium ${statusFilter === status ? "border-sky-300 bg-sky-50 text-sky-700" : "border-slate-200 bg-white text-slate-600"}`} type="button" onClick={() => setStatusFilter(status)}>
                    {status ? purchaseStatusLabel(status) : "Todos"}
                  </button>
                ))}
              </div>
              <div className="mb-4 flex gap-2">
                {["", "EM_ABERTO", "VENCIDO", "PAGO"].map((status) => (
                  <button key={status || "financeiro"} className={`rounded-2xl border px-4 py-2 text-sm font-medium ${paymentFilter === status ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-white text-slate-600"}`} type="button" onClick={() => setPaymentFilter(status)}>
                    {status ? purchasePaymentLabel(status) : "Financeiro"}
                  </button>
                ))}
              </div>
              <div className="space-y-3">
                {purchases.map((purchase) => (
                  <div key={purchase.id} className="rounded-[22px] border border-slate-200 bg-white p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="font-mono text-sm font-semibold text-slate-900">{purchase.code}</div>
                        <div className="mt-1 text-sm text-slate-500">{purchase.supplier_name} · {purchase.items.length} item(ns)</div>
                        <div className="mt-1 text-sm text-slate-400">{formatDateTime(purchase.created_at)}</div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill tone={purchaseStatusTone(purchase.status)}>{purchaseStatusLabel(purchase.status)}</StatusPill>
                        <StatusPill tone={purchasePaymentTone(purchase.payment_status)}>{purchasePaymentLabel(purchase.payment_status)}</StatusPill>
                        {!purchase.received_at ? (
                          <>
                            <input
                              className="h-9 w-20 rounded-lg border border-slate-300 px-2 text-xs"
                              type="number"
                              min="1"
                              max="12"
                              title="Numero de parcelas"
                              value={installmentCounts[purchase.id] ?? 1}
                              onChange={(e) => setInstallmentCounts((prev) => ({ ...prev, [purchase.id]: Number(e.target.value) }))}
                            />
                            <button className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700" type="button" onClick={() => handleReceive(purchase)}>Receber</button>
                          </>
                        ) : null}
                        {purchase.received_at && purchase.payment_status !== "PAGO" ? <button className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700" type="button" onClick={() => handlePay(purchase.id)}>Quitar tudo</button> : null}
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-sm">
                      <div className="text-slate-600">{purchase.items.map((item) => item.item_name).join(", ") || "Sem item"}</div>
                      <div className="text-right">
                        <div className="font-semibold text-slate-900">{formatCurrency(purchase.total_value)}</div>
                        {purchase.received_at && purchase.paid_total > 0 && purchase.payment_status !== "PAGO" ? (
                          <div className="text-xs text-slate-400">Saldo {formatCurrency(purchase.outstanding_total)}</div>
                        ) : null}
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                      <span>Vencimento: {purchase.payment_due_date ? formatDate(purchase.payment_due_date) : "Nao definido"}</span>
                      <span>Recebimento: {purchase.received_at ? formatDateTime(purchase.received_at) : "Pendente"}</span>
                      <span>Pagamento: {purchase.paid_at ? formatDateTime(purchase.paid_at) : "Em aberto"}</span>
                    </div>

                    {purchase.received_at && purchase.installments.length ? (
                      <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                        {purchase.installments.map((installment) => (
                          <div key={installment.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-medium text-slate-700">
                                Parcela {installment.sequence}/{purchase.installments.length} · vence {formatDate(installment.due_date)} · {formatCurrency(installment.amount)}
                              </span>
                              <StatusPill tone={installment.paid_at ? "green" : "yellow"}>
                                {installment.paid_at ? "Quitada" : `Saldo ${formatCurrency(installment.remaining_amount)}`}
                              </StatusPill>
                            </div>

                            {installment.payments.length ? (
                              <div className="mt-2 space-y-1">
                                {installment.payments.map((payment) => (
                                  <div key={payment.id} className="flex items-center justify-between text-xs text-slate-500">
                                    <span className={payment.reversed_at ? "text-slate-300 line-through" : ""}>
                                      {formatCurrency(payment.amount)} · {formatDateTime(payment.paid_at)}
                                      {payment.created_by_user_name ? ` · ${payment.created_by_user_name}` : ""}
                                    </span>
                                    {!payment.reversed_at ? (
                                      <button className="font-medium text-rose-600 hover:underline" type="button" onClick={() => handleReversePayment(purchase.id, payment.id)}>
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
                              <form className="mt-2 flex gap-2" onSubmit={(e) => handleRegisterPayment(e, purchase.id, installment.id)}>
                                <input
                                  className="h-9 w-28 rounded-lg border border-slate-300 px-2 text-xs"
                                  type="number"
                                  min="0.01"
                                  step="0.01"
                                  max={installment.remaining_amount}
                                  placeholder="Valor pago"
                                  value={paymentDrafts[installment.id] || ""}
                                  onChange={(e) => setPaymentDrafts((prev) => ({ ...prev, [installment.id]: Number(e.target.value) }))}
                                  required
                                />
                                <button className="rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700" type="submit">
                                  Registrar pagamento
                                </button>
                              </form>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    ) : null}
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
