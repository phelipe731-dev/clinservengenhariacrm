"use client";

import { Activity, Boxes, ClipboardList, Plus, ShieldCheck, Wrench } from "lucide-react";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

import { CompactMetrics } from "@/components/compact-metrics";
import { CustomerCreateModal } from "@/components/customer-create-modal";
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
import { createEquipment, fetchCustomerUnits, fetchCustomers, fetchEquipmentDetail, fetchEquipments } from "@/lib/api";
import { getErrorMessage, settleObject } from "@/lib/async";
import { buildWorkOrderCreateHref } from "@/lib/crm-links";
import { equipmentStatusLabel, equipmentStatusTone } from "@/lib/crm-display";
import { isLocalPreviewMode } from "@/lib/preview";
import type { Customer, CustomerUnit, Equipment, EquipmentDetail } from "@/types/crm";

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

const previewUnitsByCustomer: Record<number, CustomerUnit[]> = {
  1: [
    { id: 11, customer_id: 1, name: "Unidade Gonzaga", address: "Av. Ana Costa, 400", contact_name: "Julia", phone: "(13) 3333-1101", notes: null, created_at: "2026-08-10T12:00:00Z" },
    { id: 12, customer_id: 1, name: "Centro Esterilizacao", address: "Rua Tolentino Filgueiras, 78", contact_name: "Bruna", phone: "(13) 3333-1102", notes: null, created_at: "2026-08-10T12:10:00Z" },
  ],
  2: [{ id: 21, customer_id: 2, name: "Bloco Cirurgico", address: "Av. Kennedy, 1300", contact_name: "Ricardo", phone: "(13) 3222-7701", notes: null, created_at: "2026-08-09T09:40:00Z" }],
};

const previewEquipments: Equipment[] = [
  {
    id: 1,
    customer_id: 1,
    unit_id: 11,
    name: "Autoclave Cristofoli 21L",
    category: "Autoclave",
    manufacturer: "Cristofoli",
    model: "Vitale 21",
    serial_number: "CR-21098",
    asset_tag: "EQ-001",
    status: "ATIVO",
    supplier_name: "Dental Tech",
    created_at: "2026-08-10T12:20:00Z",
  },
  {
    id: 2,
    customer_id: 2,
    unit_id: 21,
    name: "Compressor Schulz CSV 20",
    category: "Compressor",
    manufacturer: "Schulz",
    model: "CSV 20",
    serial_number: "SC-55109",
    asset_tag: "EQ-014",
    status: "AGUARDANDO_PECA",
    supplier_name: "Master Ar",
    created_at: "2026-08-09T11:00:00Z",
  },
  {
    id: 3,
    customer_id: 1,
    unit_id: 12,
    name: "Seladora Evox",
    category: "Seladora",
    manufacturer: "Evox",
    model: "SE-900",
    serial_number: "EV-44021",
    asset_tag: "EQ-007",
    status: "EM_MANUTENCAO",
    supplier_name: "Dental Tech",
    created_at: "2026-08-08T10:00:00Z",
  },
];

