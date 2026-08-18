"use client";

import { FormEvent, useEffect, useState } from "react";
import { Boxes, Search, TriangleAlert, Truck } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { createInventoryItem, fetchInventoryItems, fetchSuppliers } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import { toneBadgeText } from "@/lib/crm-display";
import type { InventoryItem, Supplier } from "@/types/crm";

const previewSuppliers: Supplier[] = [
  { id: 1, legal_name: "Dental Parts", document: "11.222.333/0001-44", contact_name: "Carlos", vendor_name: "Carlos", phone: "(13) 3333-2211", email: "vendas@dentalparts.com.br", address: null, lead_time_days: 7, notes: null, created_at: "2026-08-12T09:00:00Z" }
];

const previewItems: InventoryItem[] = [
  { id: 1, name: "Pressostato Schulz", sku: "PRS-001", category: "Peca", manufacturer: "Schulz", compatibility: "Compressores Schulz", default_cost: 120, default_price: 220, current_stock: 5, reserved_stock: 2, available_stock: 3, minimum_stock: 2, location: "A1", supplier_id: 1, supplier_name: "Dental Parts", unit: "un", notes: null, is_active: true, created_at: "2026-08-12T09:10:00Z" },
  { id: 2, name: "Valvula de Seguranca", sku: "VALV-001", category: "Peca", manufacturer: "Gen", compatibility: "Autoclaves", default_cost: 80, default_price: 180, current_stock: 1, reserved_stock: 0, available_stock: 1, minimum_stock: 1, location: "B3", supplier_id: 1, supplier_name: "Dental Parts", unit: "un", notes: null, is_active: true, created_at: "2026-08-12T09:20:00Z" }
];

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [form, setForm] = useState({
    name: "",
    sku: "",
    category: "",
    default_cost: 0,
    default_price: 0,
    current_stock: 0,
    minimum_stock: 0,
    supplier_id: 0,
    location: "",
    unit: "un"
  });

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setItems(previewItems.filter((item) => (!onlyLowStock || item.current_stock <= item.minimum_stock) && (!search || `${item.name} ${item.sku} ${item.category || ""}`.toLowerCase().includes(search.toLowerCase()))));
      setSuppliers(previewSuppliers);
      setError("");
      return;
    }
    Promise.all([fetchInventoryItems({ q: search || undefined, low_stock: onlyLowStock }), fetchSuppliers()])
      .then(([itemsData, suppliersData]) => {
        setItems(itemsData);
        setSuppliers(suppliersData);
      })
      .catch((err) => setError(err.message));
  }, [search, onlyLowStock]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const created = await createInventoryItem({ ...form, supplier_id: form.supplier_id || null });
      setItems((prev) => [created, ...prev]);
      setForm({ name: "", sku: "", category: "", default_cost: 0, default_price: 0, current_stock: 0, minimum_stock: 0, supplier_id: 0, location: "", unit: "un" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar item");
    }
  }

  const lowStockCount = items.filter((item) => item.available_stock <= item.minimum_stock).length;

  return (
    <ProtectedPage>
      {() => (
        <div className="space-y-6">
          <PageHeader
            title="Estoque e pecas"
            subtitle="Cadastro de itens, saldo atual e base para consumo tecnico nas OS."
            badge={<StatusPill tone="blue">{items.length} itens</StatusPill>}
          />
          {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <div className="grid gap-4 xl:grid-cols-4">
            {[
              { label: "Itens ativos", value: items.length.toString(), icon: Boxes, tone: "blue" as const },
              { label: "Estoque baixo", value: lowStockCount.toString(), icon: TriangleAlert, tone: lowStockCount ? "yellow" as const : "green" as const },
              { label: "Fornecedores base", value: suppliers.length.toString(), icon: Truck, tone: "slate" as const },
              { label: "Valor medio", value: formatCurrency(items.reduce((sum, item) => sum + item.default_price, 0) / Math.max(items.length, 1)), icon: Boxes, tone: "green" as const }
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.label} className="rounded-[24px] border border-white/70 bg-white/90 p-5 shadow-soft">
                  <div className="flex items-center justify-between">
                    <div className="grid h-11 w-11 place-items-center rounded-2xl bg-sky-50 text-sky-700"><Icon className="h-5 w-5" /></div>
                    <StatusPill tone={card.tone}>{toneBadgeText(card.tone)}</StatusPill>
                  </div>
                  <div className="mt-5 text-3xl font-semibold text-slate-950">{card.value}</div>
                  <div className="mt-2 text-sm text-slate-500">{card.label}</div>
                </div>
              );
            })}
          </div>

          <div className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
            <Panel title="Novo item" description="Base de pecas e produtos para consumo em OS.">
              <form className="grid gap-3 sm:grid-cols-2" onSubmit={handleSubmit}>
                <input className="h-12 rounded-2xl border border-slate-300 px-4 sm:col-span-2" placeholder="Nome do item" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="SKU" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} required />
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Categoria" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
                <input className="h-12 rounded-2xl border border-slate-300 px-4" type="number" step="0.01" placeholder="Custo" value={form.default_cost} onChange={(e) => setForm({ ...form, default_cost: Number(e.target.value) })} />
                <input className="h-12 rounded-2xl border border-slate-300 px-4" type="number" step="0.01" placeholder="Preco" value={form.default_price} onChange={(e) => setForm({ ...form, default_price: Number(e.target.value) })} />
                <input className="h-12 rounded-2xl border border-slate-300 px-4" type="number" step="0.01" placeholder="Estoque atual" value={form.current_stock} onChange={(e) => setForm({ ...form, current_stock: Number(e.target.value) })} />
                <input className="h-12 rounded-2xl border border-slate-300 px-4" type="number" step="0.01" placeholder="Estoque minimo" value={form.minimum_stock} onChange={(e) => setForm({ ...form, minimum_stock: Number(e.target.value) })} />
                <select className="h-12 rounded-2xl border border-slate-300 px-4" value={form.supplier_id || ""} onChange={(e) => setForm({ ...form, supplier_id: Number(e.target.value) })}>
                  <option value="">Fornecedor principal</option>
                  {suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.legal_name}</option>)}
                </select>
                <input className="h-12 rounded-2xl border border-slate-300 px-4" placeholder="Localizacao" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
                <button className="h-12 rounded-2xl bg-brand-600 px-4 text-sm font-semibold text-white sm:col-span-2" type="submit">Salvar item</button>
              </form>
            </Panel>

            <Panel title="Base de estoque" description="Leitura rapida de saldo, minimo e valor praticado.">
              <div className="mb-4 flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
                <Search className="h-4 w-4 shrink-0" />
                <input className="min-w-0 flex-1 bg-transparent outline-none" placeholder="Buscar por item, SKU, categoria ou fabricante" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <div className="mb-4 flex gap-2">
                <button className={`rounded-2xl border px-4 py-2 text-sm font-medium ${onlyLowStock ? "border-amber-300 bg-amber-50 text-amber-700" : "border-slate-200 bg-white text-slate-600"}`} type="button" onClick={() => setOnlyLowStock((prev) => !prev)}>
                  Somente estoque baixo
                </button>
              </div>
              <div className="space-y-3">
                {items.map((item) => (
                  <div key={item.id} className="rounded-[22px] border border-slate-200 bg-white p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <Link className="font-medium text-slate-900 hover:text-brand-600" href={`/inventory/${item.id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                          {item.name}
                        </Link>
                        <div className="mt-1 text-sm text-slate-500">{item.sku} · {item.category || "Sem categoria"} · {item.supplier_name || "Sem fornecedor"}</div>
                      </div>
                      <div className="flex gap-2">
                        <StatusPill tone={item.available_stock <= item.minimum_stock ? "yellow" : "green"}>
                          {item.available_stock <= item.minimum_stock ? "Estoque baixo" : "Saudavel"}
                        </StatusPill>
                      </div>
                    </div>
                    <div className="mt-3 grid gap-3 text-sm text-slate-600 sm:grid-cols-3 xl:grid-cols-6">
                      <div>Fisico: <span className="font-semibold text-slate-900">{item.current_stock}</span></div>
                      <div>Reservado: <span className="font-semibold text-slate-900">{item.reserved_stock}</span></div>
                      <div>Disponivel: <span className="font-semibold text-slate-900">{item.available_stock}</span></div>
                      <div>Minimo: <span className="font-semibold text-slate-900">{item.minimum_stock}</span></div>
                      <div>Custo: <span className="font-semibold text-slate-900">{formatCurrency(item.default_cost)}</span></div>
                      <div>Preco: <span className="font-semibold text-slate-900">{formatCurrency(item.default_price)}</span></div>
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      )}
    </ProtectedPage>
  );
}
