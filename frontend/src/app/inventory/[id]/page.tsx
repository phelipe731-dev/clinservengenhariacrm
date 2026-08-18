"use client";

import { FormEvent, useEffect, useState } from "react";
import { ArrowDownUp, Boxes, ClipboardList, TriangleAlert } from "lucide-react";
import { useParams } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { createStockMovement, fetchInventoryItemDetail, fetchItemMovements, reverseStockMovement } from "@/lib/api";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import type { InventoryItemDetail, StockMovement } from "@/types/crm";

const previewItem: InventoryItemDetail = {
  id: 1,
  name: "Pressostato Schulz",
  sku: "PRS-001",
  category: "Peca",
  manufacturer: "Schulz",
  compatibility: "Compressores Schulz",
  default_cost: 120,
  default_price: 220,
  current_stock: 1,
  reserved_stock: 1,
  available_stock: 0,
  minimum_stock: 2,
  location: "A1",
  supplier_id: 1,
  supplier_name: "Dental Parts",
  unit: "un",
  notes: null,
  is_active: true,
  created_at: "2026-08-12T09:10:00Z",
  recent_movements: [
    { id: 1, item_id: 1, movement_type: "ENTRY", quantity: 5, unit_cost: 120, notes: "Carga inicial", work_order_id: null, created_by_user_id: 1, reversed_at: null, reversed_by_user_id: null, created_at: "2026-08-12T09:20:00Z" },
    { id: 2, item_id: 1, movement_type: "WORK_ORDER_USAGE", quantity: 2, unit_cost: 120, notes: "OS-000124", work_order_id: 1, created_by_user_id: 2, reversed_at: null, reversed_by_user_id: null, created_at: "2026-08-12T13:40:00Z" }
  ]
};

