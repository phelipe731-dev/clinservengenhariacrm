"use client";

import {
  BarChart3,
  Bell,
  Boxes,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileText,
  LogOut,
  Menu,
  MonitorCog,
  Search,
  ShoppingCart,
  Truck,
  Users,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { clearToken } from "@/lib/api";
import type { CurrentUser } from "@/types/auth";

const navItems = [
  { label: "Dashboard", icon: BarChart3, href: "/dashboard" },
  { label: "Clientes", icon: Building2, href: "/customers" },
  { label: "Equipamentos", icon: MonitorCog, href: "/equipments" },
  { label: "Demandas", icon: Wrench, href: "/demands" },
  { label: "Agenda", icon: CalendarDays, href: "/agenda" },
  { label: "Ordens de servico", icon: ClipboardList, href: "/work-orders" },
  { label: "Orcamentos", icon: FileText, href: "/quotes" },
  { label: "Estoque", icon: Boxes, href: "/inventory" },
  { label: "Compras", icon: ShoppingCart, href: "/purchases" },
  { label: "Fornecedores", icon: Truck, href: "/suppliers" },
  { label: "Usuarios", icon: Users, href: "/users" },
];

export function AppShell({ user, children }: { user: CurrentUser; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");

  useEffect(() => {
    const stored = window.localStorage.getItem("clinserv_sidebar_collapsed");
    if (stored === "1") setSidebarCollapsed(true);
  }, []);

  useEffect(() => {
    window.localStorage.setItem("clinserv_sidebar_collapsed", sidebarCollapsed ? "1" : "0");
  }, [sidebarCollapsed]);

  function handleLogout() {
    clearToken();
    router.replace("/login");
  }

  function Sidebar() {
    return (
      <aside
        className={`flex h-full flex-col border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] px-3 py-4 text-white transition-all duration-200 ${
          sidebarCollapsed ? "w-20" : "w-64"
        }`}
      >
        <div className="mb-6 flex items-center justify-between gap-3 px-2">
          <Link className="flex min-w-0 items-center gap-3" href="/dashboard" onClick={() => setSidebarOpen(false)}>
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-white">
              <Building2 className="h-5 w-5" />
            </div>
            {!sidebarCollapsed ? (
              <div className="min-w-0">
                <div className="truncate text-base font-semibold text-white">Clinserv</div>
                <div className="truncate text-xs text-[var(--sidebar-muted)]">Gestao operacional</div>
              </div>
            ) : null}
          </Link>
          <button
            className="hidden h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-[var(--sidebar-muted)] hover:bg-white/5 hover:text-white lg:inline-flex"
            type="button"
            onClick={() => setSidebarCollapsed((current) => !current)}
            title={sidebarCollapsed ? "Expandir menu" : "Recolher menu"}
          >
            {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.label}
                href={item.href}
                title={sidebarCollapsed ? item.label : undefined}
                className={`group flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition ${
                  active
                    ? "bg-brand-600 text-white"
                    : "text-[var(--sidebar-muted)] hover:bg-white/5 hover:text-white"
                } ${sidebarCollapsed ? "justify-center" : ""}`}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!sidebarCollapsed ? <span className="truncate">{item.label}</span> : null}
              </Link>
            );
          })}
        </nav>
      </aside>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--background)] text-slate-950">
      <div className="fixed inset-y-0 left-0 z-30 hidden lg:block">
        <Sidebar />
      </div>

      {sidebarOpen ? (
        <div className="fixed inset-0 z-40 bg-slate-950/30 lg:hidden" onClick={() => setSidebarOpen(false)}>
          <div className="h-full w-64" onClick={(event) => event.stopPropagation()}>
            <Sidebar />
          </div>
        </div>
      ) : null}

      <div className={sidebarCollapsed ? "lg:pl-20" : "lg:pl-64"}>
        <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-white">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              className="button-secondary h-9 w-9 px-0 lg:hidden"
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <label className="surface flex h-10 min-w-0 flex-1 items-center gap-3 px-3">
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-slate-900 placeholder:text-slate-400"
                placeholder="Buscar cliente, OS, equipamento, NF, contrato ou demanda"
                value={globalSearch}
                onChange={(event) => setGlobalSearch(event.target.value)}
              />
            </label>

            <button className="button-secondary h-9 w-9 px-0" type="button" aria-label="Notificacoes">
              <Bell className="h-4 w-4" />
            </button>

            <div className="relative">
              <button
                className="flex items-center gap-3 rounded-lg border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50"
                type="button"
                onClick={() => setAccountMenuOpen((current) => !current)}
              >
                <div className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--sidebar)] text-sm font-semibold text-white">
                  {user.name.slice(0, 1)}
                </div>
                <div className="hidden text-left sm:block">
                  <div className="text-sm font-medium text-slate-900">{user.name}</div>
                  <div className="text-xs uppercase tracking-wide text-slate-500">{user.role}</div>
                </div>
              </button>
              {accountMenuOpen ? (
                <div className="absolute right-0 top-12 z-20 min-w-[200px] rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                  <div className="border-b border-slate-100 px-3 py-2">
                    <div className="text-sm font-medium text-slate-900">{user.email}</div>
                    <div className="text-xs uppercase tracking-wide text-slate-500">{user.role}</div>
                  </div>
                  <button
                    className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-rose-700 hover:bg-rose-50"
                    type="button"
                    onClick={handleLogout}
                  >
                    <LogOut className="h-4 w-4" />
                    Sair
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="px-4 py-5 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
