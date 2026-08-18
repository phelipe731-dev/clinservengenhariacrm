"use client";

import { Building2, CalendarRange, CircleAlert, ClipboardList, MapPin, ReceiptText } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { fetchCustomerDetail, fetchCustomerUnits } from "@/lib/api";
import { toneBadgeText } from "@/lib/crm-display";
import { isLocalPreviewMode } from "@/lib/preview";
import type { CustomerDetail, CustomerUnit } from "@/types/crm";

const previewCustomer: CustomerDetail = {
  id: 1,
  legal_name: "Clinica Oral Prime Ltda",
  trade_name: "Oral Prime",
  document: "12.345.678/0001-90",
  phone: "(13) 3333-1100",
  email: "financeiro@oralprime.com.br",
  city: "Santos",
  state: "SP",
  customer_type: "CLINICA",
  retains_iss: true,
  fiscal_notes: "Solicita resumo fiscal antes da emissao da NFS-e e aprovacao via financeiro.",
  contact_name: "Fernanda Lima",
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

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const customerId = Number(params.id);

  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [units, setUnits] = useState<CustomerUnit[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setCustomer(previewCustomer);
      setUnits(previewUnits);
      setError("");
      return;
    }

    Promise.all([fetchCustomerDetail(customerId), fetchCustomerUnits(customerId)])
      .then(([customerData, unitsData]) => {
        setCustomer(customerData);
        setUnits(unitsData);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Erro ao carregar cliente"));
  }, [customerId]);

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

            {customer ? (
              <>
                <div className="grid gap-4 xl:grid-cols-4">
                  {[
                    { label: "Unidades", value: customer.units_count.toString(), icon: MapPin, tone: "blue" as const },
                    { label: "Equipamentos", value: customer.equipments_count.toString(), icon: Building2, tone: "slate" as const },
                    { label: "Demandas abertas", value: customer.open_demands_count.toString(), icon: CircleAlert, tone: "yellow" as const },
                    { label: "OS em curso", value: customer.open_work_orders_count.toString(), icon: ClipboardList, tone: "green" as const }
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

                <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
                  <Panel title="Resumo do cliente" description="Dados comerciais e fiscais usados no dia a dia da operacao.">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <div className="text-xs uppercase text-slate-400">Razao social</div>
                        <div className="mt-1 text-sm font-medium text-slate-900">{customer.legal_name}</div>
                      </div>
                      <div>
                        <div className="text-xs uppercase text-slate-400">Documento</div>
                        <div className="mt-1 font-mono text-sm text-slate-900">{customer.document}</div>
                      </div>
                      <div>
                        <div className="text-xs uppercase text-slate-400">Contato</div>
                        <div className="mt-1 text-sm text-slate-900">{customer.contact_name || "Nao informado"}</div>
                      </div>
                      <div>
                        <div className="text-xs uppercase text-slate-400">Prazo medio</div>
                        <div className="mt-1 text-sm text-slate-900">{customer.average_payment_term || "Nao definido"}</div>
                      </div>
                      <div>
                        <div className="text-xs uppercase text-slate-400">Cidade</div>
                        <div className="mt-1 text-sm text-slate-900">{[customer.city, customer.state].filter(Boolean).join(" / ") || "Nao informada"}</div>
                      </div>
                      <div>
                        <div className="text-xs uppercase text-slate-400">Retencao ISS</div>
                        <div className="mt-1">
                          <StatusPill tone={customer.retains_iss ? "yellow" : "green"}>{customer.retains_iss ? "Retem ISS" : "Fluxo normal"}</StatusPill>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 rounded-[22px] border border-slate-200 bg-slate-50 p-4">
                      <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                        <ReceiptText className="h-4 w-4 text-sky-700" />
                        Observacoes fiscais
                      </div>
                      <div className="mt-2 text-sm text-slate-600">{customer.fiscal_notes || "Sem observacoes registradas."}</div>
                    </div>
                  </Panel>

                  <Panel title="Unidades e operacao" description="Base operacional do cliente para agenda, demandas e OS.">
                    <div className="space-y-3">
                      {units.map((unit) => (
                        <div key={unit.id} className="rounded-[22px] border border-slate-200 bg-white p-4">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div>
                              <div className="font-medium text-slate-900">{unit.name}</div>
                              <div className="mt-1 text-sm text-slate-500">{unit.address || "Endereco nao informado"}</div>
                              <div className="mt-2 text-sm text-slate-500">{unit.contact_name || "Sem responsavel"} · {unit.phone || "Sem telefone"}</div>
                            </div>
                            <StatusPill tone="blue">Unidade ativa</StatusPill>
                          </div>
                          {unit.notes ? <div className="mt-3 text-sm text-slate-500">{unit.notes}</div> : null}
                        </div>
                      ))}
                    </div>
                  </Panel>
                </div>

                <div className="grid gap-6 xl:grid-cols-3">
                  <Panel title="Atalhos">
                    <div className="grid gap-3">
                      <Link className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:text-brand-600" href={`/work-orders${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                        Ver ordens de servico
                        <ClipboardList className="h-4 w-4" />
                      </Link>
                      <Link className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:text-brand-600" href={`/quotes${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                        Ver orcamentos
                        <ReceiptText className="h-4 w-4" />
                      </Link>
                      <Link className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:text-brand-600" href={`/agenda${isLocalPreviewMode() ? "?preview=1" : ""}`}>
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
