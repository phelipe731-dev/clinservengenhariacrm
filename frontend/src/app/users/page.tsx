"use client";

import { useEffect, useState } from "react";
import { BriefcaseBusiness, Search, ShieldCheck, UserCog } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { fetchUsers } from "@/lib/api";
import { toneBadgeText, userRoleLabel, userRoleTone } from "@/lib/crm-display";
import { formatDateTime } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import type { CurrentUser } from "@/types/auth";

const previewUsers: CurrentUser[] = [
  { id: 1, name: "Administrador Clinserv", email: "admin@clinserv.com.br", role: "ADMIN", is_active: true, created_at: "2026-08-01T08:00:00Z" },
  { id: 2, name: "Ana Paula", email: "ana@clinserv.com.br", role: "GESTOR", is_active: true, created_at: "2026-08-02T08:00:00Z" },
  { id: 3, name: "Rafael Gomes", email: "rafael@clinserv.com.br", role: "TECNICO", is_active: true, created_at: "2026-08-03T08:00:00Z" },
  { id: 4, name: "Marcos Vieira", email: "marcos@clinserv.com.br", role: "TECNICO", is_active: true, created_at: "2026-08-03T08:00:00Z" },
  { id: 5, name: "Julia Financeiro", email: "financeiro@clinserv.com.br", role: "FINANCEIRO", is_active: true, created_at: "2026-08-04T08:00:00Z" }
];

export default function UsersPage() {
  const [users, setUsers] = useState<CurrentUser[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setUsers(previewUsers);
      setError("");
      return;
    }
    fetchUsers().then(setUsers).catch((err) => setError(err.message));
  }, []);

  return (
    <ProtectedPage>
      {() => (
        <div className="space-y-6">
          <PageHeader
            title="Usuarios"
            subtitle="Base inicial de perfis para operacao, tecnica e financeiro."
            badge={<StatusPill tone="slate">{users.length} usuarios</StatusPill>}
          />
          {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <div className="grid gap-4 xl:grid-cols-4">
            {[
              { label: "Usuarios ativos", value: users.filter((user) => user.is_active !== false).length.toString(), icon: ShieldCheck, tone: "green" as const },
              { label: "Tecnicos", value: users.filter((user) => user.role === "TECNICO").length.toString(), icon: BriefcaseBusiness, tone: "blue" as const },
              { label: "Gestao", value: users.filter((user) => user.role === "GESTOR" || user.role === "ADMIN").length.toString(), icon: UserCog, tone: "yellow" as const },
              { label: "Base interna", value: users.length.toString(), icon: ShieldCheck, tone: "slate" as const }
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

          <Panel title="Perfis ativos" description="Leitura rapida de acessos por papel e disponibilidade do time.">
            <div className="mb-4 flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
              <Search className="h-4 w-4 shrink-0" />
              <span className="truncate">Buscar por nome, e-mail ou area de atuacao</span>
            </div>
            <div className="space-y-3">
              {users.map((user) => (
                <div key={user.id} className="flex flex-col gap-3 rounded-[22px] border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-medium text-slate-900">{user.name}</div>
                    <div className="text-sm text-slate-500">{user.email}</div>
                    <div className="mt-2 text-xs text-slate-400">
                      {user.created_at ? `Criado em ${formatDateTime(user.created_at)}` : "Cadastro base da operacao"}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <StatusPill tone={userRoleTone(user.role)}>{userRoleLabel(user.role)}</StatusPill>
                    <StatusPill tone={user.is_active === false ? "slate" : "green"}>{user.is_active === false ? "Inativo" : "Ativo"}</StatusPill>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}
    </ProtectedPage>
  );
}
