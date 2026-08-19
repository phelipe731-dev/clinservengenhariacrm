"use client";

import { Building2, ChevronRight, ClipboardList, FileText, Landmark, MapPin, ReceiptText, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { CompactMetrics } from "@/components/compact-metrics";
import { CustomerCreateModal } from "@/components/customer-create-modal";
import { CustomerUnitCreateModal } from "@/components/customer-unit-create-modal";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { DataToolbar } from "@/components/data-toolbar";
import { DetailDrawer } from "@/components/detail-drawer";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { ProtectedPage } from "@/components/protected-page";
import { RowActionsMenu } from "@/components/row-actions-menu";
import { SearchInput } from "@/components/search-input";
import { StatusPill } from "@/components/status-pill";
import { fetchCustomers, fetchCustomerUnits } from "@/lib/api";
import { getErrorMessage } from "@/lib/async";
import { buildWorkOrderCreateHref } from "@/lib/crm-links";
import { isLocalPreviewMode } from "@/lib/preview";
import type { Customer, CustomerUnit } from "@/types/crm";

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
    zip_code: "11060-000",
    customer_type: "CLINICA",
    retains_iss: true,
    fiscal_notes: "Solicita resumo fiscal antes da emissao da NFS-e.",
    contact_name: "Fernanda",
    contact_phone: "(13) 3333-1111",
    notes: null,
    average_payment_term: "28 dias",
    created_at: "2026-08-10T12:00:00Z",
    is_active: true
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
    zip_code: "11703-200",
    customer_type: "HOSPITAL",
    retains_iss: false,
    fiscal_notes: null,
    contact_name: "Marcelo",
    contact_phone: null,
    notes: null,
    average_payment_term: "21 dias",
    created_at: "2026-08-09T09:30:00Z",
    is_active: true
  },
  {
    id: 3,
    legal_name: "Consultorio Dr. Miguel",
    trade_name: "Dr. Miguel",
    document: "98.111.550/0001-22",
    state_registration: null,
    municipal_registration: null,
    phone: "(13) 3444-2211",
    email: "contato@drmiguel.com.br",
    address: "Rua Jacob Emerick, 200",
    city: "Sao Vicente",
    state: "SP",
    zip_code: "11320-210",
    customer_type: "CONSULTORIO",
    retains_iss: false,
    fiscal_notes: null,
    contact_name: "Miguel",
    contact_phone: null,
    notes: null,
    average_payment_term: "14 dias",
    created_at: "2026-08-08T15:15:00Z",
    is_active: true
  }
];

const previewUnitsByCustomer: Record<number, CustomerUnit[]> = {
  1: [
    { id: 11, customer_id: 1, name: "Unidade Gonzaga", address: "Av. Ana Costa, 400", contact_name: "Julia", phone: "(13) 3333-1101", notes: "Maior volume de corretivas.", created_at: "2026-08-10T12:00:00Z" },
    { id: 12, customer_id: 1, name: "Centro Esterilizacao", address: "Rua Tolentino Filgueiras, 78", contact_name: "Bruna", phone: "(13) 3333-1102", notes: "Equipe pede retorno no mesmo dia.", created_at: "2026-08-10T12:10:00Z" }
  ],
  2: [
    { id: 21, customer_id: 2, name: "Bloco Cirurgico", address: "Av. Kennedy, 1300", contact_name: "Ricardo", phone: "(13) 3222-7701", notes: null, created_at: "2026-08-09T09:40:00Z" }
  ],
  3: [
    { id: 31, customer_id: 3, name: "Sala 01", address: "Rua Jacob Emerick, 200", contact_name: "Miguel", phone: "(13) 3444-2211", notes: null, created_at: "2026-08-08T15:20:00Z" }
  ]
};

