"use client";

import { ClipboardList, FileText, Package, UserRound, Wrench } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useMemo, useRef, useState } from "react";

import { CompactMetrics } from "@/components/compact-metrics";
import { CustomerCreateModal } from "@/components/customer-create-modal";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { DataToolbar } from "@/components/data-toolbar";
import { DetailDrawer } from "@/components/detail-drawer";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { ProtectedPage } from "@/components/protected-page";
import { RowActionsMenu } from "@/components/row-actions-menu";
import { SearchInput } from "@/components/search-input";
import { StatusPill } from "@/components/status-pill";
import { createWorkOrder, fetchCustomerUnits, fetchCustomers, fetchDemands, fetchEquipments, fetchUsers, fetchWorkOrderDetail, fetchWorkOrders, openWorkOrderPdf, updateWorkOrder } from "@/lib/api";
import { getErrorMessage, settleObject } from "@/lib/async";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import { workOrderPartsStatusLabel, workOrderPartsStatusTone, workOrderStatusLabel, workOrderStatusTone } from "@/lib/crm-display";
import type { CurrentUser } from "@/types/auth";
import type { Customer, CustomerUnit, Demand, Equipment, WorkOrder, WorkOrderDetail } from "@/types/crm";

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
    contact_name: "Marcelo",
    contact_phone: null,
    notes: null,
    average_payment_term: "21 dias",
    created_at: "2026-08-09T09:30:00Z",
    is_active: true,
  },
];

const previewDemands: Demand[] = [
  { id: 1, code: "DEM-000201", customer_id: 1, unit_id: 11, equipment_id: 1, requester_name: "Fernanda", requester_phone: "(13) 99999-1100", title: "Autoclave com falha de aquecimento", description: "Equipamento parou no ciclo final e nao seca a carga.", origin: "WHATSAPP", priority: "URGENTE", status: "TRIAGEM", assigned_user_id: 5, created_by_user_id: 5, created_at: "2026-08-12T10:15:00Z", updated_at: "2026-08-12T10:15:00Z" },
  { id: 2, code: "DEM-000200", customer_id: 2, unit_id: 21, equipment_id: 2, requester_name: "Ricardo", requester_phone: "(13) 99999-2200", title: "Compressor com oscilacao de pressao", description: "Equipe relata perda de rendimento no bloco cirurgico.", origin: "TELEFONE", priority: "ALTA", status: "AGUARDANDO_ORCAMENTO", assigned_user_id: 2, created_by_user_id: 2, created_at: "2026-08-11T15:30:00Z", updated_at: "2026-08-11T16:00:00Z" },
];

const previewUnitsByCustomer: Record<number, CustomerUnit[]> = {
  1: [
    { id: 11, customer_id: 1, name: "Unidade Gonzaga", address: "Av. Ana Costa, 400", contact_name: "Julia", phone: "(13) 3333-1101", notes: null, created_at: "2026-08-10T12:00:00Z" },
    { id: 12, customer_id: 1, name: "Centro Esterilizacao", address: "Rua Tolentino Filgueiras, 78", contact_name: "Bruna", phone: "(13) 3333-1102", notes: null, created_at: "2026-08-10T12:10:00Z" },
  ],
  2: [{ id: 21, customer_id: 2, name: "Bloco Cirurgico", address: "Av. Kennedy, 1300", contact_name: "Ricardo", phone: "(13) 3222-7701", notes: null, created_at: "2026-08-09T09:40:00Z" }],
};

const previewEquipments: Equipment[] = [
  { id: 1, customer_id: 1, unit_id: 11, name: "Autoclave Cristofoli 21L", category: "Autoclave", manufacturer: "Cristofoli", model: "Vitale 21", serial_number: "CR-21098", asset_tag: "EQ-001", status: "ATIVO", supplier_name: null, created_at: "2026-08-10T12:20:00Z" },
  { id: 2, customer_id: 2, unit_id: 21, name: "Compressor Schulz CSV 20", category: "Compressor", manufacturer: "Schulz", model: "CSV 20", serial_number: "SC-55109", asset_tag: "EQ-014", status: "AGUARDANDO_PECA", supplier_name: null, created_at: "2026-08-09T11:00:00Z" },
];

