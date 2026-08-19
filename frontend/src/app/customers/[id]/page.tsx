"use client";

import { FormEvent, useEffect, useState } from "react";
import { Building2, CalendarRange, CircleAlert, ClipboardList, MapPin, ReceiptText, Save } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

import { CompactMetrics } from "@/components/compact-metrics";
import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { fetchCustomerDetail, fetchCustomerUnits, updateCustomer, updateCustomerUnit } from "@/lib/api";
import { getErrorMessage, settleObject } from "@/lib/async";
import { isLocalPreviewMode } from "@/lib/preview";
import type { CustomerDetail, CustomerUnit } from "@/types/crm";

const previewCustomer: CustomerDetail = {
  id: 1,
  legal_name: "Clinica Oral Prime Ltda",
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
  fiscal_notes: "Solicita resumo fiscal antes da emissao da NFS-e e aprovacao via financeiro.",
  contact_name: "Fernanda Lima",
  contact_phone: "(13) 3333-1109",
  notes: null,
  average_payment_term: "28 dias",
  created_at: "2026-08-10T12:00:00Z",
  is_active: true,
  units_count: 2,
  equipments_count: 7,
  open_demands_count: 3,
  open_work_orders_count: 2
};

const previewUnits: CustomerUnit[] = [
  { id: 11, customer_id: 1, name: "Unidade Gonzaga", address: "Av. Ana Costa, 400", contact_name: "Julia", phone: "(13) 3333-1101", notes: "Maior volume de corretivas.", created_at: "2026-08-10T12:00:00Z" },
  { id: 12, customer_id: 1, name: "Centro Esterilizacao", address: "Rua Tolentino Filgueiras, 78", contact_name: "Bruna", phone: "(13) 3333-1102", notes: "Equipe pede retorno no mesmo dia.", created_at: "2026-08-10T12:10:00Z" }
];

type CustomerFormState = {
  trade_name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  zip_code: string;
  contact_name: string;
  contact_phone: string;
  fiscal_notes: string;
  average_payment_term: string;
  notes: string;
};

type UnitFormState = {
  name: string;
  address: string;
  contact_name: string;
  phone: string;
  notes: string;
};

function toCustomerForm(customer: CustomerDetail): CustomerFormState {
  return {
    trade_name: customer.trade_name || "",
    phone: customer.phone || "",
    email: customer.email || "",
    address: customer.address || "",
    city: customer.city || "",
    state: customer.state || "",
    zip_code: customer.zip_code || "",
    contact_name: customer.contact_name || "",
    contact_phone: customer.contact_phone || "",
    fiscal_notes: customer.fiscal_notes || "",
    average_payment_term: customer.average_payment_term || "",
    notes: customer.notes || "",
  };
}