export default function EquipmentsPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [unitsByCustomer, setUnitsByCustomer] = useState<Record<number, CustomerUnit[]>>({});
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [customerFilter, setCustomerFilter] = useState("ALL");
  const [unitFilter, setUnitFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [manufacturerFilter, setManufacturerFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [equipmentModalOpen, setEquipmentModalOpen] = useState(false);
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null);
  const [selectedEquipmentDetail, setSelectedEquipmentDetail] = useState<EquipmentDetail | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    customer_id: 0,
    unit_id: 0,
    name: "",
    category: "",
    manufacturer: "",
    model: "",
    serial_number: "",
    asset_tag: "",
    status: "ATIVO",
  });

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        if (isLocalPreviewMode()) {
          setCustomers(previewCustomers);
          setUnitsByCustomer(previewUnitsByCustomer);
          setEquipments(previewEquipments);
          setError("");
          return;
        }

        const { data, errors } = await settleObject({
          customers: fetchCustomers(),
          equipments: fetchEquipments(),
        });
        if (data.customers) setCustomers(data.customers);
        if (data.equipments) setEquipments(data.equipments);

        if (data.customers) {
          const unitResults = await Promise.allSettled(data.customers.map((customer) => fetchCustomerUnits(customer.id)));
          const nextUnitsByCustomer: Record<number, CustomerUnit[]> = {};
          data.customers.forEach((customer, index) => {
            const result = unitResults[index];
            nextUnitsByCustomer[customer.id] = result.status === "fulfilled" ? result.value : [];
          });
          setUnitsByCustomer(nextUnitsByCustomer);
        }

        if (errors.equipments) {
          setError(errors.equipments);
        } else {
          const warnings = [errors.customers].filter(Boolean);
          setError(warnings.length ? `Carga parcial: ${warnings.join(" | ")}` : "");
        }
      } catch (err) {
        setError(getErrorMessage(err, "Erro ao carregar equipamentos"));
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  useEffect(() => {
    if (!drawerOpen || !selectedEquipment || isLocalPreviewMode()) return;
    fetchEquipmentDetail(selectedEquipment.id)
      .then(setSelectedEquipmentDetail)
      .catch(() => setSelectedEquipmentDetail(null));
  }, [drawerOpen, selectedEquipment]);

  function handleCustomerCreated(customer: Customer) {
    setCustomers((prev) => [...prev, customer].sort((left, right) => left.legal_name.localeCompare(right.legal_name)));
    setUnitsByCustomer((prev) => ({ ...prev, [customer.id]: [] }));
    setForm((prev) => ({ ...prev, customer_id: customer.id, unit_id: 0 }));
  }

  async function handleCreateEquipment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const created = await createEquipment({
        ...form,
        unit_id: form.unit_id || null,
        manufacturer: form.manufacturer || null,
        model: form.model || null,
        serial_number: form.serial_number || null,
        asset_tag: form.asset_tag || null,
      });
      setEquipments((prev) => [created, ...prev]);
      setEquipmentModalOpen(false);
      setForm({
        customer_id: 0,
        unit_id: 0,
        name: "",
        category: "",
        manufacturer: "",
        model: "",
        serial_number: "",
        asset_tag: "",
        status: "ATIVO",
      });
    } catch (err) {
      setFormError(getErrorMessage(err, "Erro ao criar equipamento"));
    } finally {
      setSaving(false);
    }
  }

  const filteredEquipments = equipments.filter((equipment) => {
    const customer = customers.find((item) => item.id === equipment.customer_id);
    const unit = unitsByCustomer[equipment.customer_id]?.find((item) => item.id === equipment.unit_id);
    const matchesSearch =
      !search ||
      `${equipment.name} ${equipment.category} ${equipment.manufacturer || ""} ${equipment.model || ""} ${equipment.serial_number || ""} ${customer?.legal_name || ""}`.toLowerCase().includes(search.toLowerCase());
    const matchesCustomer = customerFilter === "ALL" || equipment.customer_id === Number(customerFilter);
    const matchesUnit = unitFilter === "ALL" || equipment.unit_id === Number(unitFilter);
    const matchesCategory = categoryFilter === "ALL" || equipment.category === categoryFilter;
    const matchesManufacturer = manufacturerFilter === "ALL" || (equipment.manufacturer || "") === manufacturerFilter;
    const matchesStatus = statusFilter === "ALL" || equipment.status === statusFilter;
    return matchesSearch && matchesCustomer && matchesUnit && matchesCategory && matchesManufacturer && matchesStatus;
  });

  const columns: DataTableColumn<Equipment>[] = [
    {
      key: "equipment",
      header: "Equipamento",
      sortValue: (row) => row.name,
      render: (equipment) => (
        <div>
          <div className="font-medium text-slate-900">{equipment.name}</div>
          <div className="mt-1 text-xs text-slate-500">{equipment.asset_tag || "Sem patrimonio"}</div>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Cliente / unidade",
      render: (equipment) => {
        const customer = customers.find((item) => item.id === equipment.customer_id);
        const unit = unitsByCustomer[equipment.customer_id]?.find((item) => item.id === equipment.unit_id);
        return (
          <div>
            <div className="text-sm text-slate-900">{customer?.trade_name || customer?.legal_name || "-"}</div>
            <div className="mt-1 text-xs text-slate-500">{unit?.name || "Sem unidade"}</div>
          </div>
        );
      },
    },
    {
      key: "category",
      header: "Categoria",
      sortValue: (row) => row.category,
      render: (equipment) => equipment.category,
    },
    {
      key: "manufacturer",
      header: "Fabricante / modelo",
      render: (equipment) => [equipment.manufacturer, equipment.model].filter(Boolean).join(" / ") || "-",
    },
    {
      key: "serial",
      header: "Numero de serie",
      sortValue: (row) => row.serial_number || "",
      render: (equipment) => equipment.serial_number || "-",
    },
    {
      key: "status",
      header: "Status",
      render: (equipment) => <StatusPill tone={equipmentStatusTone(equipment.status)}>{equipmentStatusLabel(equipment.status)}</StatusPill>,
    },
    {
      key: "last",
      header: "Ultima OS",
      render: () => <span className="text-sm text-slate-500">Consultar historico</span>,
    },
    {
      key: "actions",
      header: "Acoes",
      className: "w-[80px]",
      render: (equipment) => (
        <div onClick={(event) => event.stopPropagation()}>
          <RowActionsMenu
            items={[
              {
                label: "Ver detalhes",
                onSelect: () => {
                  setSelectedEquipment(equipment);
                  setSelectedEquipmentDetail(null);
                  setDrawerOpen(true);
                },
              },
              {
                label: "Abrir equipamento",
                onSelect: () => {
                  window.location.href = `/equipments/${equipment.id}${isLocalPreviewMode() ? "?preview=1" : ""}`;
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
            title="Equipamentos"
            subtitle="Gerencie o inventario tecnico por cliente, unidade, serie e status operacional."
            actions={
              <button className="button-primary" type="button" onClick={() => setEquipmentModalOpen(true)}>
                + Novo equipamento
              </button>
            }
          />

          {error ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <CompactMetrics
            items={[
              { label: "equipamentos ativos", value: equipments.length, icon: Boxes, tone: "blue" },
              { label: "em manutencao", value: equipments.filter((item) => item.status === "EM_MANUTENCAO").length, icon: Wrench, tone: "yellow" },
              { label: "operacionais", value: equipments.filter((item) => item.status === "ATIVO").length, icon: ShieldCheck, tone: "green" },
              { label: "sob analise", value: equipments.filter((item) => item.status === "AGUARDANDO_PECA" || item.status === "CONDENADO").length, icon: Activity, tone: "default" },
            ]}
          />

          <DataToolbar
            search={<SearchInput value={search} onChange={setSearch} placeholder="Buscar equipamentos" />}
            filters={
              <>
                <select className="field-base h-10 min-w-[150px]" value={customerFilter} onChange={(event) => setCustomerFilter(event.target.value)}>
                  <option value="ALL">Cliente</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.legal_name}
                    </option>
                  ))}
                </select>
                <select className="field-base h-10 min-w-[150px]" value={unitFilter} onChange={(event) => setUnitFilter(event.target.value)}>
                  <option value="ALL">Unidade</option>
                  {Object.values(unitsByCustomer).flat().map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name}
                    </option>
                  ))}
                </select>
                <select className="field-base h-10 min-w-[150px]" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
                  <option value="ALL">Categoria</option>
                  {[...new Set(equipments.map((equipment) => equipment.category))].map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
                <select className="field-base h-10 min-w-[150px]" value={manufacturerFilter} onChange={(event) => setManufacturerFilter(event.target.value)}>
                  <option value="ALL">Fabricante</option>
                  {[...new Set(equipments.map((equipment) => equipment.manufacturer).filter(Boolean))].map((manufacturer) => (
                    <option key={manufacturer} value={manufacturer || ""}>
                      {manufacturer}
                    </option>
                  ))}
                </select>
                <select className="field-base h-10 min-w-[150px]" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="ALL">Status</option>
                  <option value="ATIVO">Ativo</option>
                  <option value="EM_MANUTENCAO">Em manutencao</option>
                  <option value="AGUARDANDO_PECA">Aguardando peca</option>
                  <option value="CONDENADO">Condenado</option>
                </select>
              </>
            }
          />

          <DataTable
            columns={columns}
            rows={filteredEquipments}
            rowKey={(equipment) => equipment.id}
            loading={loading}
            onRowClick={(equipment) => {
              setSelectedEquipment(equipment);
              setSelectedEquipmentDetail(null);
              setDrawerOpen(true);
            }}
            renderMobileRow={(equipment) => {
              const customer = customers.find((item) => item.id === equipment.customer_id);
              const unit = unitsByCustomer[equipment.customer_id]?.find((item) => item.id === equipment.unit_id);
              return (
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-medium text-slate-900">{equipment.name}</div>
                      <div className="mt-1 text-xs text-slate-500">{customer?.trade_name || customer?.legal_name || "-"}</div>
                    </div>
                    <div onClick={(event) => event.stopPropagation()}>
                      <RowActionsMenu
                        items={[
                          {
                            label: "Ver detalhes",
                            onSelect: () => {
                              setSelectedEquipment(equipment);
                              setSelectedEquipmentDetail(null);
                              setDrawerOpen(true);
                            },
                          },
                        ]}
                      />
                    </div>
                  </div>
                  <div className="text-sm text-slate-500">{unit?.name || "Sem unidade"} · {equipment.serial_number || "Sem serie"}</div>
                  <StatusPill tone={equipmentStatusTone(equipment.status)}>{equipmentStatusLabel(equipment.status)}</StatusPill>
                </div>
              );
            }}
            emptyState={
              <EmptyState
                title="Nenhum equipamento cadastrado"
                description="Cadastre o primeiro equipamento para iniciar o inventario tecnico e o historico de manutencao."
                action={
                  <button className="button-primary" type="button" onClick={() => setEquipmentModalOpen(true)}>
                    + Novo equipamento
                  </button>
                }
              />
            }
          />

          <CustomerCreateModal open={customerModalOpen} onClose={() => setCustomerModalOpen(false)} onCreated={handleCustomerCreated} />

          <FormModal
            open={equipmentModalOpen}
            onClose={() => setEquipmentModalOpen(false)}
            title="Novo equipamento"
            description="Cadastre o ativo tecnico e vincule ao cliente e unidade."
            maxWidthClassName="max-w-4xl"
            footer={
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                <button className="button-secondary" type="button" onClick={() => setCustomerModalOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Novo cliente
                </button>
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <button className="button-secondary" type="button" onClick={() => setEquipmentModalOpen(false)}>
                    Cancelar
                  </button>
                  <button className="button-primary" form="equipment-create-form" type="submit" disabled={saving}>
                    {saving ? "Salvando equipamento..." : "Salvar equipamento"}
                  </button>
                </div>
              </div>
            }
          >
            <form id="equipment-create-form" className="space-y-4" onSubmit={handleCreateEquipment}>
              {formError ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</div> : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <select className="field-base sm:col-span-2" value={form.customer_id || ""} onChange={(event) => setForm({ ...form, customer_id: Number(event.target.value), unit_id: 0 })} required>
                  <option value="">Cliente *</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.legal_name}
                    </option>
                  ))}
                </select>
                <select className="field-base sm:col-span-2" value={form.unit_id || ""} onChange={(event) => setForm({ ...form, unit_id: Number(event.target.value) })}>
                  <option value="">Unidade</option>
                  {(unitsByCustomer[form.customer_id] || []).map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name}
                    </option>
                  ))}
                </select>
                <input className="field-base sm:col-span-2" placeholder="Nome do equipamento *" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
                <input className="field-base" placeholder="Categoria *" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} required />
                <select className="field-base" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
                  <option value="ATIVO">Ativo</option>
                  <option value="EM_MANUTENCAO">Em manutencao</option>
                  <option value="AGUARDANDO_PECA">Aguardando peca</option>
                  <option value="CONDENADO">Condenado</option>
                </select>
                <input className="field-base" placeholder="Fabricante" value={form.manufacturer} onChange={(event) => setForm({ ...form, manufacturer: event.target.value })} />
                <input className="field-base" placeholder="Modelo" value={form.model} onChange={(event) => setForm({ ...form, model: event.target.value })} />
                <input className="field-base" placeholder="Numero de serie" value={form.serial_number} onChange={(event) => setForm({ ...form, serial_number: event.target.value })} />
                <input className="field-base" placeholder="Patrimonio" value={form.asset_tag} onChange={(event) => setForm({ ...form, asset_tag: event.target.value })} />
              </div>
            </form>
          </FormModal>

          <DetailDrawer
            open={drawerOpen && Boolean(selectedEquipment)}
            onClose={() => setDrawerOpen(false)}
            title={selectedEquipment?.name || "Equipamento"}
            description="Consulta rapida do ativo tecnico e das proximas acoes."
            footer={
              selectedEquipment ? (
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <Link
                    className="button-secondary"
                    href={buildWorkOrderCreateHref({
                      preview: isLocalPreviewMode(),
                      customerId: selectedEquipment.customer_id,
                      unitId: selectedEquipment.unit_id,
                      equipmentId: selectedEquipment.id,
                    })}
                  >
                    + Nova OS
                  </Link>
                  <Link className="button-primary" href={`/equipments/${selectedEquipment.id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                    Abrir equipamento
                  </Link>
                </div>
              ) : null
            }
          >
            {selectedEquipment ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Cliente</div>
                    <div className="mt-2 text-sm text-slate-900">{customers.find((item) => item.id === selectedEquipment.customer_id)?.legal_name || "-"}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Unidade</div>
                    <div className="mt-2 text-sm text-slate-900">{unitsByCustomer[selectedEquipment.customer_id]?.find((item) => item.id === selectedEquipment.unit_id)?.name || "Sem unidade"}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Fabricante / modelo</div>
                    <div className="mt-2 text-sm text-slate-900">{[selectedEquipment.manufacturer, selectedEquipment.model].filter(Boolean).join(" / ") || "-"}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Status</div>
                    <div className="mt-2"><StatusPill tone={equipmentStatusTone(selectedEquipment.status)}>{equipmentStatusLabel(selectedEquipment.status)}</StatusPill></div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Numero de serie</div>
                    <div className="mt-2 text-sm text-slate-900">{selectedEquipment.serial_number || "-"}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">OS em aberto</div>
                    <div className="mt-2 text-sm text-slate-900">{selectedEquipmentDetail?.open_work_orders_count ?? "-"}</div>
                  </div>
                </div>

                <section className="surface p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <ClipboardList className="h-4 w-4 text-slate-400" />
                    Historico rapido
                  </div>
                  <div className="text-sm text-slate-500">
                    {selectedEquipmentDetail?.open_work_orders_count
                      ? "Existe atendimento em andamento vinculado a este equipamento."
                      : "Sem ordens de servico abertas no momento."}
                  </div>
                </section>
              </div>
            ) : null}
          </DetailDrawer>
        </div>
      )}
    </ProtectedPage>
  );
}
