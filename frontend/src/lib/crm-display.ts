export function toneBadgeText(tone: "blue" | "green" | "red" | "yellow" | "slate"): string {
  const mapping = {
    blue: "Em foco",
    green: "Saudavel",
    red: "Critico",
    yellow: "Atencao",
    slate: "Monitorar"
  } satisfies Record<string, string>;
  return mapping[tone];
}

export function workOrderStatusTone(status: string): "blue" | "green" | "red" | "yellow" | "slate" {
  if (status === "CONCLUIDA") return "green";
  if (status === "AGUARDANDO_PECA" || status === "AGUARDANDO_APROVACAO") return "yellow";
  if (status === "CANCELADA") return "slate";
  return "blue";
}

export function workOrderStatusLabel(status: string): string {
  const mapping: Record<string, string> = {
    ABERTA: "Aberta",
    DIAGNOSTICO: "Diagnostico",
    ORCAMENTO: "Em orcamento",
    AGUARDANDO_APROVACAO: "Aguardando aprovacao",
    APROVADA: "Aprovada",
    AGUARDANDO_PECA: "Aguardando peca",
    EXECUCAO: "Em execucao",
    CONCLUIDA: "Concluida",
    CANCELADA: "Cancelada"
  };
  return mapping[status] ?? status;
}

export function workOrderPartsStatusTone(status: string): "blue" | "green" | "red" | "yellow" | "slate" {
  if (status === "PECA_APLICADA") return "green";
  if (status === "AGUARDANDO_CONSUMO") return "yellow";
  if (status === "PECA_RESERVADA") return "blue";
  return "slate";
}

export function workOrderPartsStatusLabel(status: string): string {
  const mapping: Record<string, string> = {
    SEM_PECAS: "Sem pecas",
    PECA_RESERVADA: "Peca reservada",
    AGUARDANDO_CONSUMO: "Aguardando consumo",
    PECA_APLICADA: "Peca aplicada"
  };
  return mapping[status] ?? status;
}

export function quoteStatusTone(status: string): "blue" | "green" | "red" | "yellow" | "slate" {
  if (status === "APROVADO") return "green";
  if (status === "ENVIADO" || status === "VISUALIZADO") return "blue";
  if (status === "RECUSADO" || status === "EXPIRADO") return "red";
  return "slate";
}

export function quoteStatusLabel(status: string): string {
  const mapping: Record<string, string> = {
    RASCUNHO: "Rascunho",
    ENVIADO: "Enviado",
    VISUALIZADO: "Visualizado",
    APROVADO: "Aprovado",
    RECUSADO: "Recusado",
    EXPIRADO: "Expirado"
  };
  return mapping[status] ?? status;
}

export function equipmentStatusTone(status: string): "blue" | "green" | "red" | "yellow" | "slate" {
  if (status === "ATIVO") return "green";
  if (status === "AGUARDANDO_PECA" || status === "EM_MANUTENCAO") return "yellow";
  if (status === "CONDENADO") return "red";
  return "slate";
}

export function equipmentStatusLabel(status: string): string {
  const mapping: Record<string, string> = {
    ATIVO: "Ativo",
    INATIVO: "Inativo",
    EM_MANUTENCAO: "Em manutencao",
    AGUARDANDO_PECA: "Aguardando peca",
    CONDENADO: "Condenado",
    SUBSTITUIDO: "Substituido"
  };
  return mapping[status] ?? status;
}

export function demandPriorityTone(priority: string): "blue" | "green" | "red" | "yellow" | "slate" {
  if (priority === "URGENTE") return "red";
  if (priority === "ALTA") return "yellow";
  if (priority === "BAIXA") return "green";
  return "slate";
}

export function demandPriorityLabel(priority: string): string {
  const mapping: Record<string, string> = {
    BAIXA: "Baixa",
    NORMAL: "Normal",
    ALTA: "Alta",
    URGENTE: "Urgente"
  };
  return mapping[priority] ?? priority;
}

