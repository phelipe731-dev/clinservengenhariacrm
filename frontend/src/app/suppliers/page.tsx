"use client";

import { FormEvent, useEffect, useState } from "react";
import { Building2, Clock3, Mail, Phone, Truck } from "lucide-react";
import Link from "next/link";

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
import { createSupplier, fetchSuppliers } from "@/lib/api";
import { getErrorMessage } from "@/lib/async";
import { isLocalPreviewMode } from "@/lib/preview";
import type { Supplier } from "@/types/crm";

const previewSuppliers: Supplier[] = [
  { id: 1, legal_name: "Dental Parts", document: "11.222.333/0001-44", contact_name: "Carlos", vendor_name: "Carlos", phone: "(13) 3333-2211", email: "vendas@dentalparts.com.br", address: "Santos", lead_time_days: 7, notes: null, created_at: "2026-08-12T09:00:00Z" },
  { id: 2, legal_name: "Master Ar", document: "22.444.555/0001-10", contact_name: "Luciana", vendor_name: "Luciana", phone: "(13) 3333-7711", email: "comercial@masterar.com.br", address: "Praia Grande", lead_time_days: 5, notes: null, created_at: "2026-08-12T09:10:00Z" },
];

function leadTimeTone(days: number | null): "green" | "yellow" | "blue" | "slate" {
  if (days == null) return "slate";
  if (days <= 5) return "green";
  if (days <= 10) return "blue";
  return "yellow";
}

