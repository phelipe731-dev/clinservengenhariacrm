"use client";

import { BadgeInfo, Building2, ClipboardList, Cog, MapPin, Wrench } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { PageHeader } from "@/components/page-header";
import { Panel } from "@/components/panel";
import { ProtectedPage } from "@/components/protected-page";
import { StatusPill } from "@/components/status-pill";
import { fetchEquipmentDetail } from "@/lib/api";
import { equipmentStatusLabel, equipmentStatusTone, toneBadgeText } from "@/lib/crm-display";
import { isLocalPreviewMode } from "@/lib/preview";
import type { EquipmentDetail } from "@/types/crm";

const previewEquipment: EquipmentDetail = {
  id: 1,
  customer_id: 1,
  unit_id: 11,
  name: "Autoclave Cristofoli 21L",
  category: "Autoclave",
  manufacturer: "Cristofoli",
  model: "Vitale 21",
  serial_number: "CR-21098",
  asset_tag: "EQ-001",
  status: "ATIVO",
  supplier_name: "Dental Tech",
  created_at: "2026-08-10T12:20:00Z",
  customer_name: "Clinica Oral Prime Ltda",
  unit_name: "Unidade Gonzaga",
  open_work_orders_count: 1,
  demands_count: 4
};

export default function EquipmentDetailPage() {
  const params = useParams<{ id: string }>();
  const equipmentId = Number(params.id);

  const [equipment, setEquipment] = useState<EquipmentDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isLocalPreviewMode()) {
      setEquipment(previewEquipment);
      setError("");
      return;
    }

    fetchEquipmentDetail(equipmentId)
      .then(setEquipment)
      .catch((err) => setError(err instanceof Error ? err.message : "Erro ao carregar equipamento"));
  }, [equipmentId]);

  return (
    <ProtectedPage>
      {() => {
        if (!equipment && !error) {
          return <div className="text-sm text-slate-500">Carregando equipamento...</div>;
        }

        return (
          <div className="space-y-6">
            <PageHeader
              title={equipment?.name || "Equipamento"}
              subtitle="Ficha tecnica com status operacional, cliente vinculado e leitura rapida de carteira."
              badge={equipment ? <StatusPill tone={equipmentStatusTone(equipment.status)}>{equipmentStatusLabel(equipment.status)}</StatusPill> : undefined}
            />

            {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

            {equipment ? (
              <>
                <div className="grid gap-4 xl:grid-cols-4">
                  {[
                    { label: "Demandas", value: equipment.demands_count.toString(), icon: ClipboardList, tone: "blue" as const },
                    { label: "OS abertas", value: equipment.open_work_orders_count.toString(), icon: Wrench, tone: "yellow" as const },
                    { label: "Categoria", value: equipment.category, icon: Cog, tone: "slate" as const },
                    { label: "Base ativa", value: equipment.unit_name || "Sem unidade", icon: MapPin, tone: "green" as const }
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
                        <div className="mt-5 text-2xl font-semibold text-slate-950">{card.value}</div>
                        <div className="mt-2 text-sm text-slate-500">{card.label}</div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid gap-6 xl:grid-cols-[0.92fr_1.08fr]">
                  <Panel title="Ficha tecnica" description="Dados do ativo para manutencao, garantia e rastreio.">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <div className="text-xs uppercase text-slate-400">Cliente</div>
                        <div className="mt-1 text-sm font-medium text-slate-900">{equipment.customer_name}</div>
                      </div>
                      <div>
                        <div className="text-xs uppercase text-slate-400">Unidade</div>
                        <div className="mt-1 text-sm text-slate-900">{equipment.unit_name || "Nao vinculada"}</div>
                      </div>
                      <div>
                        <div className="text-xs uppercase text-slate-400">Fabricante</div>
                        <div className="mt-1 text-sm text-slate-900">{equipment.manufacturer || "Nao informado"}</div>
                      </div>
                      <div>
                        <div className="text-xs uppercase text-slate-400">Modelo</div>
                        <div className="mt-1 text-sm text-slate-900">{equipment.model || "Nao informado"}</div>
                      </div>
                      <div>
                        <div className="text-xs uppercase text-slate-400">Serie</div>
                        <div className="mt-1 font-mono text-sm text-slate-900">{equipment.serial_number || "Nao informada"}</div>
                      </div>
                      <div>
                        <div className="text-xs uppercase text-slate-400">Patrimonio</div>
                        <div className="mt-1 text-sm text-slate-900">{equipment.asset_tag || "Nao informado"}</div>
                      </div>
                    </div>
                  </Panel>

                  <Panel title="Historico resumido" description="Leitura executiva do momento operacional do equipamento.">
                    <div className="space-y-3">
                      {[
                        { title: "Ultima OS registrada", detail: "Diagnostico eletrico com proposta enviada ao cliente.", tone: "blue" as const },
                        { title: "Pendencia atual", detail: equipment.open_work_orders_count ? "Existe OS em andamento vinculada a este ativo." : "Sem OS pendente no momento.", tone: equipment.open_work_orders_count ? "yellow" as const : "green" as const },
                        { title: "Observacao operacional", detail: "Cliente pede alinhamento com a recepcao antes de qualquer visita tecnica.", tone: "slate" as const }
                      ].map((item) => (
                        <div key={item.title} className="rounded-[22px] border border-slate-200 bg-white p-4">
                          <div className="flex items-center justify-between gap-3">
                            <div className="font-medium text-slate-900">{item.title}</div>
                            <StatusPill tone={item.tone}>{toneBadgeText(item.tone)}</StatusPill>
                          </div>
                          <div className="mt-2 text-sm text-slate-500">{item.detail}</div>
                        </div>
                      ))}
                    </div>
                  </Panel>
                </div>

                <div className="grid gap-6 xl:grid-cols-3">
                  <Panel title="Acoes rapidas">
                    <div className="grid gap-3">
                      <Link className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:text-brand-600" href={`/customers/${equipment.customer_id}${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                        Abrir cliente vinculado
                        <Building2 className="h-4 w-4" />
                      </Link>
                      <Link className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:text-brand-600" href={`/work-orders${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                        Ver ordens de servico
                        <Wrench className="h-4 w-4" />
                      </Link>
                      <Link className="flex items-center justify-between rounded-[20px] border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:text-brand-600" href={`/demands${isLocalPreviewMode() ? "?preview=1" : ""}`}>
                        Ver demandas
                        <BadgeInfo className="h-4 w-4" />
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
