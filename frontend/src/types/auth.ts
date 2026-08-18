export type UserRole = "ADMIN" | "GESTOR" | "TECNICO" | "FINANCEIRO";

export type CurrentUser = {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  is_active?: boolean;
  created_at?: string;
};
