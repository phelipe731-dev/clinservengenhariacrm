"use client";

import { FormEvent, useEffect, useState } from "react";
import { Building2, FileSpreadsheet, Landmark, MapPin, Search, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { createCustomer, createCustomerUnit, fetchCustomers, fetchCustomerUnits } from "@/lib/api";
import { toneBadgeText } from "@/lib/crm-display";
import { isLocalPreviewMode } from "@/lib/preview";
import type { Customer, CustomerUnit } from "@/types/crm";

const previewCustomers: Customer[] = [
  {
    id: 1,
    legal_name: "Clinica Oral Prime",
    trade_name: "Oral Prime",
    document: "12.345.678/0001-90",
    phone: "(13) 3333-1100",
    email: "financeiro@oralprime.com.br",
    city: "Santos",
    state: "SP",
    customer_type: "CLINICA",
    retains_iss: true,
    fiscal_notes: "Solicita resumo fiscal antes da emissao da NFS-e.",
    contact_name: "Fernanda",
    average_payment_term: "28 dias",
    created_at: "2026-08-10T12:00:00Z",
    is_active: true
  },
  {
    id: 2,
    legal_name: "Hospital Sao Lucas",
    trade_name: "Sao Lucas",
    document: "54.777.120/0001-31",
    phone: "(13) 3222-7777",
    email: "compras@saolucas.com.br",
    city: "Praia Grande",
    state: "SP",
    customer_type: "HOSPITAL",
    retains_iss: false,
    fiscal_notes: null,
    contact_name: "Marcelo",
    average_payment_term: "21 dias",
    created_at: "2026-08-09T09:30:00Z",
    is_active: true
  },
  {
    id: 3,
    legal_name: "Consultorio Dr. Miguel",
    trade_name: "Dr. Miguel",
    document: "98.111.550/0001-22",
    phone: "(13) 3444-2211",
    email: "contato@drmiguel.com.br",
    city: "Sao Vicente",
    state: "SP",
    customer_type: "CONSULTORIO",
    retains_iss: false,
    fiscal_notes: null,
    contact_name: "Miguel",
    average_payment_term: "14 dias",
    created_at: "2026-08-08T15:15:00Z",
    is_active: true
  }
];

const previewUnitsByCustomer: Record<number, CustomerUnit[]> = {
  1: [
    { id: 11, customer_id: 1, name: "Unidade Gonzaga", address: "Av. Ana Costa, 400", contact_name: "Julia", phone: "(13) 3333-1101", notes: null, created_at: "2026-08-10T12:00:00Z" },
    { id: 12, customer_id: 1, name: "Centro Esterilizacao", address: "Rua Tolentino Filgueiras, 78", contact_name: "Bruna", phone: "(13) 3333-1102", notes: null, created_at: "2026-08-10T12:10:00Z" }
  ],
  2: [
    { id: 21, customer_id: 2, name: "Bloco Cirurgico", address: "Av. Kennedy, 1300", contact_name: "Ricardo", phone: "(13) 3222-7701", notes: null, created_at: "2026-08-09T09:40:00Z" }
  ],
  3: [
    { id: 31, customer_id: 3, name: "Sala 01", address: "Rua Jacob Emerick, 200", contact_name: "Miguel", phone: "(13) 3444-2211", notes: null, created_at: "2026-08-08T15:20:00Z" }
  ]
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [units, setUnits] = useState<CustomerUnit[]>([]);
  const [error, setError] = useState("");

  const [customerForm, setCustomerForm] = useState({
    legal_name: "",
    trade_name: "",
    document: "",
    city: "",
    state: "",
    customer_type: "CLINICA"
  });
  const [unitForm, setUnitForm] = useState({
    customer_id: 0,
    name: "",
    contact_name: "",
    phone: ""
  });

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setCustomers(previewCustomers);
      setSelectedCustomerId(1);
      setUnits(previewUnitsByCustomer[1]);
      setError("");
      return;
    }
    fetchCustomers().then(setCustomers).catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setUnits(selectedCustomerId ? previewUnitsByCustomer[selectedCustomerId] ?? [] : []);
      return;
    }
    if (!selectedCustomerId) {
      setUnits([]);
      return;
    }
    fetchCustomerUnits(selectedCustomerId).then(setUnits).catch((err) => setError(err.message));
  }, [selectedCustomerId]);

  async function handleCreateCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const created = await createCustomer(customerForm);
      const nextCustomers = [...customers, created].sort((a, b) => a.legal_name.localeCompare(b.legal_name));
      setCustomers(nextCustomers);
      setSelectedCustomerId(created.id);
      setUnitForm((prev) => ({ ...prev, customer_id: created.id }));
      setCustomerForm({ legal_name: "", trade_name: "", document: "", city: "", state: "", customer_type: "CLINICA" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar cliente");
    }
  }

  async function handleCreateUnit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const created = await createCustomerUnit(unitForm);
      setUnits((prev) => [...prev, created]);
      setUnitForm((prev) => ({ ...prev, name: "", contact_name: "", phone: "" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar unidade");
    }
  }

  return (
    <ProtectedPage>
      {() => (
        <div className="space-y-6">
          <PageHeader
            title="Clientes e unidades"
            subtitle="Cadastro fiscal e operacional com unidades vinculadas para preparar OS, agenda e orcamentos."
            badge={<StatusPill tone="blue">{customers.length} clientes</StatusPill>}
          />

          {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <div className="grid gap-4 xl:grid-cols-4">
            {[
              { label: "Clientes ativos", value: customers.length.toString(), icon: Building2, tone: "blue" as const },
              { label: "Com retencao ISS", value: customers.filter((item) => item.retains_iss).length.toString(), icon: ShieldCheck, tone: "yellow" as const },
              { label: "Unidades mapeadas", value: Object.values(previewUnitsByCustomer).flat().length.toString(), icon: MapPin, tone: "slate" as const },
              { label: "Prazo medio", value: "21 dias", icon: Landmark, tone: "green" as const }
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

          <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
            <Panel title="Novo cliente" description="Entrada rapida para cadastro fiscal e operacional.">
              <form className="grid gap-3 sm:grid-cols-2" onSubmit={handleCreateCustomer}>
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Razao social" value={customerForm.legal_name} onChange={(e) => setCustomerForm({ ...customerForm, legal_name: e.target.value })} required />
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Nome fantasia" value={customerForm.trade_name} onChange={(e) => setCustomerForm({ ...customerForm, trade_name: e.target.value })} />
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="CNPJ ou CPF" value={customerForm.document} onChange={(e) => setCustomerForm({ ...customerForm, document: e.target.value })} required />
                <select className="h-12 rounded-2xl border border-slate-300 px-4" value={customerForm.customer_type} onChange={(e) => setCustomerForm({ ...customerForm, customer_type: e.target.value })}>
                  <option value="CLINICA">Clinica</option>
                  <option value="HOSPITAL">Hospital</option>
                  <option value="CONSULTORIO">Consultorio</option>
                  <option value="EMPRESA_PRIVADA">Empresa privada</option>
                  <option value="ORGAO_PUBLICO">Orgao publico</option>
                  <option value="OUTRO">Outro</option>
                </select>
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Cidade" value={customerForm.city} onChange={(e) => setCustomerForm({ ...customerForm, city: e.target.value })} />
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="UF" value={customerForm.state} onChange={(e) => setCustomerForm({ ...customerForm, state: e.target.value.toUpperCase() })} maxLength={2} />
                <button className="h-12 rounded-2xl bg-brand-600 px-4 text-sm font-semibold text-white sm:col-span-2" type="submit">
                  Salvar cliente
                </button>
              </form>
            </Panel>

            <Panel title="Unidade do cliente" description="Selecione um cliente e registre suas unidades operacionais.">
              <form className="grid gap-3" onSubmit={handleCreateUnit}>
                <select
                  className="h-12 rounded-2xl border border-slate-300 px-4"
                  value={unitForm.customer_id || ""}
                  onChange={(e) => {
                    const value = Number(e.target.value);
                    setUnitForm({ ...unitForm, customer_id: value });
                    setSelectedCustomerId(value);
                  }}
                  required
                >
                  <option value="">Selecione um cliente</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.legal_name}
                    </option>
                  ))}
                </select>
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Nome da unidade" value={unitForm.name} onChange={(e) => setUnitForm({ ...unitForm, name: e.target.value })} required />
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Responsavel" value={unitForm.contact_name} onChange={(e) => setUnitForm({ ...unitForm, contact_name: e.target.value })} />
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Telefone" value={unitForm.phone} onChange={(e) => setUnitForm({ ...unitForm, phone: e.target.value })} />
                <button className="h-12 rounded-2xl bg-slate-900 px-4 text-sm font-semibold text-white" type="submit">
                  Adicionar unidade
                </button>
              </form>
            </Panel>
          </div>

          <Panel title="Base de clientes">
            <div className="mb-4 flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
              <Search className="h-4 w-4 shrink-0" />
              <span className="truncate">Buscar por cliente, documento, cidade ou observacao fiscal</span>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Cliente</th>
                    <th className="px-4 py-3 font-medium">Documento</th>
                    <th className="px-4 py-3 font-medium">Cidade</th>
                    <th className="px-4 py-3 font-medium">Tipo</th>
                    <th className="px-4 py-3 font-medium">ISS</th>
                    <th className="px-4 py-3 font-medium">Prazo</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((customer) => (
                    <tr key={customer.id} className="cursor-pointer border-t border-slate-100 bg-white" onClick={() => { setSelectedCustomerId(customer.id); setUnitForm((prev) => ({ ...prev, customer_id: customer.id })); }}>
                      <td className="px-4 py-4">
                        <Link className="font-medium text-slate-900 hover:text-brand-600" href={`/customers/${customer.id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                          {customer.legal_name}
                        </Link>
                        <div className="text-slate-500">{customer.trade_name || "-"}</div>
                      </td>
                      <td className="px-4 py-4 font-mono text-xs">{customer.document}</td>
                      <td className="px-4 py-4">{customer.city || "-"}</td>
                      <td className="px-4 py-4">{customer.customer_type}</td>
                      <td className="px-4 py-4">
                        <StatusPill tone={customer.retains_iss ? "yellow" : "green"}>{customer.retains_iss ? "Retem" : "Normal"}</StatusPill>
                      </td>
                      <td className="px-4 py-4">{customer.average_payment_term || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title="Unidades selecionadas" description="Mapa rapido das unidades do cliente ativo.">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {units.map((unit) => (
                <div key={unit.id} className="rounded-[22px] border border-slate-200 bg-slate-50 p-4">
                  <div className="font-medium text-slate-900">{unit.name}</div>
                  <div className="mt-2 text-sm text-slate-500">{unit.address || "Endereco nao informado"}</div>
                  <div className="mt-2 text-sm text-slate-500">{unit.contact_name || "Sem responsavel definido"}</div>
                  <div className="text-sm text-slate-500">{unit.phone || "-"}</div>
                </div>
              ))}
              {!units.length ? <div className="text-sm text-slate-500">Selecione um cliente para ver ou criar unidades.</div> : null}
            </div>
          </Panel>
        </div>
      )}
    </ProtectedPage>
  );
}