function averagePaymentTerm(customers: Customer[]): string {
  const values = customers
    .map((customer) => Number(customer.average_payment_term?.match(/\d+/)?.[0] || ""))
    .filter((value) => Number.isFinite(value) && value > 0);
  if (!values.length) return "-";
  const total = values.reduce((sum, value) => sum + value, 0);
  return `${Math.round(total / values.length)} dias`;
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [unitsByCustomer, setUnitsByCustomer] = useState<Record<number, CustomerUnit[]>>({});
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [fiscalFilter, setFiscalFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ACTIVE");
  const [cityFilter, setCityFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        if (isLocalPreviewMode()) {
          setCustomers(previewCustomers);
          setUnitsByCustomer(previewUnitsByCustomer);
          setError("");
          return;
        }

        const fetchedCustomers = await fetchCustomers();
        setCustomers(fetchedCustomers);
        const results = await Promise.allSettled(fetchedCustomers.map((customer) => fetchCustomerUnits(customer.id)));
        const nextUnitsByCustomer: Record<number, CustomerUnit[]> = {};
        fetchedCustomers.forEach((customer, index) => {
          const result = results[index];
          nextUnitsByCustomer[customer.id] = result.status === "fulfilled" ? result.value : [];
        });
        setUnitsByCustomer(nextUnitsByCustomer);
        setError("");
      } catch (err) {
        setError(getErrorMessage(err, "Erro ao carregar clientes"));
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  function handleCustomerCreated(customer: Customer) {
    setCustomers((prev) => [...prev, customer].sort((left, right) => left.legal_name.localeCompare(right.legal_name)));
    setUnitsByCustomer((prev) => ({ ...prev, [customer.id]: [] }));
    setSelectedCustomer(customer);
    setDrawerOpen(true);
  }

  function handleUnitCreated(unit: CustomerUnit) {
    setUnitsByCustomer((prev) => ({ ...prev, [unit.customer_id]: [...(prev[unit.customer_id] || []), unit] }));
  }

  const filteredCustomers = customers.filter((customer) => {
    const cityState = `${customer.city || ""}/${customer.state || ""}`.trim();
    const matchesSearch = !search || `${customer.legal_name} ${customer.trade_name || ""} ${customer.document} ${cityState}`.toLowerCase().includes(search.toLowerCase());
    const matchesType = typeFilter === "ALL" || customer.customer_type === typeFilter;
    const matchesFiscal =
      fiscalFilter === "ALL" ||
      (fiscalFilter === "RETEM_ISS" && customer.retains_iss) ||
      (fiscalFilter === "COM_OBS" && Boolean(customer.fiscal_notes)) ||
      (fiscalFilter === "REGULAR" && !customer.retains_iss && !customer.fiscal_notes);
    const matchesStatus = statusFilter === "ALL" || (statusFilter === "ACTIVE" ? customer.is_active : !customer.is_active);
    const matchesCity = cityFilter === "ALL" || cityState === cityFilter;
    return matchesSearch && matchesType && matchesFiscal && matchesStatus && matchesCity;
  });

  const columns: DataTableColumn<Customer>[] = [
    {
      key: "customer",
      header: "Cliente",
      sortValue: (row) => row.legal_name,
      render: (customer) => (
        <div>
          <div className="font-medium text-slate-900">{customer.legal_name}</div>
          <div className="mt-1 text-xs text-slate-500">{customer.trade_name || customer.customer_type}</div>
        </div>
      ),
    },
    {
      key: "document",
      header: "Documento",
      sortValue: (row) => row.document,
      render: (customer) => <span className="font-mono text-sm text-slate-700">{customer.document}</span>,
    },
    {
      key: "city",
      header: "Cidade / UF",
      sortValue: (row) => `${row.city || ""}-${row.state || ""}`,
      render: (customer) => [customer.city, customer.state].filter(Boolean).join(" / ") || "-",
    },
    {
      key: "units",
      header: "Unidades",
      sortValue: (row) => unitsByCustomer[row.id]?.length || 0,
      render: (customer) => <span className="text-sm text-slate-700">{unitsByCustomer[customer.id]?.length || 0}</span>,
    },
    {
      key: "fiscal",
      header: "Situacao fiscal",
      render: (customer) => (
        <StatusPill tone={customer.retains_iss ? "yellow" : customer.fiscal_notes ? "blue" : "green"}>
          {customer.retains_iss ? "Retem ISS" : customer.fiscal_notes ? "Revisar fiscal" : "Fluxo normal"}
        </StatusPill>
      ),
    },
    {
      key: "actions",
      header: "Acoes",
      className: "w-[80px]",
      render: (customer) => (
        <div onClick={(event) => event.stopPropagation()}>
          <RowActionsMenu
            items={[
              {
                label: "Ver detalhes",
                onSelect: () => {
                  setSelectedCustomer(customer);
                  setDrawerOpen(true);
                },
              },
              {
                label: "Nova unidade",
                onSelect: () => {
                  setSelectedCustomer(customer);
                  setUnitModalOpen(true);
                },
              },
            ]}
          />
        </div>
      ),
    },
  ];

  const selectedUnits = selectedCustomer ? unitsByCustomer[selectedCustomer.id] || [] : [];

  return (
    <ProtectedPage>
      {() => (
        <div className="space-y-5">
          <PageHeader
            title="Clientes"
            subtitle="Gerencie clientes, unidades e informacoes fiscais."
            actions={
              <>
                <button className="button-secondary" type="button" onClick={() => setUnitModalOpen(true)} disabled={!customers.length}>
                  + Nova unidade
                </button>
                <button className="button-primary" type="button" onClick={() => setCustomerModalOpen(true)}>
                  + Novo cliente
                </button>
              </>
            }
          />

          {error ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <CompactMetrics
            items={[
              { label: "clientes ativos", value: customers.filter((customer) => customer.is_active).length, icon: Building2, tone: "blue" },
              { label: "unidades", value: Object.values(unitsByCustomer).reduce((sum, units) => sum + units.length, 0), icon: MapPin, tone: "default" },
              { label: "com retencao de ISS", value: customers.filter((customer) => customer.retains_iss).length, icon: ShieldCheck, tone: "yellow" },
              { label: "prazo medio", value: averagePaymentTerm(customers), icon: Landmark, tone: "green" },
            ]}
          />

          <DataToolbar
            search={<SearchInput value={search} onChange={setSearch} placeholder="Buscar clientes" />}
            filters={
              <>
                <select className="field-base h-10 min-w-[150px]" value={cityFilter} onChange={(event) => setCityFilter(event.target.value)}>
                  <option value="ALL">Cidade / UF</option>
                  {[...new Set(customers.map((customer) => [customer.city, customer.state].filter(Boolean).join("/") || "").filter(Boolean))].map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                <select className="field-base h-10 min-w-[150px]" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
                  <option value="ALL">Tipo de cliente</option>
                  <option value="CLINICA">Clinica</option>
                  <option value="HOSPITAL">Hospital</option>
                  <option value="CONSULTORIO">Consultorio</option>
                  <option value="EMPRESA_PRIVADA">Empresa privada</option>
                  <option value="ORGAO_PUBLICO">Orgao publico</option>
                  <option value="OUTRO">Outro</option>
                </select>
                <select className="field-base h-10 min-w-[150px]" value={fiscalFilter} onChange={(event) => setFiscalFilter(event.target.value)}>
                  <option value="ALL">Situacao fiscal</option>
                  <option value="REGULAR">Fluxo normal</option>
                  <option value="RETEM_ISS">Retem ISS</option>
                  <option value="COM_OBS">Com observacao</option>
                </select>
                <select className="field-base h-10 min-w-[150px]" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="ALL">Todos</option>
                  <option value="ACTIVE">Ativos</option>
                  <option value="INACTIVE">Inativos</option>
                </select>
              </>
            }
          />

          <DataTable
            columns={columns}
            rows={filteredCustomers}
            rowKey={(customer) => customer.id}
            loading={loading}
            onRowClick={(customer) => {
              setSelectedCustomer(customer);
              setDrawerOpen(true);
            }}
            renderMobileRow={(customer) => (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-slate-900">{customer.legal_name}</div>
                    <div className="mt-1 text-xs text-slate-500">{customer.document}</div>
                  </div>
                  <div onClick={(event) => event.stopPropagation()}>
                    <RowActionsMenu
                      items={[
                        {
                          label: "Ver detalhes",
                          onSelect: () => {
                            setSelectedCustomer(customer);
                            setDrawerOpen(true);
                          },
                        },
                        {
                          label: "Nova unidade",
                          onSelect: () => {
                            setSelectedCustomer(customer);
                            setUnitModalOpen(true);
                          },
                        },
                      ]}
                    />
                  </div>
                </div>
                <div className="text-sm text-slate-600">{[customer.city, customer.state].filter(Boolean).join(" / ") || "Cidade nao informada"}</div>
                <div className="flex items-center justify-between">
                  <StatusPill tone={customer.retains_iss ? "yellow" : customer.fiscal_notes ? "blue" : "green"}>
                    {customer.retains_iss ? "Retem ISS" : customer.fiscal_notes ? "Revisar fiscal" : "Fluxo normal"}
                  </StatusPill>
                  <span className="text-xs text-slate-500">{unitsByCustomer[customer.id]?.length || 0} unidades</span>
                </div>
              </div>
            )}
            emptyState={
              <EmptyState
                title="Nenhum cliente cadastrado"
                description="Cadastre o primeiro cliente para iniciar unidades, agenda, ordens de servico e faturamento."
                action={
                  <button className="button-primary" type="button" onClick={() => setCustomerModalOpen(true)}>
                    + Novo cliente
                  </button>
                }
              />
            }
          />

          <CustomerCreateModal open={customerModalOpen} onClose={() => setCustomerModalOpen(false)} onCreated={handleCustomerCreated} />
          <CustomerUnitCreateModal
            open={unitModalOpen}
            onClose={() => setUnitModalOpen(false)}
            customers={customers}
            initialCustomerId={selectedCustomer?.id ?? null}
            onCreated={handleUnitCreated}
          />

          <DetailDrawer
            open={drawerOpen && Boolean(selectedCustomer)}
            onClose={() => setDrawerOpen(false)}
            title={selectedCustomer?.trade_name || selectedCustomer?.legal_name || "Cliente"}
            description="Consulta rapida do cadastro, contato e operacao."
            footer={
              selectedCustomer ? (
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <button className="button-secondary" type="button" onClick={() => setUnitModalOpen(true)}>
                    + Nova unidade
                  </button>
                  <Link
                    className="button-secondary"
                    href={buildWorkOrderCreateHref({
                      preview: isLocalPreviewMode(),
                      customerId: selectedCustomer.id,
                    })}
                  >
                    + Nova OS
                  </Link>
                  <Link className="button-primary" href={`/customers/${selectedCustomer.id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                    Abrir cadastro completo
                  </Link>
                </div>
              ) : null
            }
          >
            {selectedCustomer ? (
              <div className="space-y-6">
                <section className="grid gap-3 sm:grid-cols-2">
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Documento</div>
                    <div className="mt-2 font-mono text-sm text-slate-900">{selectedCustomer.document}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Cidade / UF</div>
                    <div className="mt-2 text-sm text-slate-900">{[selectedCustomer.city, selectedCustomer.state].filter(Boolean).join(" / ") || "Nao informado"}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Contato</div>
                    <div className="mt-2 text-sm text-slate-900">{selectedCustomer.contact_name || "Nao informado"}</div>
                    <div className="mt-1 text-sm text-slate-500">{selectedCustomer.phone || selectedCustomer.contact_phone || "Sem telefone"}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Situacao fiscal</div>
                    <div className="mt-2">
                      <StatusPill tone={selectedCustomer.retains_iss ? "yellow" : selectedCustomer.fiscal_notes ? "blue" : "green"}>
                        {selectedCustomer.retains_iss ? "Retem ISS" : selectedCustomer.fiscal_notes ? "Revisar fiscal" : "Fluxo normal"}
                      </StatusPill>
                    </div>
                  </div>
                </section>

                <section>
                  <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <MapPin className="h-4 w-4 text-slate-400" />
                    Unidades
                  </div>
                  <div className="space-y-3">
                    {selectedUnits.length ? (
                      selectedUnits.map((unit) => (
                        <div key={unit.id} className="surface p-4">
                          <div className="font-medium text-slate-900">{unit.name}</div>
                          <div className="mt-1 text-sm text-slate-500">{unit.address || "Endereco nao informado"}</div>
                          <div className="mt-2 text-sm text-slate-500">{unit.contact_name || "Sem responsavel"} · {unit.phone || "Sem telefone"}</div>
                        </div>
                      ))
                    ) : (
                      <EmptyState title="Nenhuma unidade registrada" description="Adicione a primeira unidade operacional deste cliente." />
                    )}
                  </div>
                </section>

                <section className="grid gap-3 sm:grid-cols-2">
                  <Link className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" href={`/work-orders${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                    Ordens de servico
                    <ClipboardList className="h-4 w-4" />
                  </Link>
                  <Link className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" href={`/quotes${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                    Orcamentos
                    <FileText className="h-4 w-4" />
                  </Link>
                  <div className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700">
                    Equipamentos
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </div>
                  <div className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700">
                    Contatos e historico
                    <UserRound className="h-4 w-4 text-slate-400" />
                  </div>
                </section>

                {selectedCustomer.fiscal_notes ? (
                  <section className="surface p-4">
                    <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <ReceiptText className="h-4 w-4 text-slate-400" />
                      Observacoes fiscais
                    </div>
                    <div className="text-sm text-slate-600">{selectedCustomer.fiscal_notes}</div>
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
