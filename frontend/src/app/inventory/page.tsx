"use client";

import { Boxes, PackagePlus, TriangleAlert, Truck } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";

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
import { createInventoryItem, createStockMovement, fetchInventoryItemDetail, fetchInventoryItems, fetchSuppliers } from "@/lib/api";
import { getErrorMessage, settleObject } from "@/lib/async";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import type { InventoryItem, InventoryItemDetail, Supplier } from "@/types/crm";

const previewSuppliers: Supplier[] = [
  { id: 1, legal_name: "Dental Parts", document: "11.222.333/0001-44", contact_name: "Carlos", vendor_name: "Carlos", phone: "(13) 3333-2211", email: "vendas@dentalparts.com.br", address: null, lead_time_days: 7, notes: null, created_at: "2026-08-12T09:00:00Z" },
];

const previewItems: InventoryItem[] = [
  { id: 1, name: "Pressostato Schulz", sku: "PRS-001", category: "Peca", manufacturer: "Schulz", compatibility: "Compressores Schulz", default_cost: 120, default_price: 220, current_stock: 5, reserved_stock: 2, available_stock: 3, minimum_stock: 2, location: "A1", supplier_id: 1, supplier_name: "Dental Parts", unit: "un", notes: null, is_active: true, created_at: "2026-08-12T09:10:00Z" },
  { id: 2, name: "Valvula de Seguranca", sku: "VALV-001", category: "Peca", manufacturer: "Gen", compatibility: "Autoclaves", default_cost: 80, default_price: 180, current_stock: 1, reserved_stock: 0, available_stock: 1, minimum_stock: 1, location: "B3", supplier_id: 1, supplier_name: "Dental Parts", unit: "un", notes: null, is_active: true, created_at: "2026-08-12T09:20:00Z" },
];

function itemStatusTone(item: InventoryItem): "green" | "yellow" | "red" {
  if (item.available_stock <= 0 || item.available_stock < item.minimum_stock) return "red";
  if (item.available_stock === item.minimum_stock) return "yellow";
  return "green";
}