export default function InventoryItemDetailPage() {
  const params = useParams<{ id: string }>();
  const itemId = Number(params.id);
  const [item, setItem] = useState<InventoryItemDetail | null>(null);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ movement_type: "ENTRY", quantity: 1, unit_cost: 0, notes: "" });

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setItem(previewItem);
      setMovements(previewItem.recent_movements);
      return;
    }
    Promise.all([fetchInventoryItemDetail(itemId), fetchItemMovements(itemId)])
      .then(([itemData, movementData]) => {
        setItem(itemData);
        setMovements(movementData);
      })
      .catch((err) => setError(err.message));
  }, [itemId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const created = await createStockMovement(itemId, form);
      setMovements((prev) => [created, ...prev]);
      const refreshed = await fetchInventoryItemDetail(itemId);
      setItem(refreshed);
      setForm({ movement_type: "ENTRY", quantity: 1, unit_cost: 0, notes: "" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao movimentar estoque");
    }
  }

  async function handleReverseMovement(movementId: number) {
    try {
      const reversed = await reverseStockMovement(itemId, movementId);
      setMovements((prev) => [reversed, ...prev]);
      const refreshed = await fetchInventoryItemDetail(itemId);
      setItem(refreshed);
      const latest = await fetchItemMovements(itemId);
      setMovements(latest);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao reverter movimentacao");
    }
  }

  return (
    <ProtectedPage>
      {() => (
        <div className="space-y-6">
          <PageHeader title={item?.name || "Item de estoque"} subtitle="Historico de movimentacoes, saldo atual e reposicao." badge={<StatusPill tone={item && item.available_stock <= item.minimum_stock ? "yellow" : "green"}>{item && item.available_stock <= item.minimum_stock ? "Estoque baixo" : "Saldo ok"}</StatusPill>} />
          {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          {item ? (
            <>
              <div className="grid gap-4 xl:grid-cols-5">
                <div className="rounded-[24px] border border-white/70 bg-white/90 p-5 shadow-soft"><div className="text-xs uppercase text-slate-400">Saldo fisico</div><div className="mt-4 text-3xl font-semibold text-slate-950">{item.current_stock}</div></div>
                <div className="rounded-[24px] border border-white/70 bg-white/90 p-5 shadow-soft"><div className="text-xs uppercase text-slate-400">Reservado</div><div className="mt-4 text-3xl font-semibold text-slate-950">{item.reserved_stock}</div></div>
                <div className="rounded-[24px] border border-white/70 bg-white/90 p-5 shadow-soft"><div className="text-xs uppercase text-slate-400">Disponivel</div><div className="mt-4 text-3xl font-semibold text-slate-950">{item.available_stock}</div></div>
                <div className="rounded-[24px] border border-white/70 bg-white/90 p-5 shadow-soft"><div className="text-xs uppercase text-slate-400">Estoque minimo</div><div className="mt-4 text-3xl font-semibold text-slate-950">{item.minimum_stock}</div></div>
                <div className="rounded-[24px] border border-white/70 bg-white/90 p-5 shadow-soft"><div className="text-xs uppercase text-slate-400">Custo atual</div><div className="mt-4 text-3xl font-semibold text-slate-950">{formatCurrency(item.default_cost)}</div></div>
              </div>

              <div className="grid gap-6 xl:grid-cols-[0.82fr_1.18fr]">
                <Panel title="Nova movimentacao" description="Ajustes manuais, entradas e saidas administrativas.">
                  <form className="grid gap-3" onSubmit={handleSubmit}>
                    <select className="h-12 rounded-2xl border border-slate-300 px-4" value={form.movement_type} onChange={(e) => setForm({ ...form, movement_type: e.target.value })}>
                      <option value="ENTRY">Entrada</option>
                      <option value="EXIT">Saida</option>
                      <option value="ADJUSTMENT">Ajuste</option>
                      <option value="LOSS">Perda</option>
                      <option value="RETURN">Devolucao</option>
                    </select>
                    <input className="h-12 rounded-2xl border border-slate-300 px-4" type="number" min="0.01" step="0.01" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} />
                    <input className="h-12 rounded-2xl border border-slate-300 px-4" type="number" min="0" step="0.01" value={form.unit_cost} onChange={(e) => setForm({ ...form, unit_cost: Number(e.target.value) })} />
                    <textarea className="min-h-24 rounded-2xl border border-slate-300 px-4 py-3" placeholder="Observacoes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                    <button className="h-12 rounded-2xl bg-brand-600 px-4 text-sm font-semibold text-white" type="submit">Registrar</button>
                  </form>
                </Panel>

                <Panel title="Historico de movimentacoes" description="Entradas, saidas, uso em OS e ajustes de saldo.">
                  <div className="space-y-3">
                    {movements.map((movement) => (
                      <div key={movement.id} className="rounded-[22px] border border-slate-200 bg-white p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-sky-50 text-sky-700"><ArrowDownUp className="h-4 w-4" /></div>
                            <div>
                              <div className="font-medium text-slate-900">{movement.movement_type}</div>
                              <div className="mt-1 text-sm text-slate-500">{formatDateTime(movement.created_at)}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {movement.reversed_at ? <StatusPill tone="slate">Revertida</StatusPill> : null}
                            <StatusPill tone={movement.movement_type === "ENTRY" || movement.movement_type === "RETURN" ? "green" : movement.movement_type === "WORK_ORDER_USAGE" ? "blue" : "yellow"}>
                              {movement.quantity}
                            </StatusPill>
                          </div>
                        </div>
                        <div className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
                          <div>Custo: <span className="font-semibold text-slate-900">{formatCurrency(movement.unit_cost)}</span></div>
                          <div>OS: <span className="font-semibold text-slate-900">{movement.work_order_id ? `#${movement.work_order_id}` : "-"}</span></div>
                        </div>
                        {movement.notes ? <div className="mt-2 text-sm text-slate-500">{movement.notes}</div> : null}
                        <div className="mt-3 flex gap-2">
                          {!movement.reversed_at ? (
                            <button className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700" type="button" onClick={() => handleReverseMovement(movement.id)}>
                              Reverter
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">Revertida em {formatDateTime(movement.reversed_at)}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </Panel>
              </div>
            </>
          ) : null}
        </div>
      )}
    </ProtectedPage>
  );
}
