// 'requester' e 'manager' seguem existindo no schema para não bloquear uma
// evolução futura, mas hoje só 'admin' e 'technician' têm conta no sistema —
// o solicitante reporta pelo formulário público, sem login.
export type RoleName = "requester" | "technician" | "manager" | "admin";
export type StaffRoleName = "technician" | "admin";

// Papéis que um administrador pode atribuir ou alterar na tela de Usuários.
export const STAFF_ROLES: StaffRoleName[] = ["technician", "admin"];

export type TicketStatus =
  | "NOVO"
  | "EM_ATENDIMENTO"
  | "AGUARDANDO_USUARIO"
  | "RESOLVIDO"
  | "FECHADO"
  | "CANCELADO";

export type TicketPriority = "CRITICA" | "ALTA" | "NORMAL" | "BAIXA";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  department_id: string | null;
  is_active: boolean;
}

export interface Category {
  id: string;
  name: string;
  is_active: boolean;
}

export interface Subcategory {
  id: string;
  category_id: string;
  name: string;
  is_active: boolean;
}

export interface Department {
  id: string;
  name: string;
}

// Sedes do órgão atendidas pelo Service Desk — lista fixa, usada no formulário
// e repetida no check constraint de tickets.branch (migração 0013).
export const TICKET_BRANCHES = [
  "Sede Recife",
  "Regional Petrolina",
  "Regional Caruaru",
  "Regional Suape",
] as const;

export type TicketBranch = (typeof TICKET_BRANCHES)[number];

export const TICKET_BRANCH_LABELS: Record<TicketBranch, string> = {
  "Sede Recife": "Recife",
  "Regional Petrolina": "Petrolina",
  "Regional Caruaru": "Caruaru",
  "Regional Suape": "Suape",
};

export const SEDE_RECIFE: TicketBranch = "Sede Recife";

export interface AssignedTechnician {
  full_name: string;
}

export interface Ticket {
  id: string;
  protocol: string;
  access_pin: string;
  title: string;
  description: string;
  category_id: string;
  subcategory_id: string | null;
  // Setor informado por quem abriu o chamado, em texto livre.
  department_name: string;
  // Sede de origem; nulo apenas em chamados anteriores à lista de sedes.
  branch: TicketBranch | null;
  // Legado: apontava para a tabela departments antes de o setor virar texto
  // livre — só os chamados antigos têm valor aqui.
  department_id: string | null;
  priority: TicketPriority;
  status: TicketStatus;
  requester_id: string | null;
  requester_name: string;
  requester_contact: string | null;
  created_by: string | null;
  assigned_to: string | null;
  team_id: string | null;
  asset_tag: string | null;
  source: "public" | "web" | "slack";
  sla_breached: boolean;
  resolved_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TicketComment {
  id: string;
  ticket_id: string;
  author_id: string | null;
  author_type: "staff" | "requester";
  author_name: string | null;
  body: string;
  is_internal: boolean;
  created_at: string;
}

export interface TicketHistoryEntry {
  id: string;
  ticket_id: string;
  actor_id: string | null;
  action: string;
  from_value: string | null;
  to_value: string | null;
  created_at: string;
}

export interface SlaPolicy {
  id: string;
  priority: TicketPriority;
  response_minutes: number;
  resolution_minutes: number;
}

export const STATUS_LABELS: Record<TicketStatus, string> = {
  NOVO: "Novo",
  EM_ATENDIMENTO: "Em atendimento",
  AGUARDANDO_USUARIO: "Aguardando usuário",
  RESOLVIDO: "Resolvido",
  FECHADO: "Finalizado",
  CANCELADO: "Cancelado",
};

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  CRITICA: "Crítica",
  ALTA: "Alta",
  NORMAL: "Normal",
  BAIXA: "Baixa",
};

export const STAFF_ROLE_LABELS: Record<StaffRoleName, string> = {
  technician: "Técnico",
  admin: "Administrador",
};

// Rótulos de exibição de todos os papéis do schema (inclusive os que hoje não
// têm conta no sistema, para não mostrar o nome cru na interface).
export const ROLE_LABELS: Record<RoleName, string> = {
  requester: "Solicitante",
  technician: "Técnico",
  manager: "Gestor",
  admin: "Administrador",
};

// Usado para separar a lista de chamados em "Pendentes" (em andamento) e
// "Encerrados" (resolvidos, finalizados ou cancelados).
export const PENDING_STATUSES: TicketStatus[] = ["NOVO", "EM_ATENDIMENTO", "AGUARDANDO_USUARIO"];
export const DONE_STATUSES: TicketStatus[] = ["RESOLVIDO", "FECHADO", "CANCELADO"];
