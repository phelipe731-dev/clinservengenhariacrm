"use client";

import { FormEvent } from "react";
import { CircleDollarSign, ClipboardList, FileSpreadsheet, Stethoscope, UserRound, Wrench } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { CompactMetrics } from "@/components/compact-metrics";
import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { createWorkOrderFiscalInvoice, createWorkOrderPart, createWorkOrderReservation, fetchFiscalInvoicePreview, fetchInventoryItems, fetchWorkOrderDetail, fetchWorkOrderFiscalInvoices, fetchWorkOrderParts, fetchWorkOrderReservations, openWorkOrderPdf, releaseWorkOrderReservation, reverseWorkOrderPart, sendFiscalInvoice } from "@/lib/api";
import { getErrorMessage, settleObject } from "@/lib/async";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import { workOrderPartsStatusLabel, workOrderPartsStatusTone, workOrderStatusLabel, workOrderStatusTone } from "@/lib/crm-display";
import type { FiscalInvoice, FiscalInvoicePreview, InventoryItem, WorkOrderDetail, WorkOrderPart, WorkOrderReservation } from "@/types/crm";

const previewWorkOrder: WorkOrderDetail = {
  id: 1,
  code: "OS-000124",
  customer_id: 1,
  unit_id: 11,
  equipment_id: 1,
  demand_id: 1,
  technician_id: 2,
  status: "AGUARDANDO_PECA",
  parts_status: "AGUARDANDO_CONSUMO",
  reported_issue: "Compressor sem pressao e aquecimento irregular.",
  inspection_notes: "Verificada oscilacao na linha de ar e ruido acima do normal.",
  diagnosis: "Valvula e pressostato com desgaste.",
  probable_cause: "Uso continuo sem preventiva no periodo recomendado.",
  recommended_service: "Troca do conjunto, regulagem e teste de estanqueidade.",
  executed_service: null,
  technical_notes: "Cliente solicitou retorno apos aprovacao do financeiro.",
  future_recommendations: "Agendar preventiva em 45 dias.",
  total_value: 1280,
  opened_at: "2026-08-12T09:00:00Z",
  service_date: "2026-08-12T13:30:00Z",
  concluded_at: null,
  customer_name: "Clinica Oral Prime Ltda",
  unit_name: "Unidade Gonzaga",
  equipment_name: "Compressor Schulz CSV 20",
  technician_name: "Rafael Gomes",
  demand_code: "DEM-000201",
  parts_cost_total: 420,
  parts_revenue_total: 780,
  gross_profit: 860,
  margin_percent_real: 67.19,
  reserved_parts_total: 420
};

const previewFiscalInvoices: FiscalInvoice[] = [
  {
    id: 1,
    work_order_id: 1,
    provider: "CUBATAO_ISSWEB",
    status: "RASCUNHO",
    service_description: "Troca principal do conjunto e teste operacional",
    service_value: 1280,
    tax_rate: null,
    tax_value: null,
    number: null,
    series: "1",
    access_key: null,
    protocol: null,
    error_message: null,
    issued_at: "2026-08-12T15:00:00Z",
    authorized_at: null,
    created_by_user_id: 2,
    created_at: "2026-08-12T15:00:00Z"
  }
];

