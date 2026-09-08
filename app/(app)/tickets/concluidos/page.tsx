import Link from "next/link";
import { TicketsTable } from "@/components/TicketsTable";

const STATUS_OPTIONS = [
  { value: "RESOLVIDO" as const, label: "Resolvido" },
  { value: "FECHADO" as const, label: "Finalizado" },
  { value: "CANCELADO" as const, label: "Cancelado" },
];

export default function ConcludedTicketsPage() {
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-2xl text-ink">Chamados</h1>
        <Link href="/tickets/new" className="btn-primary">
          Abrir chamado
        </Link>
      </div>

      <div className="mb-4 flex gap-1 border-b border-line">
        <Link href="/tickets" className="px-3 py-2 text-sm font-medium text-low hover:text-ink">
          Pendentes
        </Link>
        <span className="border-b-2 border-accent px-3 py-2 text-sm font-medium text-accent">
          Encerrados
        </span>
      </div>

      <TicketsTable
        view="done"
        statusOptions={STATUS_OPTIONS}
        emptyMessage="Nenhum chamado encerrado ainda."
      />
    </div>
  );
}