function toUnitForm(unit: CustomerUnit | null): UnitFormState {
  return {
    name: unit?.name || "",
    address: unit?.address || "",
    contact_name: unit?.contact_name || "",
    phone: unit?.phone || "",
    notes: unit?.notes || "",
  };
}

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const customerId = Number(params.id);

  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [units, setUnits] = useState<CustomerUnit[]>([]);
  const [selectedUnitId, setSelectedUnitId] = useState<number | null>(null);
  const [customerForm, setCustomerForm] = useState<CustomerFormState | null>(null);
  const [unitForm, setUnitForm] = useState<UnitFormState>(toUnitForm(null));
  const [error, setError] = useState("");
  const [customerMessage, setCustomerMessage] = useState("");
  const [unitMessage, setUnitMessage] = useState("");
  const [isSavingCustomer, setIsSavingCustomer] = useState(false);
  const [isSavingUnit, setIsSavingUnit] = useState(false);

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setCustomer(previewCustomer);
      setUnits(previewUnits);
      setSelectedUnitId(previewUnits[0]?.id ?? null);
      setCustomerForm(toCustomerForm(previewCustomer));
      setUnitForm(toUnitForm(previewUnits[0] ?? null));
      setError("");
      return;
    }

    settleObject({
      customer: fetchCustomerDetail(customerId),
      units: fetchCustomerUnits(customerId),
    }).then(({ data, errors }) => {
      if (data.customer) {
        setCustomer(data.customer);
        setCustomerForm(toCustomerForm(data.customer));
      }
      if (data.units) {
        setUnits(data.units);
        const firstUnit = data.units[0] ?? null;
        setSelectedUnitId(firstUnit?.id ?? null);
        setUnitForm(toUnitForm(firstUnit));
      }

      if (errors.customer) {
        setError(errors.customer);
      } else {
        const warnings = [errors.units].filter(Boolean);
        setError(warnings.length ? `Carga parcial: ${warnings.join(" | ")}` : "");
      }
    });
  }, [customerId]);

  useEffect(() => {
    const selectedUnit = units.find((unit) => unit.id === selectedUnitId) ?? null;
    setUnitForm(toUnitForm(selectedUnit));
  }, [selectedUnitId, units]);

  async function handleSaveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!customer || !customerForm) return;
    setIsSavingCustomer(true);
    setCustomerMessage("");
    try {
      const updated = await updateCustomer(customer.id, {
        trade_name: customerForm.trade_name || null,
        phone: customerForm.phone || null,
        email: customerForm.email || null,
        address: customerForm.address || null,
        city: customerForm.city || null,
        state: customerForm.state || null,
        zip_code: customerForm.zip_code || null,
        contact_name: customerForm.contact_name || null,
        contact_phone: customerForm.contact_phone || null,
        fiscal_notes: customerForm.fiscal_notes || null,
        average_payment_term: customerForm.average_payment_term || null,
        notes: customerForm.notes || null,
      });
      const nextCustomer: CustomerDetail = {
        ...customer,
        ...updated,
      };
      setCustomer(nextCustomer);
      setCustomerForm(toCustomerForm(nextCustomer));
      setCustomerMessage("Cadastro do cliente atualizado.");
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao atualizar cliente"));
    } finally {
      setIsSavingCustomer(false);
    }
  }

  async function handleSaveUnit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selectedUnit = units.find((unit) => unit.id === selectedUnitId);
    if (!selectedUnit) return;
    setIsSavingUnit(true);
    setUnitMessage("");
    try {
      const updated = await updateCustomerUnit(selectedUnit.id, {
        name: unitForm.name,
        address: unitForm.address || null,
        contact_name: unitForm.contact_name || null,
        phone: unitForm.phone || null,
        notes: unitForm.notes || null,
      });
      setUnits((prev) => prev.map((unit) => (unit.id === updated.id ? updated : unit)));
      setUnitMessage("Unidade atualizada.");
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao atualizar unidade"));
    } finally {
      setIsSavingUnit(false);
    }
  }

  return (
    <ProtectedPage>
      {() => {
        if (!customer && !error) {
          return <div className="text-sm text-slate-500">Carregando cliente...</div>;
        }

        return (
          <div className="space-y-6">
            <PageHeader
              title={customer?.trade_name || customer?.legal_name || "Cliente"}
              subtitle="Visao 360 do cliente com base operacional, fiscal e carteira em andamento."
              badge={<StatusPill tone={customer?.is_active ? "green" : "slate"}>{customer?.is_active ? "Conta ativa" : "Conta pausada"}</StatusPill>}
            />

            {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

            {customer && customerForm ? (
              <>
                <CompactMetrics
                  items={[
                    { label: "unidades", value: customer.units_count, icon: MapPin, tone: "blue" },
                    { label: "equipamentos", value: customer.equipments_count, icon: Building2, tone: "default" },
                    { label: "demandas abertas", value: customer.open_demands_count, icon: CircleAlert, tone: "yellow" },
                    { label: "os em curso", value: customer.open_work_orders_count, icon: ClipboardList, tone: "green" },
                  ]}
                />

                <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
                  <Panel title="Resumo do cliente" description="Edite os dados comerciais e fiscais usados na operacao e na NFS-e.">
                    <form className="space-y-4" onSubmit={handleSaveCustomer}>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <div className="text-xs uppercase text-slate-400">Razao social</div>
                          <div className="mt-1 text-sm font-medium text-slate-900">{customer.legal_name}</div>
                        </div>
                        <div>
                          <div className="text-xs uppercase text-slate-400">Documento</div>
                          <div className="mt-1 font-mono text-sm text-slate-900">{customer.document}</div>
                        </div>
                        <input className="field-base" placeholder="Nome fantasia" value={customerForm.trade_name} onChange={(e) => setCustomerForm({ ...customerForm, trade_name: e.target.value })} />
                        <input className="field-base" placeholder="Telefone principal" value={customerForm.phone} onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })} />
                        <input className="field-base" placeholder="E-mail" type="email" value={customerForm.email} onChange={(e) => setCustomerForm({ ...customerForm, email: e.target.value })} />
                        <input className="field-base" placeholder="Responsavel" value={customerForm.contact_name} onChange={(e) => setCustomerForm({ ...customerForm, contact_name: e.target.value })} />
                        <input className="field-base" placeholder="Telefone do responsavel" value={customerForm.contact_phone} onChange={(e) => setCustomerForm({ ...customerForm, contact_phone: e.target.value })} />
                        <input className="field-base" placeholder="Prazo medio" value={customerForm.average_payment_term} onChange={(e) => setCustomerForm({ ...customerForm, average_payment_term: e.target.value })} />
                        <input className="field-base sm:col-span-2" placeholder="Endereco" value={customerForm.address} onChange={(e) => setCustomerForm({ ...customerForm, address: e.target.value })} />
                        <input className="field-base" placeholder="Cidade" value={customerForm.city} onChange={(e) => setCustomerForm({ ...customerForm, city: e.target.value })} />
                        <input className="field-base" placeholder="UF" maxLength={2} value={customerForm.state} onChange={(e) => setCustomerForm({ ...customerForm, state: e.target.value.toUpperCase() })} />
                        <input className="field-base sm:col-span-2" placeholder="CEP" value={customerForm.zip_code} onChange={(e) => setCustomerForm({ ...customerForm, zip_code: e.target.value })} />
                      </div>

                      <div className="surface-muted p-4">
                        <div className="mb-3 flex items-center gap-2 text-sm font-medium text-slate-900">
                          <ReceiptText className="h-4 w-4 text-sky-700" />
                          Observacoes fiscais
                        </div>
                        <textarea className="textarea-base min-h-24 w-full" placeholder="Orientacoes para faturamento e emissao" value={customerForm.fiscal_notes} onChange={(e) => setCustomerForm({ ...customerForm, fiscal_notes: e.target.value })} />
                      </div>

                      <textarea className="textarea-base min-h-24 w-full" placeholder="Observacoes internas do cliente" value={customerForm.notes} onChange={(e) => setCustomerForm({ ...customerForm, notes: e.target.value })} />

                      {customerMessage ? <div className="rounded-[16px] bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{customerMessage}</div> : null}

                      <button className="button-primary h-12" type="submit" disabled={isSavingCustomer}>
                        <Save className="h-4 w-4" />
                        {isSavingCustomer ? "Salvando cliente..." : "Salvar cliente"}
                      </button>
                    </form>
                  </Panel>

                  <Panel title="Unidades e operacao" description="Base operacional do cliente para agenda, demandas e OS.">
                    <div className="space-y-4">
                      <div className="grid gap-3">
                        {units.map((unit) => (
                          <button
                            key={unit.id}
                            className={`rounded-xl border px-4 py-4 text-left ${selectedUnitId === unit.id ? "border-brand-500 bg-brand-50/60" : "border-slate-200 bg-white"}`}
                            type="button"
                            onClick={() => {
                              setSelectedUnitId(unit.id);
                              setUnitMessage("");
                            }}
                          >
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                              <div>
                                <div className="font-medium text-slate-900">{unit.name}</div>
                                <div className="mt-1 text-sm text-slate-500">{unit.address || "Endereco nao informado"}</div>
                                <div className="mt-2 text-sm text-slate-500">{unit.contact_name || "Sem responsavel"} · {unit.phone || "Sem telefone"}</div>
                              </div>
                              <StatusPill tone="blue">Unidade ativa</StatusPill>
                            </div>
                            {unit.notes ? <div className="mt-3 text-sm text-slate-500">{unit.notes}</div> : null}
                          </button>
                        ))}
                        {!units.length ? <div className="text-sm text-slate-500">Nenhuma unidade cadastrada para este cliente.</div> : null}
                      </div>

                      {selectedUnitId ? (
                        <form className="surface-muted grid gap-3 p-4" onSubmit={handleSaveUnit}>
                          <div className="text-sm font-medium text-slate-900">Editar unidade selecionada</div>
                          <input className="field-base" placeholder="Nome da unidade" value={unitForm.name} onChange={(e) => setUnitForm({ ...unitForm, name: e.target.value })} required />
                          <input className="field-base" placeholder="Endereco" value={unitForm.address} onChange={(e) => setUnitForm({ ...unitForm, address: e.target.value })} />
                          <input className="field-base" placeholder="Responsavel" value={unitForm.contact_name} onChange={(e) => setUnitForm({ ...unitForm, contact_name: e.target.value })} />
                          <input className="field-base" placeholder="Telefone" value={unitForm.phone} onChange={(e) => setUnitForm({ ...unitForm, phone: e.target.value })} />
                          <textarea className="textarea-base min-h-24" placeholder="Observacoes da unidade" value={unitForm.notes} onChange={(e) => setUnitForm({ ...unitForm, notes: e.target.value })} />
                          {unitMessage ? <div className="rounded-[16px] bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{unitMessage}</div> : null}
                          <button className="button-secondary h-12" type="submit" disabled={isSavingUnit}>
                            <Save className="h-4 w-4" />
                            {isSavingUnit ? "Salvando unidade..." : "Salvar unidade"}
                          </button>
                        </form>
                      ) : null}
                    </div>
                  </Panel>
                </div>

                <div className="grid gap-6 xl:grid-cols-3">
                  <Panel title="Atalhos">
                    <div className="grid gap-3">
                      <Link className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" href={`/work-orders${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                        Ver ordens de servico
                        <ClipboardList className="h-4 w-4" />
                      </Link>
                      <Link className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" href={`/quotes${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                        Ver orcamentos
                        <ReceiptText className="h-4 w-4" />
                      </Link>
                      <Link className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" href={`/agenda${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                        Ir para agenda
                        <CalendarRange className="h-4 w-4" />
                      </Link>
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
