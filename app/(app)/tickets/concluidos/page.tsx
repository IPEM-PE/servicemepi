import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Tabs } from "@/components/ui/Tabs";
import { TicketsView } from "@/components/tickets/TicketsView";
import { IconPlus } from "@/components/icons";
import { DONE_STATUSES } from "@/types/domain";

const STATUS_OPTIONS = [
  { value: "RESOLVIDO" as const, label: "Resolvido" },
  { value: "FECHADO" as const, label: "Finalizado" },
  { value: "CANCELADO" as const, label: "Cancelado" },
];

export default function ConcludedTicketsPage() {
  return (
    <div>
      <div className="no-print">
        <PageHeader
          title="Chamados"
          description="Histórico de chamados resolvidos, finalizados e cancelados."
          actions={
            <Link href="/tickets/new" className="btn-primary">
              <IconPlus className="h-4 w-4" />
              Abrir chamado
            </Link>
          }
        >
          <Tabs
            items={[
              { href: "/tickets", label: "Pendentes" },
              { href: "/tickets/concluidos", label: "Encerrados", active: true },
            ]}
          />
        </PageHeader>
      </div>

      <TicketsView
        view="done"
        statuses={DONE_STATUSES}
        statusOptions={STATUS_OPTIONS}
        emptyMessage="Nenhum chamado encerrado ainda."
        emptyColumnLabel="Nenhum chamado"
      />
    </div>
  );
}
