"use client";

import { useEffect, useState } from "react";
import { BriefcaseBusiness, CalendarDays, ShieldCheck, UserCog, Users } from "lucide-react";
import Link from "next/link";

import { CompactMetrics } from "@/components/compact-metrics";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { DataToolbar } from "@/components/data-toolbar";
import { DetailDrawer } from "@/components/detail-drawer";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { ProtectedPage } from "@/components/protected-page";
import { RowActionsMenu } from "@/components/row-actions-menu";
import { SearchInput } from "@/components/search-input";
import { StatusPill } from "@/components/status-pill";
import { fetchUsers } from "@/lib/api";
import { getErrorMessage } from "@/lib/async";
import { userRoleLabel, userRoleTone } from "@/lib/crm-display";
import { formatDateTime } from "@/lib/format";
import { isLocalPreviewMode } from "@/lib/preview";
import type { CurrentUser } from "@/types/auth";

const previewUsers: CurrentUser[] = [
  { id: 1, name: "Administrador Clinserv", email: "admin@clinserv.com.br", role: "ADMIN", is_active: true, created_at: "2026-08-01T08:00:00Z" },
  { id: 2, name: "Ana Paula", email: "ana@clinserv.com.br", role: "GESTOR", is_active: true, created_at: "2026-08-02T08:00:00Z" },
  { id: 3, name: "Rafael Gomes", email: "rafael@clinserv.com.br", role: "TECNICO", is_active: true, created_at: "2026-08-03T08:00:00Z" },
  { id: 4, name: "Marcos Vieira", email: "marcos@clinserv.com.br", role: "TECNICO", is_active: true, created_at: "2026-08-03T08:00:00Z" },
  { id: 5, name: "Julia Financeiro", email: "financeiro@clinserv.com.br", role: "FINANCEIRO", is_active: true, created_at: "2026-08-04T08:00:00Z" },
];

