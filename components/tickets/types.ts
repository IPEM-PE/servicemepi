import type { Ticket } from "@/types/domain";

// Formato que a API de chamados devolve (tickets + joins usados na interface).
export type TicketRow = Ticket & {
  categories: { name: string } | null;
  subcategories: { name: string } | null;
  assigned_technician: { full_name: string } | null;
};