function leadTimeLabel(days: number | null): string {
  if (days == null) return "Sem prazo";
  if (days === 1) return "1 dia";
  return `${days} dias`;
}

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [leadTimeFilter, setLeadTimeFilter] = useState("ALL");
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    legal_name: "",
    document: "",
    contact_name: "",
    phone: "",
    email: "",
    address: "",
    lead_time_days: 0,
    notes: "",
  });

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        if (isLocalPreviewMode()) {
          setSuppliers(previewSuppliers);
          setError("");
          return;
        }
        setSuppliers(await fetchSuppliers());
        setError("");
      } catch (err) {
        setError(getErrorMessage(err, "Erro ao carregar fornecedores"));
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const created = await createSupplier({
        legal_name: form.legal_name,
        document: form.document || null,
        contact_name: form.contact_name || null,
        phone: form.phone || null,
        email: form.email || null,
        address: form.address || null,
        lead_time_days: form.lead_time_days || null,
        notes: form.notes || null,
      });
      setSuppliers((prev) => [created, ...prev]);
      setCreateModalOpen(false);
      setSelectedSupplier(created);
      setDrawerOpen(true);
      setForm({
        legal_name: "",
        document: "",
        contact_name: "",
        phone: "",
        email: "",
        address: "",
        lead_time_days: 0,
        notes: "",
      });
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao criar fornecedor"));
    } finally {
      setSaving(false);
    }
  }

  const filteredSuppliers = suppliers.filter((supplier) => {
    const matchesSearch =
      !search ||
      `${supplier.legal_name} ${supplier.document || ""} ${supplier.contact_name || ""} ${supplier.phone || ""} ${supplier.email || ""} ${supplier.address || ""}`
        .toLowerCase()
        .includes(search.toLowerCase());
    const matchesLeadTime =
      leadTimeFilter === "ALL" ||
      (leadTimeFilter === "FAST" && supplier.lead_time_days != null && supplier.lead_time_days <= 5) ||
      (leadTimeFilter === "WEEK" && supplier.lead_time_days != null && supplier.lead_time_days > 5 && supplier.lead_time_days <= 7) ||
      (leadTimeFilter === "LONG" && supplier.lead_time_days != null && supplier.lead_time_days > 7) ||
      (leadTimeFilter === "NONE" && supplier.lead_time_days == null);
    return matchesSearch && matchesLeadTime;
  });

  const columns: DataTableColumn<Supplier>[] = [
    {
      key: "supplier",
      header: "Fornecedor",
      sortValue: (row) => row.legal_name,
      render: (supplier) => (
        <div>
          <div className="font-medium text-slate-900">{supplier.legal_name}</div>
          <div className="mt-1 text-xs text-slate-500">{supplier.document || "Documento nao informado"}</div>
        </div>
      ),
    },
    {
      key: "contact",
      header: "Contato",
      render: (supplier) => (
        <div>
          <div className="text-sm text-slate-700">{supplier.contact_name || supplier.vendor_name || "Sem contato"}</div>
          <div className="mt-1 text-xs text-slate-500">{supplier.phone || supplier.email || "Sem telefone ou e-mail"}</div>
        </div>
      ),
    },
    {
      key: "address",
      header: "Base",
      render: (supplier) => supplier.address || "-",
    },
    {
      key: "lead_time",
      header: "Prazo medio",
      sortValue: (row) => row.lead_time_days ?? 999,
      render: (supplier) => <StatusPill tone={leadTimeTone(supplier.lead_time_days)}>{leadTimeLabel(supplier.lead_time_days)}</StatusPill>,
    },
    {
      key: "actions",
      header: "Acoes",
      className: "w-[80px]",
      render: (supplier) => (
        <div onClick={(event) => event.stopPropagation()}>
          <RowActionsMenu
            items={[
              {
                label: "Ver detalhes",
                onSelect: () => {
                  setSelectedSupplier(supplier);
                  setDrawerOpen(true);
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
            title="Fornecedores"
            subtitle="Base comercial para compras, prazo medio e reposicao de pecas."
            actions={
              <button className="button-primary" type="button" onClick={() => setCreateModalOpen(true)}>
                + Novo fornecedor
              </button>
            }
          />

          {error ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <CompactMetrics
            items={[
              { label: "fornecedores", value: suppliers.length, icon: Building2, tone: "blue" },
              { label: "prazo ate 5 dias", value: suppliers.filter((supplier) => supplier.lead_time_days != null && supplier.lead_time_days <= 5).length, icon: Clock3, tone: "green" },
              { label: "sem contato direto", value: suppliers.filter((supplier) => !supplier.contact_name && !supplier.phone && !supplier.email).length, icon: Phone, tone: "yellow" },
              { label: "com base informada", value: suppliers.filter((supplier) => supplier.address).length, icon: Truck, tone: "default" },
            ]}
          />

          <DataToolbar
            search={<SearchInput value={search} onChange={setSearch} placeholder="Buscar fornecedores" />}
            filters={
              <select className="field-base h-10 min-w-[160px]" value={leadTimeFilter} onChange={(event) => setLeadTimeFilter(event.target.value)}>
                <option value="ALL">Prazo medio</option>
                <option value="FAST">Ate 5 dias</option>
                <option value="WEEK">De 6 a 7 dias</option>
                <option value="LONG">Acima de 7 dias</option>
                <option value="NONE">Sem prazo</option>
              </select>
            }
          />

          <DataTable
            columns={columns}
            rows={filteredSuppliers}
            rowKey={(supplier) => supplier.id}
            loading={loading}
            onRowClick={(supplier) => {
              setSelectedSupplier(supplier);
              setDrawerOpen(true);
            }}
            renderMobileRow={(supplier) => (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-slate-900">{supplier.legal_name}</div>
                    <div className="mt-1 text-xs text-slate-500">{supplier.document || "Documento nao informado"}</div>
                  </div>
                  <div onClick={(event) => event.stopPropagation()}>
                    <RowActionsMenu
                      items={[
                        {
                          label: "Ver detalhes",
                          onSelect: () => {
                            setSelectedSupplier(supplier);
                            setDrawerOpen(true);
                          },
                        },
                      ]}
                    />
                  </div>
                </div>
                <div className="text-sm text-slate-600">{supplier.contact_name || supplier.vendor_name || "Sem contato principal"}</div>
                <div className="flex items-center justify-between gap-3">
                  <StatusPill tone={leadTimeTone(supplier.lead_time_days)}>{leadTimeLabel(supplier.lead_time_days)}</StatusPill>
                  <span className="text-xs text-slate-500">{supplier.address || "Base nao informada"}</span>
                </div>
              </div>
            )}
            emptyState={
              <EmptyState
                title="Nenhum fornecedor cadastrado"
                description="Cadastre o primeiro fornecedor para apoiar estoque, compras e reposicoes."
                action={
                  <button className="button-primary" type="button" onClick={() => setCreateModalOpen(true)}>
                    + Novo fornecedor
                  </button>
                }
              />
            }
          />

          <FormModal
            open={createModalOpen}
            onClose={() => setCreateModalOpen(false)}
            title="Novo fornecedor"
            description="Cadastro base para abastecer compras e estoque."
            maxWidthClassName="max-w-3xl"
            footer={
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button className="button-secondary" type="button" onClick={() => setCreateModalOpen(false)}>
                  Cancelar
                </button>
                <button className="button-primary" form="supplier-form" type="submit" disabled={saving}>
                  {saving ? "Salvando..." : "Salvar fornecedor"}
                </button>
              </div>
            }
          >
            <form id="supplier-form" className="space-y-4" onSubmit={handleSubmit}>
              <div className="grid gap-3 sm:grid-cols-2">
                <input className="field-base sm:col-span-2" placeholder="Razao social *" value={form.legal_name} onChange={(event) => setForm({ ...form, legal_name: event.target.value })} required />
                <input className="field-base" placeholder="CNPJ" value={form.document} onChange={(event) => setForm({ ...form, document: event.target.value })} />
                <input className="field-base" placeholder="Contato principal" value={form.contact_name} onChange={(event) => setForm({ ...form, contact_name: event.target.value })} />
                <input className="field-base" placeholder="Telefone" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
                <input className="field-base" placeholder="E-mail" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
                <input className="field-base sm:col-span-2" placeholder="Endereco ou cidade base" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} />
                <input className="field-base" type="number" min="0" placeholder="Prazo medio em dias" value={form.lead_time_days} onChange={(event) => setForm({ ...form, lead_time_days: Number(event.target.value) })} />
                <textarea className="textarea-base min-h-24 sm:col-span-2" placeholder="Observacoes comerciais" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
              </div>
            </form>
          </FormModal>

          <DetailDrawer
            open={drawerOpen && Boolean(selectedSupplier)}
            onClose={() => setDrawerOpen(false)}
            title={selectedSupplier?.legal_name || "Fornecedor"}
            description="Consulta rapida de contato, prazo e base comercial."
          >
            {selectedSupplier ? (
              <div className="space-y-4">
                <section className="grid gap-3 sm:grid-cols-2">
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Documento</div>
                    <div className="mt-2 font-mono text-sm text-slate-900">{selectedSupplier.document || "Nao informado"}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Prazo medio</div>
                    <div className="mt-2">
                      <StatusPill tone={leadTimeTone(selectedSupplier.lead_time_days)}>{leadTimeLabel(selectedSupplier.lead_time_days)}</StatusPill>
                    </div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Contato</div>
                    <div className="mt-2 text-sm text-slate-900">{selectedSupplier.contact_name || selectedSupplier.vendor_name || "Nao informado"}</div>
                    <div className="mt-1 text-sm text-slate-500">{selectedSupplier.phone || "Sem telefone"}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">E-mail</div>
                    <div className="mt-2 text-sm text-slate-900">{selectedSupplier.email || "Nao informado"}</div>
                  </div>
                </section>

                <section className="surface p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Truck className="h-4 w-4 text-slate-400" />
                    Base de atendimento
                  </div>
                  <div className="text-sm text-slate-600">{selectedSupplier.address || "Endereco ou cidade base nao informada."}</div>
                </section>

                {selectedSupplier.notes ? (
                  <section className="surface p-4">
                    <div className="mb-2 text-sm font-semibold text-slate-900">Observacoes</div>
                    <div className="text-sm text-slate-600">{selectedSupplier.notes}</div>
                  </section>
                ) : null}

                <section className="grid gap-3 sm:grid-cols-2">
                  <Link className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" href={`/purchases${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                    Ir para compras
                    <Truck className="h-4 w-4" />
                  </Link>
                  <Link className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" href={`/inventory${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                    Ver itens vinculados
                    <Mail className="h-4 w-4" />
                  </Link>
                </section>
              </div>
            ) : null}
          </DetailDrawer>
        </div>
      )}
    </ProtectedPage>
  );
}
