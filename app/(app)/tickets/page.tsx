import Link from "next/link";
import { TicketsTable } from "@/components/TicketsTable";

const STATUS_OPTIONS = [
  { value: "NOVO" as const, label: "Novo" },
  { value: "TRIAGEM" as const, label: "Triagem" },
  { value: "EM_ATENDIMENTO" as const, label: "Em atendimento" },
  { value: "AGUARDANDO_USUARIO" as const, label: "Aguardando usuário" },
];

export default function TicketsPage() {
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-2xl text-ink">Chamados</h1>
        <Link href="/tickets/new" className="btn-primary">
          Abrir chamado
        </Link>
      </div>

      <div className="mb-4 flex gap-1 border-b border-line">
        <span className="border-b-2 border-accent px-3 py-2 text-sm font-medium text-accent">
          Pendentes
        </span>
        <Link
          href="/tickets/concluidos"
          className="px-3 py-2 text-sm font-medium text-low hover:text-ink"
        >
          Concluídos
        </Link>
      </div>

      <TicketsTable
        view="pending"
        statusOptions={STATUS_OPTIONS}
        emptyMessage="Nenhum chamado pendente. Bom trabalho!"
      />
    </div>
  );
}
