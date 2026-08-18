"use client";

import {
  Building2,
  BarChart3,
  Bell,
  Boxes,
  CalendarDays,
  ClipboardList,
  FileText,
  LogOut,
  Menu,
  MonitorCog,
  Radio,
  Search,
  ShoppingCart,
  Truck,
  Users
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { clearToken } from "@/lib/api";
import type { CurrentUser } from "@/types/auth";

const navItems = [
  { label: "Dashboard", icon: BarChart3, href: "/dashboard" },
  { label: "Clientes", icon: Building2, href: "/customers" },
  { label: "Equipamentos", icon: MonitorCog, href: "/equipments" },
  { label: "Demandas", icon: Radio, href: "/demands" },
  { label: "Agenda", icon: CalendarDays, href: "/agenda" },
  { label: "Ordens de servico", icon: ClipboardList, href: "/work-orders" },
  { label: "Orcamentos", icon: FileText, href: "/quotes" },
  { label: "Estoque", icon: Boxes, href: "/inventory" },
  { label: "Compras", icon: ShoppingCart, href: "/purchases" },
  { label: "Fornecedores", icon: Truck, href: "/suppliers" },
  { label: "Usuarios", icon: Users, href: "/users" }
];

export function AppShell({ user, children }: { user: CurrentUser; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  function handleLogout() {
    clearToken();
    router.replace("/login");
  }

  function Sidebar() {
    return (
      <aside className="flex h-full w-72 flex-col border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] px-5 py-6 text-white">
        <div className="mb-8">
          <div className="text-lg font-semibold tracking-normal text-white">Clinserv</div>
          <div className="text-sm text-slate-300">Web Management System</div>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.label}
                href={item.href}
                className={`flex h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm font-medium transition ${
                  active
                    ? "bg-sky-400/12 text-sky-100 shadow-[inset_3px_0_0_0_#38bdf8]"
                    : "text-slate-300 hover:bg-white/6 hover:text-white"
                }`}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto rounded-2xl border border-white/10 bg-white/5 p-4 shadow-soft">
          <div className="text-sm font-semibold text-white">Visao operacional</div>
          <p className="mt-2 text-sm leading-6 text-slate-300">
            Clientes, agenda, OS e orcamentos em um unico fluxo.
          </p>
        </div>
      </aside>
    );
  }

  return (
    <div className="min-h-screen text-slate-950">
      <div className="fixed inset-y-0 left-0 z-30 hidden lg:block">
        <Sidebar />
      </div>

      {sidebarOpen ? (
        <div className="fixed inset-0 z-40 bg-slate-950/30 lg:hidden" onClick={() => setSidebarOpen(false)}>
          <div className="h-full w-72" onClick={(event) => event.stopPropagation()}>
            <Sidebar />
          </div>
        </div>
      ) : null}

      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-white/78 backdrop-blur-xl">
          <div className="flex h-16 items-center gap-4 px-4 sm:px-6 lg:px-8">
            <button
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 lg:hidden"
              type="button"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-950/[0.035] px-4 py-2.5 text-sm text-slate-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.55)]">
              <Search className="h-4 w-4 shrink-0" />
              <span className="truncate">Buscar por cliente, OS, equipamento, NF ou contrato</span>
            </div>
            <button className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50" type="button">
              <Bell className="h-4 w-4" />
            </button>
            <div className="hidden items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] sm:flex">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--sidebar)] text-sm font-semibold text-white">
                {user.name.slice(0, 1)}
              </div>
              <div className="text-right">
                <div className="text-sm font-medium">{user.name}</div>
                <div className="font-mono text-[11px] uppercase text-slate-500">{user.role}</div>
              </div>
            </div>
            <button
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
              type="button"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