export function demandStatusTone(status: string): "blue" | "green" | "red" | "yellow" | "slate" {
  if (status === "CONCLUIDA") return "green";
  if (status === "CANCELADA") return "slate";
  if (status === "AGENDADA" || status === "ATENDIMENTO" || status === "EXECUCAO") return "blue";
  if (status === "AGUARDANDO_DIAGNOSTICO" || status === "AGUARDANDO_ORCAMENTO" || status === "AGUARDANDO_APROVACAO" || status === "AGUARDANDO_PECA") return "yellow";
  return "slate";
}

export function demandStatusLabel(status: string): string {
  const mapping: Record<string, string> = {
    NOVA: "Nova",
    TRIAGEM: "Triagem",
    AGENDADA: "Agendada",
    ATENDIMENTO: "Em atendimento",
    AGUARDANDO_DIAGNOSTICO: "Aguardando diagnostico",
    AGUARDANDO_ORCAMENTO: "Aguardando orcamento",
    AGUARDANDO_APROVACAO: "Aguardando aprovacao",
    AGUARDANDO_PECA: "Aguardando peca",
    EXECUCAO: "Em execucao",
    CONCLUIDA: "Concluida",
    CANCELADA: "Cancelada"
  };
  return mapping[status] ?? status;
}

export function userRoleTone(role: string): "blue" | "green" | "red" | "yellow" | "slate" {
  if (role === "ADMIN") return "red";
  if (role === "GESTOR") return "blue";
  if (role === "FINANCEIRO") return "yellow";
  return "green";
}

export function userRoleLabel(role: string): string {
  const mapping: Record<string, string> = {
    ADMIN: "Admin",
    GESTOR: "Gestor",
    TECNICO: "Tecnico",
    FINANCEIRO: "Financeiro"
  };
  return mapping[role] ?? role;
}

export function scheduleStatusTone(status: string): "blue" | "green" | "red" | "yellow" | "slate" {
  if (status === "CONCLUIDO") return "green";
  if (status === "EM_ANDAMENTO") return "yellow";
  if (status === "CANCELADO") return "slate";
  return "blue";
}

export function scheduleStatusLabel(status: string): string {
  const mapping: Record<string, string> = {
    AGENDADO: "Agendado",
    EM_ANDAMENTO: "Em andamento",
    CONCLUIDO: "Concluido",
    CANCELADO: "Cancelado"
  };
  return mapping[status] ?? status;
}

export function visitTypeLabel(visitType: string): string {
  const mapping: Record<string, string> = {
    VISITA_TECNICA: "Visita tecnica",
    CORRETIVA: "Corretiva",
    PREVENTIVA: "Preventiva",
    INSTALACAO: "Instalacao",
    RETIRADA: "Retirada",
    ENTREGA: "Entrega",
    VISTORIA: "Vistoria"
  };
  return mapping[visitType] ?? visitType;
}

export function purchaseStatusTone(status: string): "blue" | "green" | "red" | "yellow" | "slate" {
  if (status === "RECEBIDO") return "green";
  if (status === "PAGO" || status === "APROVADO" || status === "ENVIADO") return "blue";
  if (status === "CANCELADO") return "slate";
  if (status === "PEDIDO" || status === "COTACAO") return "yellow";
  return "slate";
}

export function purchaseStatusLabel(status: string): string {
  const mapping: Record<string, string> = {
    COTACAO: "Cotacao",
    PEDIDO: "Pedido",
    APROVADO: "Aprovado",
    PAGO: "Pago",
    ENVIADO: "Enviado",
    RECEBIDO: "Recebido",
    CANCELADO: "Cancelado"
  };
  return mapping[status] ?? status;
}

export function purchasePaymentTone(status: string): "blue" | "green" | "red" | "yellow" | "slate" {
  if (status === "PAGO") return "green";
  if (status === "VENCIDO") return "red";
  if (status === "EM_ABERTO") return "yellow";
  return "slate";
}

export function purchasePaymentLabel(status: string): string {
  const mapping: Record<string, string> = {
    PENDENTE: "Sem financeiro",
    EM_ABERTO: "Em aberto",
    VENCIDO: "Vencido",
    PAGO: "Pago"
  };
  return mapping[status] ?? status;
}