const previewUsers: CurrentUser[] = [
  { id: 2, name: "Rafael", email: "rafael@clinserv.com.br", role: "TECNICO", is_active: true, created_at: "2026-08-01T08:00:00Z" },
  { id: 3, name: "Marcos", email: "marcos@clinserv.com.br", role: "TECNICO", is_active: true, created_at: "2026-08-01T08:00:00Z" },
  { id: 5, name: "Ana Paula", email: "ana@clinserv.com.br", role: "GESTOR", is_active: true, created_at: "2026-08-01T08:00:00Z" },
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

const initialWorkOrderForm = {
  customer_id: 0,
  unit_id: 0,
  demand_id: 0,
  equipment_id: 0,
  technician_id: 0,
  status: "ABERTA",
  reported_issue: "",
  inspection_notes: "",
  diagnosis: "",
  probable_cause: "",
  recommended_service: "",
  executed_service: "",
  technical_notes: "",
  future_recommendations: "",
  total_value: 0,
  service_date: "",
  concluded_at: "",
};

function parsePositiveInt(value: string | null): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 0;
}

function WorkOrdersPageContent() {
  const searchParams = useSearchParams();
  const handledSearchRef = useRef("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [unitsByCustomer, setUnitsByCustomer] = useState<Record<number, CustomerUnit[]>>({});
  const [demands, setDemands] = useState<Demand[]>([]);
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [users, setUsers] = useState<CurrentUser[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [technicianFilter, setTechnicianFilter] = useState("ALL");
  const [customerFilter, setCustomerFilter] = useState("ALL");
  const [periodFilter, setPeriodFilter] = useState("ALL");
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [selectedWorkOrder, setSelectedWorkOrder] = useState<WorkOrder | null>(null);
  const [selectedWorkOrderDetail, setSelectedWorkOrderDetail] = useState<WorkOrderDetail | null>(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusDraft, setStatusDraft] = useState("ABERTA");
  const [form, setForm] = useState(initialWorkOrderForm);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        if (isLocalPreviewMode()) {
          setCustomers(previewCustomers);
          setUnitsByCustomer(previewUnitsByCustomer);
          setDemands(previewDemands);
          setEquipments(previewEquipments);
          setUsers(previewUsers);
          setWorkOrders(previewWorkOrders);
          setError("");
          return;
        }
        const { data, errors } = await settleObject({
          customers: fetchCustomers(),
          demands: fetchDemands(),
          equipments: fetchEquipments(),
          users: fetchUsers(),
          workOrders: fetchWorkOrders(),
        });
        if (data.customers) setCustomers(data.customers);
        if (data.demands) setDemands(data.demands);
        if (data.equipments) setEquipments(data.equipments);
        if (data.users) setUsers(data.users);
        if (data.workOrders) setWorkOrders(data.workOrders);
        if (data.customers) {
          const unitResults = await Promise.allSettled(data.customers.map((customer) => fetchCustomerUnits(customer.id)));
          const nextUnitsByCustomer: Record<number, CustomerUnit[]> = {};
          data.customers.forEach((customer, index) => {
            const result = unitResults[index];
            nextUnitsByCustomer[customer.id] = result.status === "fulfilled" ? result.value : [];
          });
          setUnitsByCustomer(nextUnitsByCustomer);
        }

        if (errors.workOrders) {
          setError(errors.workOrders);
        } else {
          const warnings = [errors.customers, errors.demands, errors.equipments, errors.users].filter(Boolean);
          setError(warnings.length ? `Carga parcial: ${warnings.join(" | ")}` : "");
        }
      } catch (err) {
        setError(getErrorMessage(err, "Erro ao carregar ordens de servico"));
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  const availableUnits = useMemo(() => unitsByCustomer[form.customer_id] || [], [form.customer_id, unitsByCustomer]);

  function resetForm(nextForm: Partial<typeof initialWorkOrderForm> = {}) {
    setForm({ ...initialWorkOrderForm, ...nextForm });
  }

  function openQuickView(workOrder: WorkOrder) {
    setSelectedWorkOrder(workOrder);
    setSelectedWorkOrderDetail(null);
    setQuickViewOpen(true);
  }

  function openCreateDrawer(nextForm: Partial<typeof initialWorkOrderForm> = {}) {
    resetForm(nextForm);
    setFormError("");
    setCreateDrawerOpen(true);
  }

  useEffect(() => {
    if (!quickViewOpen || !selectedWorkOrder) return;
    if (isLocalPreviewMode()) {
      setSelectedWorkOrderDetail({
        ...selectedWorkOrder,
        customer_name: customers.find((item) => item.id === selectedWorkOrder.customer_id)?.legal_name || "-",
        unit_name: unitsByCustomer[selectedWorkOrder.customer_id]?.find((item) => item.id === selectedWorkOrder.unit_id)?.name || null,
        equipment_name: equipments.find((item) => item.id === selectedWorkOrder.equipment_id)?.name || null,
        technician_name: users.find((item) => item.id === selectedWorkOrder.technician_id)?.name || null,
        demand_code: demands.find((item) => item.id === selectedWorkOrder.demand_id)?.code || null,
        parts_cost_total: 0,
        parts_revenue_total: 0,
        gross_profit: selectedWorkOrder.total_value,
        margin_percent_real: 0,
        reserved_parts_total: 0,
      });
      setStatusDraft(selectedWorkOrder.status);
      return;
    }
    fetchWorkOrderDetail(selectedWorkOrder.id)
      .then((detail) => {
        setSelectedWorkOrderDetail(detail);
        setStatusDraft(detail.status);
      })
      .catch(() => setSelectedWorkOrderDetail(null));
  }, [quickViewOpen, selectedWorkOrder, customers, demands, equipments, unitsByCustomer, users]);

  useEffect(() => {
    if (loading || !searchParams || searchParams.get("create") !== "1") return;

    const signature = searchParams.toString();
    if (!signature || handledSearchRef.current === signature) return;

    handledSearchRef.current = signature;
    const customerId = parsePositiveInt(searchParams.get("customer_id"));
    const unitId = parsePositiveInt(searchParams.get("unit_id"));
    const equipmentId = parsePositiveInt(searchParams.get("equipment_id"));
    const demandId = parsePositiveInt(searchParams.get("demand_id"));
    const demand = demandId ? demands.find((item) => item.id === demandId) : undefined;
    const equipment = equipmentId ? equipments.find((item) => item.id === equipmentId) : undefined;

    openCreateDrawer({
      customer_id: demand?.customer_id || equipment?.customer_id || customerId || 0,
      unit_id: demand?.unit_id || equipment?.unit_id || unitId || 0,
      demand_id: demand?.id || 0,
      equipment_id: demand?.equipment_id || equipment?.id || 0,
      reported_issue: demand?.description || demand?.title || "",
    });

    if (typeof window !== "undefined") {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.delete("create");
      nextUrl.searchParams.delete("customer_id");
      nextUrl.searchParams.delete("unit_id");
      nextUrl.searchParams.delete("equipment_id");
      nextUrl.searchParams.delete("demand_id");
      const nextSearch = nextUrl.searchParams.toString();
      window.history.replaceState({}, "", `${nextUrl.pathname}${nextSearch ? `?${nextSearch}` : ""}`);
    }
  }, [demands, equipments, loading, searchParams]);

  function handleCustomerCreated(customer: Customer) {
    setCustomers((prev) => [...prev, customer].sort((left, right) => left.legal_name.localeCompare(right.legal_name)));
    setUnitsByCustomer((prev) => ({ ...prev, [customer.id]: [] }));
    setForm((prev) => ({ ...prev, customer_id: customer.id, unit_id: 0, demand_id: 0, equipment_id: 0 }));
  }

  function duplicateWorkOrder(workOrder: WorkOrder) {
    openCreateDrawer({
      customer_id: workOrder.customer_id,
      unit_id: workOrder.unit_id || 0,
      demand_id: workOrder.demand_id || 0,
      equipment_id: workOrder.equipment_id || 0,
      technician_id: workOrder.technician_id || 0,
      status: "ABERTA",
      reported_issue: workOrder.reported_issue || "",
      inspection_notes: workOrder.inspection_notes || "",
      diagnosis: workOrder.diagnosis || "",
      probable_cause: workOrder.probable_cause || "",
      recommended_service: workOrder.recommended_service || "",
      executed_service: workOrder.executed_service || "",
      technical_notes: workOrder.technical_notes || "",
      future_recommendations: workOrder.future_recommendations || "",
      total_value: workOrder.total_value,
      service_date: "",
      concluded_at: "",
    });
  }

  async function handleCreateWorkOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const created = await createWorkOrder({
        ...form,
        unit_id: form.unit_id || null,
        demand_id: form.demand_id || null,
        equipment_id: form.equipment_id || null,
        technician_id: form.technician_id || null,
        inspection_notes: form.inspection_notes || null,
        diagnosis: form.diagnosis || null,
        probable_cause: form.probable_cause || null,
        recommended_service: form.recommended_service || null,
        executed_service: form.executed_service || null,
        technical_notes: form.technical_notes || null,
        future_recommendations: form.future_recommendations || null,
        service_date: form.service_date || null,
        concluded_at: form.concluded_at || null,
      });
      setWorkOrders((prev) => [created, ...prev]);
      setCreateDrawerOpen(false);
      resetForm();
    } catch (err) {
      setFormError(getErrorMessage(err, "Erro ao criar OS"));
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateStatus() {
    if (!selectedWorkOrder) return;
    setStatusSaving(true);
    try {
      const updated = await updateWorkOrder(selectedWorkOrder.id, { status: statusDraft });
      setWorkOrders((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setSelectedWorkOrder(updated);
      setSelectedWorkOrderDetail((prev) => (prev ? { ...prev, status: updated.status } : prev));
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao atualizar status"));
    } finally {
      setStatusSaving(false);
    }
  }

  async function handleCancelWorkOrder(workOrder: WorkOrder) {
    try {
      const updated = await updateWorkOrder(workOrder.id, { status: "CANCELADA" });
      setWorkOrders((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao cancelar OS"));
    }
  }

  const now = new Date();
  const last7Days = new Date(now);
  last7Days.setDate(now.getDate() - 7);
  const last30Days = new Date(now);
  last30Days.setDate(now.getDate() - 30);

  const filteredWorkOrders = workOrders.filter((workOrder) => {
    const customer = customers.find((item) => item.id === workOrder.customer_id);
    const equipment = equipments.find((item) => item.id === workOrder.equipment_id);
    const technician = users.find((item) => item.id === workOrder.technician_id);
    const matchesSearch =
      !search ||
      `${workOrder.code} ${customer?.legal_name || ""} ${equipment?.name || ""} ${technician?.name || ""} ${workOrder.diagnosis || ""}`.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === "ALL" || workOrder.status === statusFilter;
    const matchesTechnician = technicianFilter === "ALL" || workOrder.technician_id === Number(technicianFilter);
    const matchesCustomer = customerFilter === "ALL" || workOrder.customer_id === Number(customerFilter);
    const matchesPeriod =
      periodFilter === "ALL" ||
      (periodFilter === "30" && new Date(workOrder.opened_at) >= last30Days) ||
      (periodFilter === "7" && new Date(workOrder.opened_at) >= last7Days);
    return matchesSearch && matchesStatus && matchesTechnician && matchesCustomer && matchesPeriod;
  });

  const columns: DataTableColumn<WorkOrder>[] = [
    {
      key: "code",
      header: "OS",
      sortValue: (row) => row.code,
      render: (workOrder) => (
        <div>
          <div className="font-medium text-slate-900">{workOrder.code}</div>
          <div className="mt-1 text-xs text-slate-500">{formatDateTime(workOrder.opened_at)}</div>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Cliente",
      render: (workOrder) => customers.find((item) => item.id === workOrder.customer_id)?.trade_name || customers.find((item) => item.id === workOrder.customer_id)?.legal_name || "-",
    },
    {
      key: "equipment",
      header: "Equipamento",
      render: (workOrder) => equipments.find((item) => item.id === workOrder.equipment_id)?.name || "-",
    },
    {
      key: "technician",
      header: "Tecnico",
      render: (workOrder) => users.find((item) => item.id === workOrder.technician_id)?.name || "-",
    },
    {
      key: "diagnosis",
      header: "Diagnostico",
      render: (workOrder) => <span className="line-clamp-2 text-sm text-slate-700">{workOrder.diagnosis || workOrder.reported_issue || "-"}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (workOrder) => <StatusPill tone={workOrderStatusTone(workOrder.status)}>{workOrderStatusLabel(workOrder.status)}</StatusPill>,
    },
    {
      key: "parts",
      header: "Pecas",
      render: (workOrder) => <StatusPill tone={workOrderPartsStatusTone(workOrder.parts_status)}>{workOrderPartsStatusLabel(workOrder.parts_status)}</StatusPill>,
    },
    {
      key: "value",
      header: "Valor",
      sortValue: (row) => row.total_value,
      render: (workOrder) => formatCurrency(workOrder.total_value),
    },
    {
      key: "actions",
      header: "Acoes",
      className: "w-[80px]",
      render: (workOrder) => (
        <div onClick={(event) => event.stopPropagation()}>
          <RowActionsMenu
            items={[
              {
                label: "Abrir OS",
                onSelect: () => {
                  window.location.href = `/work-orders/${workOrder.id}${isLocalPreviewMode() ? "?preview=1" : ""}`;
                },
              },
              {
                label: "Editar",
                onSelect: () => {
                  window.location.href = `/work-orders/${workOrder.id}${isLocalPreviewMode() ? "?preview=1" : ""}`;
                },
              },
              {
                label: "Alterar status",
                onSelect: () => {
                  openQuickView(workOrder);
                },
              },
              {
                label: "Adicionar pecas",
                onSelect: () => {
                  window.location.href = `/work-orders/${workOrder.id}${isLocalPreviewMode() ? "?preview=1" : ""}`;
                },
              },
              {
                label: "Gerar PDF",
                onSelect: () => {
                  openWorkOrderPdf(workOrder.id).catch((err) => setError(getErrorMessage(err, "Erro ao gerar PDF")));
                },
              },
              {
                label: "Duplicar",
                onSelect: () => duplicateWorkOrder(workOrder),
              },
              {
                label: "Cancelar",
                tone: "danger",
                disabled: workOrder.status === "CANCELADA",
                onSelect: () => handleCancelWorkOrder(workOrder),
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
            title="Ordens de servico"
            subtitle="Controle a fila tecnica, diagnosticos, pecas e conclusao dos atendimentos."
            actions={
              <button
                className="button-primary"
                type="button"
                onClick={() => {
                  openCreateDrawer();
                }}
              >
                + Nova OS
              </button>
            }
          />

          {error ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <CompactMetrics
            items={[
              { label: "abertas", value: workOrders.filter((item) => item.status !== "CONCLUIDA" && item.status !== "CANCELADA").length, icon: ClipboardList, tone: "blue" },
              { label: "em execucao", value: workOrders.filter((item) => item.status === "EXECUCAO").length, icon: Wrench, tone: "yellow" },
              { label: "aguardando peca", value: workOrders.filter((item) => item.status === "AGUARDANDO_PECA").length, icon: Package, tone: "default" },
              { label: "valor previsto", value: formatCurrency(workOrders.reduce((sum, item) => sum + item.total_value, 0)), icon: FileText, tone: "green" },
            ]}
          />

          <DataToolbar
            search={<SearchInput value={search} onChange={setSearch} placeholder="Buscar ordens de servico" />}
            filters={
              <>
                <select className="field-base h-10 min-w-[150px]" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="ALL">Status</option>
                  {[...new Set(workOrders.map((workOrder) => workOrder.status))].map((status) => (
                    <option key={status} value={status}>
                      {workOrderStatusLabel(status)}
                    </option>
                  ))}
                </select>
                <select className="field-base h-10 min-w-[150px]" value={technicianFilter} onChange={(event) => setTechnicianFilter(event.target.value)}>
                  <option value="ALL">Tecnico</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
                <select className="field-base h-10 min-w-[150px]" value={customerFilter} onChange={(event) => setCustomerFilter(event.target.value)}>
                  <option value="ALL">Cliente</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.legal_name}
                    </option>
                  ))}
                </select>
                <select className="field-base h-10 min-w-[150px]" value={periodFilter} onChange={(event) => setPeriodFilter(event.target.value)}>
                  <option value="ALL">Periodo</option>
                  <option value="7">Ultimos 7 dias</option>
                  <option value="30">Ultimos 30 dias</option>
                </select>
              </>
            }
          />

          <DataTable
            columns={columns}
            rows={filteredWorkOrders}
            rowKey={(workOrder) => workOrder.id}
            loading={loading}
            onRowClick={openQuickView}
            renderMobileRow={(workOrder) => (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-slate-900">{workOrder.code}</div>
                    <div className="mt-1 text-xs text-slate-500">{customers.find((item) => item.id === workOrder.customer_id)?.trade_name || customers.find((item) => item.id === workOrder.customer_id)?.legal_name || "-"}</div>
                  </div>
                  <div onClick={(event) => event.stopPropagation()}>
                    <RowActionsMenu
                      items={[
                        {
                          label: "Abrir OS",
                          onSelect: () => {
                            window.location.href = `/work-orders/${workOrder.id}${isLocalPreviewMode() ? "?preview=1" : ""}`;
                          },
                        },
                        {
                          label: "Gerar PDF",
                          onSelect: () => {
                            openWorkOrderPdf(workOrder.id).catch((err) => setError(getErrorMessage(err, "Erro ao gerar PDF")));
                          },
                        },
                      ]}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <StatusPill tone={workOrderStatusTone(workOrder.status)}>{workOrderStatusLabel(workOrder.status)}</StatusPill>
                  <StatusPill tone={workOrderPartsStatusTone(workOrder.parts_status)}>{workOrderPartsStatusLabel(workOrder.parts_status)}</StatusPill>
                </div>
                <div className="text-sm text-slate-500">{formatCurrency(workOrder.total_value)}</div>
              </div>
            )}
            emptyState={
              <EmptyState
                title="Nenhuma ordem de servico registrada"
                description="Abra a primeira OS para iniciar o acompanhamento tecnico e financeiro do atendimento."
                action={
                  <button className="button-primary" type="button" onClick={() => openCreateDrawer()}>
                    + Nova OS
                  </button>
                }
              />
            }
          />

          <CustomerCreateModal open={customerModalOpen} onClose={() => setCustomerModalOpen(false)} onCreated={handleCustomerCreated} />

          <DetailDrawer
            open={createDrawerOpen}
            onClose={() => setCreateDrawerOpen(false)}
            title="Nova ordem de servico"
            description="Preencha o atendimento em etapas, mantendo cliente, diagnostico, servicos e conclusao no mesmo fluxo."
            widthClassName="max-w-4xl"
            footer={
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                <button className="button-secondary" type="button" onClick={() => setCustomerModalOpen(true)}>
                  + Novo cliente
                </button>
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <button className="button-secondary" type="button" onClick={() => setCreateDrawerOpen(false)}>
                    Cancelar
                  </button>
                  <button className="button-primary" form="work-order-create-form" type="submit" disabled={saving}>
                    {saving ? "Salvando OS..." : "Salvar OS"}
                  </button>
                </div>
              </div>
            }
          >
            <form id="work-order-create-form" className="space-y-6" onSubmit={handleCreateWorkOrder}>
              {formError ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</div> : null}

              <section className="space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">1. Atendimento</div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    className="field-base sm:col-span-2"
                    value={form.customer_id || ""}
                    onChange={(event) =>
                      setForm((prev) => ({
                        ...prev,
                        customer_id: Number(event.target.value),
                        unit_id: 0,
                        demand_id: 0,
                        equipment_id: 0,
                      }))
                    }
                    required
                  >
                    <option value="">Cliente *</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.legal_name}
                      </option>
                    ))}
                  </select>
                  <select
                    className="field-base"
                    value={form.unit_id || ""}
                    onChange={(event) => {
                      const nextUnitId = Number(event.target.value);
                      setForm((prev) => ({
                        ...prev,
                        unit_id: nextUnitId,
                        demand_id: nextUnitId && prev.demand_id && demands.find((item) => item.id === prev.demand_id)?.unit_id !== nextUnitId ? 0 : prev.demand_id,
                        equipment_id: nextUnitId && prev.equipment_id && equipments.find((item) => item.id === prev.equipment_id)?.unit_id !== nextUnitId ? 0 : prev.equipment_id,
                      }));
                    }}
                    disabled={!form.customer_id}
                  >
                    <option value="">Unidade</option>
                    {availableUnits.map((unit) => (
                      <option key={unit.id} value={unit.id}>
                        {unit.name}
                      </option>
                    ))}
                  </select>
                  <select
                    className="field-base"
                    value={form.demand_id || ""}
                    onChange={(event) => {
                      const nextDemand = demands.find((item) => item.id === Number(event.target.value));
                      setForm((prev) => ({
                        ...prev,
                        customer_id: nextDemand?.customer_id || prev.customer_id,
                        unit_id: nextDemand?.unit_id || prev.unit_id,
                        demand_id: nextDemand?.id || 0,
                        equipment_id: nextDemand?.equipment_id || 0,
                        reported_issue: prev.reported_issue || nextDemand?.description || nextDemand?.title || "",
                      }));
                    }}
                  >
                    <option value="">Demanda</option>
                    {demands
                      .filter((demand) => !form.customer_id || demand.customer_id === form.customer_id)
                      .filter((demand) => !form.unit_id || demand.unit_id === form.unit_id)
                      .map((demand) => (
                        <option key={demand.id} value={demand.id}>
                          {demand.code} · {demand.title}
                        </option>
                      ))}
                  </select>
                  <select
                    className="field-base"
                    value={form.equipment_id || ""}
                    onChange={(event) => {
                      const nextEquipment = equipments.find((item) => item.id === Number(event.target.value));
                      setForm((prev) => ({
                        ...prev,
                        customer_id: nextEquipment?.customer_id || prev.customer_id,
                        unit_id: nextEquipment?.unit_id || prev.unit_id,
                        equipment_id: nextEquipment?.id || 0,
                        demand_id: prev.demand_id && nextEquipment && demands.find((item) => item.id === prev.demand_id)?.equipment_id !== nextEquipment.id ? 0 : prev.demand_id,
                      }));
                    }}
                  >
                    <option value="">Equipamento</option>
                    {equipments
                      .filter((equipment) => !form.customer_id || equipment.customer_id === form.customer_id)
                      .filter((equipment) => !form.unit_id || equipment.unit_id === form.unit_id)
                      .map((equipment) => (
                        <option key={equipment.id} value={equipment.id}>
                          {equipment.name}
                        </option>
                      ))}
                  </select>
                  <select className="field-base" value={form.technician_id || ""} onChange={(event) => setForm({ ...form, technician_id: Number(event.target.value) })}>
                    <option value="">Tecnico</option>
                    {users.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.name}
                      </option>
                    ))}
                  </select>
                  <select className="field-base" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
                    <option value="ABERTA">Aberta</option>
                    <option value="DIAGNOSTICO">Diagnostico</option>
                    <option value="EXECUCAO">Em execucao</option>
                    <option value="AGUARDANDO_PECA">Aguardando peca</option>
                    <option value="CONCLUIDA">Concluida</option>
                  </select>
                  <textarea className="textarea-base min-h-24 sm:col-span-2" placeholder="Defeito relatado" value={form.reported_issue} onChange={(event) => setForm({ ...form, reported_issue: event.target.value })} required />
                  <textarea className="textarea-base min-h-24 sm:col-span-2" placeholder="Inspecao inicial" value={form.inspection_notes} onChange={(event) => setForm({ ...form, inspection_notes: event.target.value })} />
                </div>
              </section>

              <section className="space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">2. Diagnostico</div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <textarea className="textarea-base min-h-24" placeholder="Diagnostico" value={form.diagnosis} onChange={(event) => setForm({ ...form, diagnosis: event.target.value })} />
                  <textarea className="textarea-base min-h-24" placeholder="Causa provavel" value={form.probable_cause} onChange={(event) => setForm({ ...form, probable_cause: event.target.value })} />
                  <textarea className="textarea-base min-h-24 sm:col-span-2" placeholder="Servico recomendado" value={form.recommended_service} onChange={(event) => setForm({ ...form, recommended_service: event.target.value })} />
                </div>
              </section>

              <section className="space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">3. Servicos e pecas</div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <textarea className="textarea-base min-h-24 sm:col-span-2" placeholder="Servico executado" value={form.executed_service} onChange={(event) => setForm({ ...form, executed_service: event.target.value })} />
                  <textarea className="textarea-base min-h-24" placeholder="Notas tecnicas" value={form.technical_notes} onChange={(event) => setForm({ ...form, technical_notes: event.target.value })} />
                  <textarea className="textarea-base min-h-24" placeholder="Recomendacoes futuras" value={form.future_recommendations} onChange={(event) => setForm({ ...form, future_recommendations: event.target.value })} />
                  <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-sm text-slate-500 sm:col-span-2">
                    A aplicacao de pecas, reservas, anexos, fotos e assinatura do cliente continua disponivel dentro da OS apos a abertura.
                  </div>
                </div>
              </section>

              <section className="space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">4. Valores e conclusao</div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input className="field-base" type="number" min="0" step="0.01" placeholder="Valor previsto" value={form.total_value} onChange={(event) => setForm({ ...form, total_value: Number(event.target.value) })} />
                  <input className="field-base" type="datetime-local" value={form.service_date} onChange={(event) => setForm({ ...form, service_date: event.target.value })} />
                  <input className="field-base sm:col-span-2" type="datetime-local" value={form.concluded_at} onChange={(event) => setForm({ ...form, concluded_at: event.target.value })} />
                </div>
              </section>
            </form>
          </DetailDrawer>

          <DetailDrawer
            open={quickViewOpen && Boolean(selectedWorkOrder)}
            onClose={() => setQuickViewOpen(false)}
            title={selectedWorkOrder?.code || "OS"}
            description="Resumo tecnico, financeiro e alteracao rapida de status."
            footer={
              selectedWorkOrder ? (
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
                  <div className="flex items-center gap-2">
                    <select className="field-base h-10 min-w-[180px]" value={statusDraft} onChange={(event) => setStatusDraft(event.target.value)}>
                      <option value="ABERTA">Aberta</option>
                      <option value="DIAGNOSTICO">Diagnostico</option>
                      <option value="EXECUCAO">Em execucao</option>
                      <option value="AGUARDANDO_PECA">Aguardando peca</option>
                      <option value="CONCLUIDA">Concluida</option>
                      <option value="CANCELADA">Cancelada</option>
                    </select>
                    <button className="button-secondary" type="button" onClick={handleUpdateStatus} disabled={statusSaving}>
                      {statusSaving ? "Salvando..." : "Alterar status"}
                    </button>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <button className="button-secondary" type="button" onClick={() => openWorkOrderPdf(selectedWorkOrder.id).catch((err) => setError(getErrorMessage(err, "Erro ao gerar PDF")))}>
                      Gerar PDF
                    </button>
                    <Link className="button-primary" href={`/work-orders/${selectedWorkOrder.id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                      Abrir OS
                    </Link>
                  </div>
                </div>
              ) : null
            }
          >
            {selectedWorkOrderDetail ? (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <StatusPill tone={workOrderStatusTone(selectedWorkOrderDetail.status)}>{workOrderStatusLabel(selectedWorkOrderDetail.status)}</StatusPill>
                  <StatusPill tone={workOrderPartsStatusTone(selectedWorkOrderDetail.parts_status)}>{workOrderPartsStatusLabel(selectedWorkOrderDetail.parts_status)}</StatusPill>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Cliente</div>
                    <div className="mt-2 text-sm text-slate-900">{selectedWorkOrderDetail.customer_name}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Unidade</div>
                    <div className="mt-2 text-sm text-slate-900">{selectedWorkOrderDetail.unit_name || "Nao vinculada"}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Equipamento</div>
                    <div className="mt-2 text-sm text-slate-900">{selectedWorkOrderDetail.equipment_name || "Nao vinculado"}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Tecnico</div>
                    <div className="mt-2 text-sm text-slate-900">{selectedWorkOrderDetail.technician_name || "Nao definido"}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Valor previsto</div>
                    <div className="mt-2 text-sm text-slate-900">{formatCurrency(selectedWorkOrderDetail.total_value)}</div>
                  </div>
                </div>
                <section className="surface p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <UserRound className="h-4 w-4 text-slate-400" />
                    Diagnostico
                  </div>
                  <div className="text-sm text-slate-700">{selectedWorkOrderDetail.diagnosis || selectedWorkOrderDetail.reported_issue || "Sem diagnostico registrado."}</div>
                </section>
                <section className="surface p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Package className="h-4 w-4 text-slate-400" />
                    Ciclo de pecas
                  </div>
                  <div className="text-sm text-slate-700">{workOrderPartsStatusLabel(selectedWorkOrderDetail.parts_status)}</div>
                </section>
              </div>
            ) : (
              <div className="text-sm text-slate-500">Carregando resumo da OS...</div>
            )}
          </DetailDrawer>
        </div>
      )}
    </ProtectedPage>
  );
}

export default function WorkOrdersPage() {
  return (
    <Suspense
      fallback={
        <ProtectedPage>
          {() => <div className="text-sm text-slate-500">Carregando ordens de servico...</div>}
        </ProtectedPage>
      }
    >
      <WorkOrdersPageContent />
    </Suspense>
  );
}