function itemStatusLabel(item: InventoryItem): string {
  if (item.available_stock <= 0) return "Zerado";
  if (item.available_stock < item.minimum_stock) return "Abaixo do minimo";
  if (item.available_stock === item.minimum_stock) return "No minimo";
  return "Adequado";
}

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [supplierFilter, setSupplierFilter] = useState("ALL");
  const [locationFilter, setLocationFilter] = useState("ALL");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [selectedItemDetail, setSelectedItemDetail] = useState<InventoryItemDetail | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [itemFormError, setItemFormError] = useState("");
  const [movementFormError, setMovementFormError] = useState("");
  const [savingItem, setSavingItem] = useState(false);
  const [savingMovement, setSavingMovement] = useState(false);
  const [monthMovements, setMonthMovements] = useState(0);
  const [itemForm, setItemForm] = useState({
    name: "",
    sku: "",
    category: "",
    manufacturer: "",
    compatibility: "",
    default_cost: 0,
    default_price: 0,
    current_stock: 0,
    minimum_stock: 0,
    supplier_id: 0,
    location: "",
    unit: "un",
    notes: "",
  });
  const [movementForm, setMovementForm] = useState({
    item_id: 0,
    movement_type: "ENTRY",
    quantity: 1,
    unit_cost: 0,
    notes: "",
  });

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        if (isLocalPreviewMode()) {
          setItems(previewItems);
          setSuppliers(previewSuppliers);
          setMonthMovements(6);
          setError("");
          return;
        }
        const { data, errors } = await settleObject({
          items: fetchInventoryItems(),
          suppliers: fetchSuppliers(),
        });
        if (data.items) setItems(data.items);
        if (data.suppliers) setSuppliers(data.suppliers);

        if (data.items) {
          const details = await Promise.allSettled(data.items.map((item) => fetchInventoryItemDetail(item.id)));
          const now = new Date();
          const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
          const totalMovements = details.reduce((sum, result) => {
            if (result.status !== "fulfilled") return sum;
            return sum + result.value.recent_movements.filter((movement) => new Date(movement.created_at) >= startOfMonth).length;
          }, 0);
          setMonthMovements(totalMovements);
        }

        if (errors.items) {
          setError(errors.items);
        } else {
          const warnings = [errors.suppliers].filter(Boolean);
          setError(warnings.length ? `Carga parcial: ${warnings.join(" | ")}` : "");
        }
      } catch (err) {
        setError(getErrorMessage(err, "Erro ao carregar estoque"));
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  useEffect(() => {
    if (!drawerOpen || !selectedItem || isLocalPreviewMode()) return;
    fetchInventoryItemDetail(selectedItem.id)
      .then(setSelectedItemDetail)
      .catch(() => setSelectedItemDetail(null));
  }, [drawerOpen, selectedItem]);

  async function handleCreateItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingItem(true);
    setItemFormError("");
    try {
      const created = await createInventoryItem({
        ...itemForm,
        manufacturer: itemForm.manufacturer || null,
        compatibility: itemForm.compatibility || null,
        location: itemForm.location || null,
        supplier_id: itemForm.supplier_id || null,
        notes: itemForm.notes || null,
      });
      setItems((prev) => [created, ...prev]);
      setItemModalOpen(false);
      setItemForm({
        name: "",
        sku: "",
        category: "",
        manufacturer: "",
        compatibility: "",
        default_cost: 0,
        default_price: 0,
        current_stock: 0,
        minimum_stock: 0,
        supplier_id: 0,
        location: "",
        unit: "un",
        notes: "",
      });
    } catch (err) {
      setItemFormError(getErrorMessage(err, "Erro ao criar item"));
    } finally {
      setSavingItem(false);
    }
  }

  async function handleCreateMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingMovement(true);
    setMovementFormError("");
    try {
      await createStockMovement(movementForm.item_id, {
        movement_type: movementForm.movement_type,
        quantity: movementForm.quantity,
        unit_cost: movementForm.unit_cost || null,
        notes: movementForm.notes || null,
      });
      setMovementModalOpen(false);
      setMovementForm({ item_id: 0, movement_type: "ENTRY", quantity: 1, unit_cost: 0, notes: "" });
      const refreshed = await fetchInventoryItems();
      setItems(refreshed);
    } catch (err) {
      setMovementFormError(getErrorMessage(err, "Erro ao registrar movimentacao"));
    } finally {
      setSavingMovement(false);
    }
  }

  const filteredItems = items.filter((item) => {
    const matchesSearch =
      !search ||
      `${item.name} ${item.sku} ${item.category || ""} ${item.manufacturer || ""}`.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = categoryFilter === "ALL" || item.category === categoryFilter;
    const matchesSupplier = supplierFilter === "ALL" || item.supplier_id === Number(supplierFilter);
    const matchesLocation = locationFilter === "ALL" || item.location === locationFilter;
    const matchesStock = !lowStockOnly || item.available_stock <= item.minimum_stock;
    return matchesSearch && matchesCategory && matchesSupplier && matchesLocation && matchesStock;
  });

  const columns: DataTableColumn<InventoryItem>[] = [
    {
      key: "item",
      header: "Item",
      sortValue: (row) => row.name,
      render: (item) => (
        <div>
          <div className="font-medium text-slate-900">{item.name}</div>
          <div className="mt-1 text-xs text-slate-500">{item.supplier_name || "Sem fornecedor"}</div>
        </div>
      ),
    },
    {
      key: "sku",
      header: "SKU",
      sortValue: (row) => row.sku,
      render: (item) => <span className="font-mono text-sm text-slate-700">{item.sku}</span>,
    },
    {
      key: "category",
      header: "Categoria",
      render: (item) => item.category || "-",
    },
    {
      key: "balance",
      header: "Saldo",
      sortValue: (row) => row.available_stock,
      render: (item) => item.available_stock,
    },
    {
      key: "minimum",
      header: "Estoque minimo",
      render: (item) => item.minimum_stock,
    },
    {
      key: "location",
      header: "Localizacao",
      render: (item) => item.location || "-",
    },
    {
      key: "cost",
      header: "Custo",
      sortValue: (row) => row.default_cost,
      render: (item) => formatCurrency(item.default_cost),
    },
    {
      key: "status",
      header: "Situacao",
      render: (item) => <StatusPill tone={itemStatusTone(item)}>{itemStatusLabel(item)}</StatusPill>,
    },
    {
      key: "actions",
      header: "Acoes",
      className: "w-[80px]",
      render: (item) => (
        <div onClick={(event) => event.stopPropagation()}>
          <RowActionsMenu
            items={[
              {
                label: "Ver detalhes",
                onSelect: () => {
                  setSelectedItem(item);
                  setSelectedItemDetail(null);
                  setDrawerOpen(true);
                },
              },
              {
                label: "Registrar movimentacao",
                onSelect: () => {
                  setMovementForm((prev) => ({ ...prev, item_id: item.id }));
                  setMovementModalOpen(true);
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
            title="Estoque"
            subtitle="Gerencie itens, saldo atual, movimentacoes e consumo tecnico."
            actions={
              <>
                <button className="button-secondary" type="button" onClick={() => setMovementModalOpen(true)} disabled={!items.length}>
                  Registrar movimentacao
                </button>
                <button className="button-primary" type="button" onClick={() => setItemModalOpen(true)}>
                  + Novo item
                </button>
              </>
            }
          />

          {error ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <CompactMetrics
            items={[
              { label: "itens ativos", value: items.length, icon: Boxes, tone: "blue" },
              { label: "estoque baixo", value: items.filter((item) => item.available_stock <= item.minimum_stock).length, icon: TriangleAlert, tone: "yellow" },
              { label: "valor total em estoque", value: formatCurrency(items.reduce((sum, item) => sum + item.available_stock * item.default_cost, 0)), icon: PackagePlus, tone: "green" },
              { label: "movimentacoes no mes", value: monthMovements, icon: Truck, tone: "default" },
            ]}
          />

          <DataToolbar
            search={<SearchInput value={search} onChange={setSearch} placeholder="Buscar itens de estoque" />}
            filters={
              <>
                <select className="field-base h-10 min-w-[140px]" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
                  <option value="ALL">Categoria</option>
                  {[...new Set(items.map((item) => item.category).filter(Boolean))].map((category) => (
                    <option key={category} value={category || ""}>
                      {category}
                    </option>
                  ))}
                </select>
                <select className="field-base h-10 min-w-[140px]" value={supplierFilter} onChange={(event) => setSupplierFilter(event.target.value)}>
                  <option value="ALL">Fornecedor</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.legal_name}
                    </option>
                  ))}
                </select>
                <select className="field-base h-10 min-w-[140px]" value={locationFilter} onChange={(event) => setLocationFilter(event.target.value)}>
                  <option value="ALL">Localizacao</option>
                  {[...new Set(items.map((item) => item.location).filter(Boolean))].map((location) => (
                    <option key={location} value={location || ""}>
                      {location}
                    </option>
                  ))}
                </select>
                <button className={`inline-flex h-10 items-center rounded-lg border px-3 text-sm font-medium ${lowStockOnly ? "border-amber-300 bg-amber-50 text-amber-700" : "border-slate-300 bg-white text-slate-700"}`} type="button" onClick={() => setLowStockOnly((current) => !current)}>
                  Somente estoque baixo
                </button>
              </>
            }
          />

          <DataTable
            columns={columns}
            rows={filteredItems}
            rowKey={(item) => item.id}
            loading={loading}
            onRowClick={(item) => {
              setSelectedItem(item);
              setSelectedItemDetail(null);
              setDrawerOpen(true);
            }}
            renderMobileRow={(item) => (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-slate-900">{item.name}</div>
                    <div className="mt-1 text-xs text-slate-500">{item.sku}</div>
                  </div>
                  <div onClick={(event) => event.stopPropagation()}>
                    <RowActionsMenu
                      items={[
                        {
                          label: "Ver detalhes",
                          onSelect: () => {
                            setSelectedItem(item);
                            setSelectedItemDetail(null);
                            setDrawerOpen(true);
                          },
                        },
                      ]}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <StatusPill tone={itemStatusTone(item)}>{itemStatusLabel(item)}</StatusPill>
                  <span className="text-sm text-slate-500">{item.available_stock} disp.</span>
                </div>
              </div>
            )}
            emptyState={
              <EmptyState
                title="Nenhum item cadastrado"
                description="Cadastre o primeiro item para iniciar o controle de estoque e consumo em OS."
                action={
                  <button className="button-primary" type="button" onClick={() => setItemModalOpen(true)}>
                    + Novo item
                  </button>
                }
              />
            }
          />

          <FormModal
            open={itemModalOpen}
            onClose={() => setItemModalOpen(false)}
            title="Novo item"
            description="Cadastre um item de estoque com custo, saldo e fornecedor."
            maxWidthClassName="max-w-4xl"
            footer={
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button className="button-secondary" type="button" onClick={() => setItemModalOpen(false)}>
                  Cancelar
                </button>
                <button className="button-primary" form="inventory-item-form" type="submit" disabled={savingItem}>
                  {savingItem ? "Salvando item..." : "Salvar item"}
                </button>
              </div>
            }
          >
            <form id="inventory-item-form" className="space-y-4" onSubmit={handleCreateItem}>
              {itemFormError ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{itemFormError}</div> : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <input className="field-base sm:col-span-2" placeholder="Nome do item *" value={itemForm.name} onChange={(event) => setItemForm({ ...itemForm, name: event.target.value })} required />
                <input className="field-base" placeholder="SKU *" value={itemForm.sku} onChange={(event) => setItemForm({ ...itemForm, sku: event.target.value })} required />
                <input className="field-base" placeholder="Categoria" value={itemForm.category} onChange={(event) => setItemForm({ ...itemForm, category: event.target.value })} />
                <input className="field-base" placeholder="Fabricante" value={itemForm.manufacturer} onChange={(event) => setItemForm({ ...itemForm, manufacturer: event.target.value })} />
                <input className="field-base" placeholder="Compatibilidade" value={itemForm.compatibility} onChange={(event) => setItemForm({ ...itemForm, compatibility: event.target.value })} />
                <input className="field-base" type="number" step="0.01" placeholder="Custo" value={itemForm.default_cost} onChange={(event) => setItemForm({ ...itemForm, default_cost: Number(event.target.value) })} />
                <input className="field-base" type="number" step="0.01" placeholder="Preco" value={itemForm.default_price} onChange={(event) => setItemForm({ ...itemForm, default_price: Number(event.target.value) })} />
                <input className="field-base" type="number" step="0.01" placeholder="Estoque atual" value={itemForm.current_stock} onChange={(event) => setItemForm({ ...itemForm, current_stock: Number(event.target.value) })} />
                <input className="field-base" type="number" step="0.01" placeholder="Estoque minimo" value={itemForm.minimum_stock} onChange={(event) => setItemForm({ ...itemForm, minimum_stock: Number(event.target.value) })} />
                <select className="field-base" value={itemForm.supplier_id || ""} onChange={(event) => setItemForm({ ...itemForm, supplier_id: Number(event.target.value) })}>
                  <option value="">Fornecedor</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.legal_name}
                    </option>
                  ))}
                </select>
                <input className="field-base" placeholder="Localizacao" value={itemForm.location} onChange={(event) => setItemForm({ ...itemForm, location: event.target.value })} />
                <input className="field-base" placeholder="Unidade" value={itemForm.unit} onChange={(event) => setItemForm({ ...itemForm, unit: event.target.value })} />
                <textarea className="textarea-base min-h-24 sm:col-span-2" placeholder="Observacoes" value={itemForm.notes} onChange={(event) => setItemForm({ ...itemForm, notes: event.target.value })} />
              </div>
            </form>
          </FormModal>

          <FormModal
            open={movementModalOpen}
            onClose={() => setMovementModalOpen(false)}
            title="Registrar movimentacao"
            description="Controle entradas, saidas, ajustes e devolucoes do estoque."
            maxWidthClassName="max-w-2xl"
            footer={
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button className="button-secondary" type="button" onClick={() => setMovementModalOpen(false)}>
                  Cancelar
                </button>
                <button className="button-primary" form="stock-movement-form" type="submit" disabled={savingMovement}>
                  {savingMovement ? "Registrando..." : "Salvar movimentacao"}
                </button>
              </div>
            }
          >
            <form id="stock-movement-form" className="space-y-4" onSubmit={handleCreateMovement}>
              {movementFormError ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{movementFormError}</div> : null}
              <div className="grid gap-3">
                <select className="field-base" value={movementForm.item_id || ""} onChange={(event) => setMovementForm({ ...movementForm, item_id: Number(event.target.value) })} required>
                  <option value="">Item *</option>
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <select className="field-base" value={movementForm.movement_type} onChange={(event) => setMovementForm({ ...movementForm, movement_type: event.target.value })}>
                  <option value="ENTRY">Entrada</option>
                  <option value="EXIT">Saida</option>
                  <option value="ADJUSTMENT">Ajuste</option>
                  <option value="WORK_ORDER_USAGE">Consumo em OS</option>
                  <option value="RETURN">Devolucao</option>
                  <option value="LOSS">Perda</option>
                </select>
                <input className="field-base" type="number" min="0.01" step="0.01" placeholder="Quantidade" value={movementForm.quantity} onChange={(event) => setMovementForm({ ...movementForm, quantity: Number(event.target.value) })} />
                <input className="field-base" type="number" min="0" step="0.01" placeholder="Custo unitario" value={movementForm.unit_cost} onChange={(event) => setMovementForm({ ...movementForm, unit_cost: Number(event.target.value) })} />
                <textarea className="textarea-base min-h-24" placeholder="Observacoes" value={movementForm.notes} onChange={(event) => setMovementForm({ ...movementForm, notes: event.target.value })} />
              </div>
            </form>
          </FormModal>

          <DetailDrawer
            open={drawerOpen && Boolean(selectedItem)}
            onClose={() => setDrawerOpen(false)}
            title={selectedItem?.name || "Item"}
            description="Consulta rapida de saldo, fornecedor e movimentacoes recentes."
            footer={
              selectedItem ? (
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <button
                    className="button-secondary"
                    type="button"
                    onClick={() => {
                      setMovementForm((prev) => ({ ...prev, item_id: selectedItem.id }));
                      setMovementModalOpen(true);
                    }}
                  >
                    Registrar movimentacao
                  </button>
                </div>
              ) : null
            }
          >
            {selectedItem ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">SKU</div>
                    <div className="mt-2 font-mono text-sm text-slate-900">{selectedItem.sku}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Situacao</div>
                    <div className="mt-2"><StatusPill tone={itemStatusTone(selectedItem)}>{itemStatusLabel(selectedItem)}</StatusPill></div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Saldo disponivel</div>
                    <div className="mt-2 text-sm text-slate-900">{selectedItem.available_stock}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Estoque minimo</div>
                    <div className="mt-2 text-sm text-slate-900">{selectedItem.minimum_stock}</div>
                  </div>
                </div>
                <section className="surface p-4">
                  <div className="mb-3 text-sm font-semibold text-slate-900">Movimentacoes recentes</div>
                  <div className="space-y-3">
                    {(selectedItemDetail?.recent_movements || []).length ? (
                      selectedItemDetail?.recent_movements.map((movement) => (
                        <div key={movement.id} className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 last:border-b-0 last:pb-0">
                          <div>
                            <div className="text-sm font-medium text-slate-900">{movement.movement_type}</div>
                            <div className="mt-1 text-xs text-slate-500">{movement.notes || "Sem observacoes"}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-sm text-slate-900">{movement.quantity}</div>
                            <div className="mt-1 text-xs text-slate-500">{formatDateTime(movement.created_at)}</div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-sm text-slate-500">Sem movimentacoes recentes para este item.</div>
                    )}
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
