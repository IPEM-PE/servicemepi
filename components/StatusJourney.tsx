"use client";

import type { TicketStatus } from "@/types/domain";
import { IconCheckCircle, IconClock, IconInbox, IconX } from "@/components/icons";

interface Stage {
  key: string;
  label: string;
  icon: (props: { className?: string }) => JSX.Element;
  message: string;
}

const STAGES: Stage[] = [
  {
    key: "recebido",
    label: "Recebido",
    icon: IconInbox,
    message: "Recebemos sua solicitação! Em breve um técnico vai começar a atender.",
  },
  {
    key: "atendimento",
    label: "Em atendimento",
    icon: IconClock,
    message: "Um técnico está cuidando do seu chamado agora.",
  },
  {
    key: "resolvido",
    label: "Resolvido",
    icon: IconCheckCircle,
    message: "Marcamos como resolvido! Se ainda não for isso, é só nos avisar.",
  },
  {
    key: "finalizado",
    label: "Finalizado",
    icon: IconCheckCircle,
    message: "Chamado finalizado pela equipe de TI. Obrigado por avisar a gente!",
  },
];

// Mapeia os status internos do sistema para o índice da etapa "visível ao
// público" — mantemos a máquina de estados real (seção 3 da especificação)
// escondida, mostrando uma jornada simplificada e amigável.
function stageIndexFor(status: TicketStatus): number {
  switch (status) {
    case "NOVO":
      return 0;
    case "EM_ATENDIMENTO":
    case "AGUARDANDO_USUARIO":
      return 1;
    case "RESOLVIDO":
      return 2;
    case "FECHADO":
      return 3;
    default:
      return 0;
  }
}

export function StatusJourney({ status }: { status: TicketStatus }) {
  if (status === "CANCELADO") {
    return (
      <div className="card text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-dangerSoft text-danger">
          <IconX className="h-5 w-5" />
        </div>
        <p className="font-medium text-ink">Este chamado foi cancelado pela equipe de TI</p>
        <p className="mt-1 text-sm text-muted">
          Se precisar de ajuda, envie uma mensagem abaixo ou abra um novo chamado.
        </p>
      </div>
    );
  }

  const currentIndex = stageIndexFor(status);

  return (
    <div>
      <ol className="flex items-start">
        {STAGES.map((stage, i) => {
          const done = i < currentIndex;
          const current = i === currentIndex;
          const Icon = stage.icon;
          return (
            <li key={stage.key} className="flex flex-1 flex-col items-center text-center">
              <div className="flex w-full items-center">
                {i > 0 && (
                  <div className={`h-0.5 flex-1 ${i <= currentIndex ? "bg-brand-500" : "bg-line"}`} />
                )}
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 ${
                    done
                      ? "border-brand-600 bg-brand-600 text-white"
                      : current
                      ? "border-brand-600 bg-white text-brand-700 ring-4 ring-brand-100"
                      : "border-line bg-white text-lineStrong"
                  }`}
                >
                  {done ? <IconCheckCircle className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                </div>
                {i < STAGES.length - 1 && (
                  <div className={`h-0.5 flex-1 ${i < currentIndex ? "bg-brand-500" : "bg-line"}`} />
                )}
              </div>
              <p
                className={`mt-2 text-xs font-medium ${
                  current || done ? "text-ink" : "text-muted"
                }`}
              >
                {stage.label}
              </p>
            </li>
          );
        })}
      </ol>

      <div className="mt-6 rounded-md border border-brand-100 bg-brand-50 p-4 text-center">
        <p className="text-sm text-ink">{STAGES[currentIndex].message}</p>
        {status === "RESOLVIDO" && (
          <p className="mt-2 text-sm text-muted">
            A solução foi aplicada. Se o problema continuar, envie uma mensagem para a equipe de TI.
          </p>
        )}
        {status === "AGUARDANDO_USUARIO" && (
          <p className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-sm font-medium text-warn">
            <IconClock className="h-4 w-4" />
            Precisamos de uma resposta sua para continuar — a equipe de TI deve ter tentado falar
            com você pelo contato informado.
          </p>
        )}
      </div>
    </div>
  );
}