export default function WorkOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const workOrderId = Number(params.id);

  const [workOrder, setWorkOrder] = useState<WorkOrderDetail | null>(null);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [parts, setParts] = useState<WorkOrderPart[]>([]);
  const [reservations, setReservations] = useState<WorkOrderReservation[]>([]);
  const [fiscalInvoices, setFiscalInvoices] = useState<FiscalInvoice[]>([]);
  const [fiscalPreviews, setFiscalPreviews] = useState<Record<number, FiscalInvoicePreview>>({});
  const [error, setError] = useState("");
  const [fiscalError, setFiscalError] = useState("");
  const [isCreatingFiscalInvoice, setIsCreatingFiscalInvoice] = useState(false);
  const [partForm, setPartForm] = useState({ item_id: 0, quantity: 1, unit_price_snapshot: 0, notes: "" });
  const [reservationForm, setReservationForm] = useState({ item_id: 0, quantity: 1, notes: "" });

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setWorkOrder(previewWorkOrder);
      setInventoryItems([
        { id: 1, name: "Pressostato Schulz", sku: "PRS-001", category: "Peca", manufacturer: "Schulz", compatibility: null, default_cost: 420, default_price: 780, current_stock: 5, reserved_stock: 1, available_stock: 4, minimum_stock: 2, location: "A1", supplier_id: null, supplier_name: "Dental Parts", unit: "un", notes: null, is_active: true, created_at: "2026-08-12T09:00:00Z" }
      ]);
      setReservations([
        { id: 1, work_order_id: 1, item_id: 1, quantity: 1, notes: "Separada para retorno", created_at: "2026-08-12T11:00:00Z", consumed_at: null, released_at: null, item_name: "Pressostato Schulz", item_sku: "PRS-001" }
      ]);
      setFiscalInvoices(previewFiscalInvoices);
      setParts([
        { id: 1, work_order_id: 1, item_id: 1, quantity: 1, unit_cost_snapshot: 420, unit_price_snapshot: 780, notes: "Troca principal do conjunto", reversed_at: null, reversed_by_user_id: null, created_at: "2026-08-12T13:40:00Z", item_name: "Pressostato Schulz", item_sku: "PRS-001" }
      ]);
      setError("");
      return;
    }

    settleObject({
      workOrder: fetchWorkOrderDetail(workOrderId),
      parts: fetchWorkOrderParts(workOrderId),
      reservations: fetchWorkOrderReservations(workOrderId),
      fiscalInvoices: fetchWorkOrderFiscalInvoices(workOrderId),
      inventoryItems: fetchInventoryItems(),
    }).then(({ data, errors }) => {
      if (data.workOrder) setWorkOrder(data.workOrder);
      if (data.parts) setParts(data.parts);
      if (data.reservations) setReservations(data.reservations);
      if (data.fiscalInvoices) setFiscalInvoices(data.fiscalInvoices);
      if (data.inventoryItems) setInventoryItems(data.inventoryItems);

      if (errors.workOrder) {
        setError(errors.workOrder);
      } else {
        const warnings = [errors.parts, errors.reservations, errors.fiscalInvoices, errors.inventoryItems].filter(Boolean);
        setError(warnings.length ? `Carga parcial: ${warnings.join(" | ")}` : "");
      }
    });
  }, [workOrderId]);

  async function handleAddPart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const created = await createWorkOrderPart(workOrderId, {
        item_id: partForm.item_id,
        quantity: partForm.quantity,
        unit_price_snapshot: partForm.unit_price_snapshot || undefined,
        notes: partForm.notes || null
      });
      setParts((prev) => [created, ...prev]);
      setPartForm({ item_id: 0, quantity: 1, unit_price_snapshot: 0, notes: "" });
      const { data, errors } = await settleObject({
        inventoryItems: fetchInventoryItems(),
        workOrder: fetchWorkOrderDetail(workOrderId),
        reservations: fetchWorkOrderReservations(workOrderId),
      });
      if (data.inventoryItems) setInventoryItems(data.inventoryItems);
      if (data.workOrder) setWorkOrder(data.workOrder);
      if (data.reservations) setReservations(data.reservations);
      const warnings = [errors.inventoryItems, errors.workOrder, errors.reservations].filter(Boolean);
      if (warnings.length) setError(`Atualizacao parcial: ${warnings.join(" | ")}`);
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao adicionar peca"));
    }
  }

  async function handleReservePart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const created = await createWorkOrderReservation(workOrderId, {
        item_id: reservationForm.item_id,
        quantity: reservationForm.quantity,
        notes: reservationForm.notes || null
      });
      setReservations((prev) => [created, ...prev]);
      setReservationForm({ item_id: 0, quantity: 1, notes: "" });
      const { data, errors } = await settleObject({
        inventoryItems: fetchInventoryItems(),
        workOrder: fetchWorkOrderDetail(workOrderId),
      });
      if (data.inventoryItems) setInventoryItems(data.inventoryItems);
      if (data.workOrder) setWorkOrder(data.workOrder);
      const warnings = [errors.inventoryItems, errors.workOrder].filter(Boolean);
      if (warnings.length) setError(`Atualizacao parcial: ${warnings.join(" | ")}`);
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao reservar peca"));
    }
  }

  async function handleConsumeReservation(reservation: WorkOrderReservation) {
    try {
      const created = await createWorkOrderPart(workOrderId, {
        item_id: reservation.item_id,
        quantity: reservation.quantity,
        reservation_id: reservation.id,
      });
      setParts((prev) => [created, ...prev]);
      const { data, errors } = await settleObject({
        reservations: fetchWorkOrderReservations(workOrderId),
        inventoryItems: fetchInventoryItems(),
        workOrder: fetchWorkOrderDetail(workOrderId),
      });
      if (data.reservations) setReservations(data.reservations);
      if (data.inventoryItems) setInventoryItems(data.inventoryItems);
      if (data.workOrder) setWorkOrder(data.workOrder);
      const warnings = [errors.reservations, errors.inventoryItems, errors.workOrder].filter(Boolean);
      if (warnings.length) setError(`Atualizacao parcial: ${warnings.join(" | ")}`);
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao consumir reserva"));
    }
  }

  async function handleReversePart(partId: number) {
    try {
      const reversed = await reverseWorkOrderPart(workOrderId, partId);
      setParts((prev) => prev.map((part) => (part.id === partId ? reversed : part)));
      const { data, errors } = await settleObject({
        reservations: fetchWorkOrderReservations(workOrderId),
        inventoryItems: fetchInventoryItems(),
        workOrder: fetchWorkOrderDetail(workOrderId),
        parts: fetchWorkOrderParts(workOrderId),
      });
      if (data.reservations) setReservations(data.reservations);
      if (data.inventoryItems) setInventoryItems(data.inventoryItems);
      if (data.workOrder) setWorkOrder(data.workOrder);
      if (data.parts) setParts(data.parts);
      const warnings = [errors.reservations, errors.inventoryItems, errors.workOrder, errors.parts].filter(Boolean);
      if (warnings.length) setError(`Atualizacao parcial: ${warnings.join(" | ")}`);
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao reverter peca"));
    }
  }

  async function handleReleaseReservation(reservationId: number) {
    try {
      await releaseWorkOrderReservation(workOrderId, reservationId);
      const { data, errors } = await settleObject({
        reservations: fetchWorkOrderReservations(workOrderId),
        inventoryItems: fetchInventoryItems(),
        workOrder: fetchWorkOrderDetail(workOrderId),
      });
      if (data.reservations) setReservations(data.reservations);
      if (data.inventoryItems) setInventoryItems(data.inventoryItems);
      if (data.workOrder) setWorkOrder(data.workOrder);
      const warnings = [errors.reservations, errors.inventoryItems, errors.workOrder].filter(Boolean);
      if (warnings.length) setError(`Atualizacao parcial: ${warnings.join(" | ")}`);
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao liberar reserva"));
    }
  }

  async function handleCreateFiscalInvoice() {
    setIsCreatingFiscalInvoice(true);
    setFiscalError("");
    try {
      const created = await createWorkOrderFiscalInvoice(workOrderId);
      setFiscalInvoices((prev) => [created, ...prev]);
      const preview = await fetchFiscalInvoicePreview(created.id);
      setFiscalPreviews((prev) => ({ ...prev, [created.id]: preview }));
      setError("");
    } catch (err) {
      const message = getErrorMessage(err, "Erro ao gerar NFS-e");
      setFiscalError(message);
      setError(message);
    } finally {
      setIsCreatingFiscalInvoice(false);
    }
  }

  async function handlePreviewFiscalInvoice(invoiceId: number) {
    try {
      const preview = await fetchFiscalInvoicePreview(invoiceId);
      setFiscalPreviews((prev) => ({ ...prev, [invoiceId]: preview }));
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao validar XML da NFS-e"));
    }
  }

  async function handleSendFiscalInvoice(invoiceId: number) {
    try {
      const sent = await sendFiscalInvoice(invoiceId);
      setFiscalInvoices((prev) => prev.map((invoice) => (invoice.id === invoiceId ? sent : invoice)));
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao enviar NFS-e"));
    }
  }

  return (
    <ProtectedPage>
      {() => {
        if (!workOrder && !error) {
          return <div className="text-sm text-slate-500">Carregando ordem de servico...</div>;
        }

        return (
          <div className="space-y-6">
            <PageHeader
              title={workOrder?.code || "Ordem de servico"}
              subtitle="Visao 360 da OS com defeito, diagnostico, responsavel e valor previsto."
              badge={
                workOrder ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill tone={workOrderStatusTone(workOrder.status)}>{workOrderStatusLabel(workOrder.status)}</StatusPill>
                    <StatusPill tone={workOrderPartsStatusTone(workOrder.parts_status)}>{workOrderPartsStatusLabel(workOrder.parts_status)}</StatusPill>
                  </div>
                ) : undefined
              }
            />

            {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

            {workOrder ? (
              <>
                <CompactMetrics
                  items={[
                    { label: "valor previsto", value: formatCurrency(workOrder.total_value), icon: CircleDollarSign, tone: "green" },
                    { label: "tecnico", value: workOrder.technician_name || "Nao definido", icon: UserRound, tone: "blue" },
                    { label: "equipamento", value: workOrder.equipment_name || "Nao vinculado", icon: Wrench, tone: "default" },
                    { label: "margem real", value: `${workOrder.margin_percent_real.toFixed(2)}%`, icon: ClipboardList, tone: workOrder.margin_percent_real > 0 ? "yellow" : "red" },
                    { label: "pecas reservadas", value: formatCurrency(workOrder.reserved_parts_total), icon: ClipboardList, tone: workOrder.reserved_parts_total > 0 ? "blue" : "default" },
                  ]}
                />

                <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
                  <Panel title="Ficha da OS" description="Contexto principal do atendimento tecnico.">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <div className="text-xs uppercase text-slate-400">Cliente</div>
                        <div className="mt-1 text-sm font-medium text-slate-900">{workOrder.customer_name}</div>
                      </div>
                      <div>
                        <div className="text-xs uppercase text-slate-400">Unidade</div>
                        <div className="mt-1 text-sm text-slate-900">{workOrder.unit_name || "Nao vinculada"}</div>
                      </div>
                      <div>
                        <div className="text-xs uppercase text-slate-400">Abertura</div>
                        <div className="mt-1 text-sm text-slate-900">{formatDateTime(workOrder.opened_at)}</div>
                      </div>
                      <div>
                        <div className="text-xs uppercase text-slate-400">Data de atendimento</div>
                        <div className="mt-1 text-sm text-slate-900">{formatDateTime(workOrder.service_date)}</div>
                      </div>
                    </div>

                    <div className="mt-5 space-y-4">
                      {[
                        { label: "Defeito relatado", value: workOrder.reported_issue },
                        { label: "Inspecao inicial", value: workOrder.inspection_notes },
                        { label: "Diagnostico", value: workOrder.diagnosis },
                        { label: "Causa provavel", value: workOrder.probable_cause }
                      ].map((item) => (
                        <div key={item.label} className="surface-muted p-4">
                          <div className="text-xs uppercase text-slate-400">{item.label}</div>
                          <div className="mt-2 text-sm text-slate-700">{item.value || "Nao informado"}</div>
                        </div>
                      ))}
                    </div>
                  </Panel>

                  <Panel title="Plano tecnico" description="Acao recomendada, execucao e proximos passos.">
                    <div className="space-y-4">
                      {[
                        { title: "Servico recomendado", detail: workOrder.recommended_service || "Nao informado", icon: Stethoscope },
                        { title: "Servico executado", detail: workOrder.executed_service || "Aguardando execucao", icon: Wrench },
                        { title: "Notas tecnicas", detail: workOrder.technical_notes || "Sem notas registradas", icon: ClipboardList },
                        { title: "Recomendacoes futuras", detail: workOrder.future_recommendations || "Sem recomendacoes adicionais", icon: FileSpreadsheet }
                      ].map((item) => {
                        const Icon = item.icon;
                        return (
                          <div key={item.title} className="surface p-4">
                            <div className="flex items-center gap-3">
                              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-sky-50 text-sky-700">
                                <Icon className="h-4 w-4" />
                              </div>
                              <div className="font-medium text-slate-900">{item.title}</div>
                            </div>
                            <div className="mt-3 text-sm text-slate-600">{item.detail}</div>
                          </div>
                        );
                      })}
                    </div>
                  </Panel>
                </div>

                <div className="grid gap-6 xl:grid-cols-[1.12fr_0.88fr]">
                  <Panel title="Reservas de pecas" description="Separacao por OS antes do consumo tecnico definitivo.">
                    <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
                      <form className="grid gap-3" onSubmit={handleReservePart}>
                        <select className="field-base" value={reservationForm.item_id || ""} onChange={(e) => setReservationForm({ ...reservationForm, item_id: Number(e.target.value) })} required>
                          <option value="">Selecionar item</option>
                          {inventoryItems.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name} · disp. {item.available_stock}
                            </option>
                          ))}
                        </select>
                        <input className="field-base" type="number" min="0.01" step="0.01" placeholder="Quantidade" value={reservationForm.quantity} onChange={(e) => setReservationForm({ ...reservationForm, quantity: Number(e.target.value) })} required />
                        <textarea className="textarea-base min-h-24" placeholder="Observacoes da reserva" value={reservationForm.notes} onChange={(e) => setReservationForm({ ...reservationForm, notes: e.target.value })} />
                        <button className="button-primary h-12" type="submit">Reservar peca</button>
                      </form>

                      <div className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="surface-muted p-4"><div className="text-xs uppercase text-slate-400">Reservado em custo</div><div className="mt-2 text-sm font-semibold text-slate-900">{formatCurrency(workOrder.reserved_parts_total)}</div></div>
                          <div className="surface-muted p-4"><div className="text-xs uppercase text-slate-400">Reservas ativas</div><div className="mt-2 text-sm font-semibold text-slate-900">{reservations.filter((reservation) => !reservation.consumed_at && !reservation.released_at).length}</div></div>
                        </div>
                        {reservations.map((reservation) => {
                          const isActive = !reservation.consumed_at && !reservation.released_at;
                          return (
                            <div key={reservation.id} className="surface p-4">
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <div className="font-medium text-slate-900">{reservation.item_name}</div>
                                  <div className="mt-1 text-sm text-slate-500">{reservation.item_sku} · qtd {reservation.quantity}</div>
                                </div>
                                <StatusPill tone={reservation.consumed_at ? "green" : reservation.released_at ? "slate" : "yellow"}>
                                  {reservation.consumed_at ? "Consumida" : reservation.released_at ? "Liberada" : "Reservada"}
                                </StatusPill>
                              </div>
                              {reservation.notes ? <div className="mt-3 text-sm text-slate-500">{reservation.notes}</div> : null}
                              <div className="mt-3 text-xs text-slate-400">{formatDateTime(reservation.created_at)}</div>
                              {isActive ? (
                                <div className="mt-3 flex gap-2">
                                  <button className="button-secondary h-9 px-3 text-xs" type="button" onClick={() => handleConsumeReservation(reservation)}>Aplicar na OS</button>
                                  <button className="button-secondary h-9 px-3 text-xs" type="button" onClick={() => handleReleaseReservation(reservation.id)}>Liberar</button>
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                        {!reservations.length ? <div className="text-sm text-slate-500">Nenhuma reserva registrada nesta OS.</div> : null}
                      </div>
                    </div>
                  </Panel>

                  <Panel title="Pecas aplicadas" description="Consumo tecnico com custo historico preservado na OS.">
                    <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
                      <form className="grid gap-3" onSubmit={handleAddPart}>
                        <select className="field-base" value={partForm.item_id || ""} onChange={(e) => setPartForm({ ...partForm, item_id: Number(e.target.value) })} required>
                          <option value="">Selecionar item</option>
                          {inventoryItems.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name} · disp. {item.available_stock}
                            </option>
                          ))}
                        </select>
                        <input className="field-base" type="number" min="0.01" step="0.01" placeholder="Quantidade" value={partForm.quantity} onChange={(e) => setPartForm({ ...partForm, quantity: Number(e.target.value) })} required />
                        <input className="field-base" type="number" min="0" step="0.01" placeholder="Preco de venda na OS" value={partForm.unit_price_snapshot} onChange={(e) => setPartForm({ ...partForm, unit_price_snapshot: Number(e.target.value) })} />
                        <textarea className="textarea-base min-h-24" placeholder="Observacoes da aplicacao" value={partForm.notes} onChange={(e) => setPartForm({ ...partForm, notes: e.target.value })} />
                        <button className="button-primary h-12" type="submit">Adicionar peca</button>
                      </form>

                      <div className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-3">
                          <div className="surface-muted p-4"><div className="text-xs uppercase text-slate-400">Custo pecas</div><div className="mt-2 text-sm font-semibold text-slate-900">{formatCurrency(workOrder.parts_cost_total)}</div></div>
                          <div className="surface-muted p-4"><div className="text-xs uppercase text-slate-400">Receita pecas</div><div className="mt-2 text-sm font-semibold text-slate-900">{formatCurrency(workOrder.parts_revenue_total)}</div></div>
                          <div className="surface-muted p-4"><div className="text-xs uppercase text-slate-400">Lucro bruto</div><div className="mt-2 text-sm font-semibold text-slate-900">{formatCurrency(workOrder.gross_profit)}</div></div>
                        </div>
                        {parts.map((part) => (
                          <div key={part.id} className="surface p-4">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="font-medium text-slate-900">{part.item_name}</div>
                                <div className="mt-1 text-sm text-slate-500">{part.item_sku} · qtd {part.quantity}</div>
                              </div>
                              <div className="flex flex-col items-end gap-2">
                                {part.reversed_at ? <StatusPill tone="slate">Revertida</StatusPill> : null}
                                <StatusPill tone="blue">{formatCurrency(part.unit_price_snapshot * part.quantity)}</StatusPill>
                              </div>
                            </div>
                            <div className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
                              <div>Custo hist.: <span className="font-semibold text-slate-900">{formatCurrency(part.unit_cost_snapshot)}</span></div>
                              <div>Preco hist.: <span className="font-semibold text-slate-900">{formatCurrency(part.unit_price_snapshot)}</span></div>
                            </div>
                            {part.notes ? <div className="mt-3 text-sm text-slate-500">{part.notes}</div> : null}
                            <div className="mt-3 flex items-center justify-between gap-2">
                              {part.reversed_at ? (
                                <div className="text-xs text-slate-400">Revertida em {formatDateTime(part.reversed_at)}</div>
                              ) : (
                                <button className="button-secondary h-9 px-3 text-xs" type="button" onClick={() => handleReversePart(part.id)}>
                                  Reverter peca
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                        {!parts.length ? <div className="text-sm text-slate-500">Nenhuma peca registrada nesta OS.</div> : null}
                      </div>
                    </div>
                  </Panel>

                <Panel title="NFS-e da OS" description="Rascunho fiscal vinculado ao atendimento e pronto para envio ao sistema tributario.">
                  <div className="space-y-3">
                    <button className="button-primary h-12" type="button" onClick={handleCreateFiscalInvoice} disabled={isCreatingFiscalInvoice}>
                      {isCreatingFiscalInvoice ? "Gerando NFS-e..." : "Gerar NFS-e"}
                    </button>
                    {fiscalError ? <div className="rounded-[16px] bg-rose-50 px-4 py-3 text-sm text-rose-700">{fiscalError}</div> : null}
                    <div className="surface-muted p-4">
                      <div className="text-xs uppercase text-slate-400">Quantidade</div>
                      <div className="mt-2 text-lg font-semibold text-slate-900">{fiscalInvoices.length}</div>
                    </div>
                    {fiscalInvoices.map((invoice) => (
                      <div key={invoice.id} className="surface p-4">
                        {(() => {
                          const preview = fiscalPreviews[invoice.id];
                          return (
                            <>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="font-medium text-slate-900">{invoice.provider}</div>
                            <div className="mt-1 text-sm text-slate-500">{invoice.service_description}</div>
                          </div>
                          <StatusPill tone={invoice.status === "AUTORIZADA" ? "green" : invoice.status === "REJEITADA" || invoice.status === "ERRO" ? "red" : "yellow"}>{invoice.status}</StatusPill>
                        </div>
                        <div className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
                          <div>Valor: <span className="font-semibold text-slate-900">{formatCurrency(invoice.service_value)}</span></div>
                          <div>Serie: <span className="font-semibold text-slate-900">{invoice.series || "-"}</span></div>
                        </div>
                        {invoice.error_message ? <div className="mt-3 text-sm text-rose-600">{invoice.error_message}</div> : null}
                        {preview ? (
                          <div className="mt-3 space-y-3">
                            <StatusPill tone={preview.is_valid ? "green" : "red"}>{preview.is_valid ? "XML valido" : "XML com pendencias"}</StatusPill>
                            {preview.errors.length ? (
                              <div className="rounded-[16px] bg-rose-50 p-3 text-xs text-rose-700">
                                {preview.errors.map((item) => <div key={item}>{item}</div>)}
                              </div>
                            ) : null}
                            {preview.warnings.length ? (
                              <div className="rounded-[16px] bg-amber-50 p-3 text-xs text-amber-700">
                                {preview.warnings.map((item) => <div key={item}>{item}</div>)}
                              </div>
                            ) : null}
                            <details className="rounded-[16px] border border-slate-200 bg-slate-950 p-3 text-xs text-slate-100">
                              <summary className="cursor-pointer text-slate-200">Ver XML ABRASF</summary>
                              <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-words">{preview.provider_request_xml}</pre>
                            </details>
                          </div>
                        ) : null}
                        {invoice.status === "RASCUNHO" || invoice.status === "PENDENTE_ENVIO" ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button className="button-secondary h-9 px-3 text-xs" type="button" onClick={() => handlePreviewFiscalInvoice(invoice.id)}>
                              Validar XML
                            </button>
                            <button className="button-secondary h-9 px-3 text-xs disabled:cursor-not-allowed disabled:opacity-50" type="button" disabled={preview ? !preview.is_valid : true} onClick={() => handleSendFiscalInvoice(invoice.id)}>
                              Enviar para Cubatao
                            </button>
                          </div>
                        ) : null}
                            </>
                          );
                        })()}
                      </div>
                    ))}
                    {!fiscalInvoices.length ? <div className="text-sm text-slate-500">Nenhuma NFS-e criada para esta OS.</div> : null}
                  </div>
                </Panel>

                <Panel title="Acoes rapidas">
                    <div className="grid gap-3">
                      <Link className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" href={`/customers/${workOrder.customer_id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                        Abrir cliente
                        <UserRound className="h-4 w-4" />
                      </Link>
                      {workOrder.equipment_id ? (
                        <Link className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" href={`/equipments/${workOrder.equipment_id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                          Abrir equipamento
                          <Wrench className="h-4 w-4" />
                        </Link>
                      ) : null}
                      {workOrder.demand_id ? (
                        <Link className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" href={`/demands/${workOrder.demand_id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                          Abrir demanda origem
                          <ClipboardList className="h-4 w-4" />
                        </Link>
                      ) : (
                        <Link className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" href={`/quotes${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                          Ver orcamentos
                          <FileSpreadsheet className="h-4 w-4" />
                        </Link>
                      )}
                      <button className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" type="button" onClick={() => openWorkOrderPdf(workOrder.id).catch((err) => setError(getErrorMessage(err, "Erro ao abrir PDF")))}>
                        Abrir PDF
                        <ClipboardList className="h-4 w-4" />
                      </button>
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