export default function UsersPage() {
  const [users, setUsers] = useState<CurrentUser[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<CurrentUser | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        if (isLocalPreviewMode()) {
          setUsers(previewUsers);
          setError("");
          return;
        }
        setUsers(await fetchUsers());
        setError("");
      } catch (err) {
        setError(getErrorMessage(err, "Erro ao carregar usuarios"));
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  const filteredUsers = users.filter((user) => {
    const matchesSearch = !search || `${user.name} ${user.email} ${user.role}`.toLowerCase().includes(search.toLowerCase());
    const matchesRole = roleFilter === "ALL" || user.role === roleFilter;
    const matchesStatus = statusFilter === "ALL" || (statusFilter === "ACTIVE" ? user.is_active !== false : user.is_active === false);
    return matchesSearch && matchesRole && matchesStatus;
  });

  const columns: DataTableColumn<CurrentUser>[] = [
    {
      key: "user",
      header: "Usuario",
      sortValue: (row) => row.name,
      render: (user) => (
        <div>
          <div className="font-medium text-slate-900">{user.name}</div>
          <div className="mt-1 text-xs text-slate-500">{user.email}</div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Papel",
      sortValue: (row) => row.role,
      render: (user) => <StatusPill tone={userRoleTone(user.role)}>{userRoleLabel(user.role)}</StatusPill>,
    },
    {
      key: "status",
      header: "Status",
      render: (user) => <StatusPill tone={user.is_active === false ? "slate" : "green"}>{user.is_active === false ? "Inativo" : "Ativo"}</StatusPill>,
    },
    {
      key: "created_at",
      header: "Criado em",
      sortValue: (row) => row.created_at || "",
      render: (user) => (user.created_at ? formatDateTime(user.created_at) : "-"),
    },
    {
      key: "actions",
      header: "Acoes",
      className: "w-[80px]",
      render: (user) => (
        <div onClick={(event) => event.stopPropagation()}>
          <RowActionsMenu
            items={[
              {
                label: "Ver detalhes",
                onSelect: () => {
                  setSelectedUser(user);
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
          <PageHeader title="Usuarios" subtitle="Perfis internos para operacao, atendimento tecnico e financeiro." />

          {error ? <div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

          <CompactMetrics
            items={[
              { label: "usuarios ativos", value: users.filter((user) => user.is_active !== false).length, icon: ShieldCheck, tone: "green" },
              { label: "tecnicos", value: users.filter((user) => user.role === "TECNICO").length, icon: BriefcaseBusiness, tone: "blue" },
              { label: "gestao e admin", value: users.filter((user) => user.role === "GESTOR" || user.role === "ADMIN").length, icon: UserCog, tone: "yellow" },
              { label: "financeiro", value: users.filter((user) => user.role === "FINANCEIRO").length, icon: Users, tone: "default" },
            ]}
          />

          <DataToolbar
            search={<SearchInput value={search} onChange={setSearch} placeholder="Buscar usuarios" />}
            filters={
              <>
                <select className="field-base h-10 min-w-[150px]" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
                  <option value="ALL">Papel</option>
                  <option value="ADMIN">Admin</option>
                  <option value="GESTOR">Gestor</option>
                  <option value="TECNICO">Tecnico</option>
                  <option value="FINANCEIRO">Financeiro</option>
                </select>
                <select className="field-base h-10 min-w-[140px]" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="ALL">Status</option>
                  <option value="ACTIVE">Ativos</option>
                  <option value="INACTIVE">Inativos</option>
                </select>
              </>
            }
          />

          <DataTable
            columns={columns}
            rows={filteredUsers}
            rowKey={(user) => user.id}
            loading={loading}
            onRowClick={(user) => {
              setSelectedUser(user);
              setDrawerOpen(true);
            }}
            renderMobileRow={(user) => (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-slate-900">{user.name}</div>
                    <div className="mt-1 text-xs text-slate-500">{user.email}</div>
                  </div>
                  <div onClick={(event) => event.stopPropagation()}>
                    <RowActionsMenu
                      items={[
                        {
                          label: "Ver detalhes",
                          onSelect: () => {
                            setSelectedUser(user);
                            setDrawerOpen(true);
                          },
                        },
                      ]}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <StatusPill tone={userRoleTone(user.role)}>{userRoleLabel(user.role)}</StatusPill>
                  <StatusPill tone={user.is_active === false ? "slate" : "green"}>{user.is_active === false ? "Inativo" : "Ativo"}</StatusPill>
                </div>
              </div>
            )}
            emptyState={<EmptyState title="Nenhum usuario encontrado" description="Ajuste os filtros para localizar perfis internos." />}
          />

          <DetailDrawer
            open={drawerOpen && Boolean(selectedUser)}
            onClose={() => setDrawerOpen(false)}
            title={selectedUser?.name || "Usuario"}
            description="Consulta rapida de papel, contato e contexto operacional."
          >
            {selectedUser ? (
              <div className="space-y-4">
                <section className="grid gap-3 sm:grid-cols-2">
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">E-mail</div>
                    <div className="mt-2 text-sm text-slate-900">{selectedUser.email}</div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Papel</div>
                    <div className="mt-2">
                      <StatusPill tone={userRoleTone(selectedUser.role)}>{userRoleLabel(selectedUser.role)}</StatusPill>
                    </div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Status</div>
                    <div className="mt-2">
                      <StatusPill tone={selectedUser.is_active === false ? "slate" : "green"}>{selectedUser.is_active === false ? "Inativo" : "Ativo"}</StatusPill>
                    </div>
                  </div>
                  <div className="surface p-4">
                    <div className="text-xs uppercase tracking-wide text-slate-400">Criado em</div>
                    <div className="mt-2 text-sm text-slate-900">{selectedUser.created_at ? formatDateTime(selectedUser.created_at) : "Cadastro base da operacao"}</div>
                  </div>
                </section>

                <section className="grid gap-3 sm:grid-cols-2">
                  <Link className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" href={`/agenda${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                    Ver agenda da equipe
                    <CalendarDays className="h-4 w-4" />
                  </Link>
                  <Link className="surface flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700" href={`/demands${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                    Ver demandas
                    <BriefcaseBusiness className="h-4 w-4" />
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
