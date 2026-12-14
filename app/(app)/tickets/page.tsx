import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { Tabs } from "@/components/ui/Tabs";
import { TicketsView } from "@/components/tickets/TicketsView";
import { IconPlus } from "@/components/icons";
import { PENDING_STATUSES } from "@/types/domain";

const STATUS_OPTIONS = [
  { value: "NOVO" as const, label: "Novo" },
  { value: "EM_ATENDIMENTO" as const, label: "Em atendimento" },
  { value: "AGUARDANDO_USUARIO" as const, label: "Aguardando usuário" },
];

export default function TicketsPage() {
  return (
    <div>
      <div className="no-print">
        <PageHeader
          title="Chamados"
          description="Acompanhe a fila de atendimento por status. Os cartões são atualizados automaticamente durante o expediente."
          actions={
            <Link href="/tickets/new" className="btn-primary">
              <IconPlus className="h-4 w-4" />
              Abrir chamado
            </Link>
          }
        >
          <Tabs
            items={[
              { href: "/tickets", label: "Pendentes", active: true },
              { href: "/tickets/concluidos", label: "Encerrados" },
            ]}
          />
        </PageHeader>
      </div>

      <TicketsView
        view="pending"
        statuses={PENDING_STATUSES}
        statusOptions={STATUS_OPTIONS}
        emptyMessage="Nenhum chamado pendente. Bom trabalho!"
        emptyColumnLabel="Nenhum chamado"
      />
    </div>
  );
}
