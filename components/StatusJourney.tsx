"use client";

import type { TicketStatus } from "@/types/domain";

interface Stage {
  key: string;
  emoji: string;
  label: string;
  message: string;
}

const STAGES: Stage[] = [
  {
    key: "recebido",
    emoji: "📥",
    label: "Recebido",
    message: "Recebemos sua solicitação! Em breve um técnico vai começar a atender.",
  },
  {
    key: "atendimento",
    emoji: "🛠️",
    label: "Em atendimento",
    message: "Um técnico está cuidando do seu chamado agora.",
  },
  {
    key: "resolvido",
    emoji: "✅",
    label: "Resolvido",
    message: "Marcamos como resolvido! Se ainda não for isso, é só nos avisar.",
  },
  {
    key: "finalizado",
    emoji: "🎉",
    label: "Finalizado",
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
      <div className="rounded-md border border-line bg-paper p-5 text-center">
        <p className="text-2xl">🚫</p>
        <p className="mt-2 font-medium text-ink">Este chamado foi cancelado pela equipe de TI</p>
        <p className="mt-1 text-sm text-low">
          Se precisar de ajuda, envie uma mensagem abaixo ou abra um novo chamado.
        </p>
      </div>
    );
  }

  const currentIndex = stageIndexFor(status);

  return (
    <div>
      <div className="flex items-start justify-between">
        {STAGES.map((stage, i) => {
          const done = i < currentIndex;
          const current = i === currentIndex;
          return (
            <div key={stage.key} className="flex flex-1 flex-col items-center text-center">
              <div className="flex w-full items-center">
                {i > 0 && (
                  <div className={`h-0.5 flex-1 ${i <= currentIndex ? "bg-accent" : "bg-line"}`} />
                )}
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-lg ${
                    done
                      ? "border-accent bg-accent text-white"
                      : current
                      ? "border-accent bg-accentSoft"
                      : "border-line bg-white grayscale opacity-50"
                  }`}
                >
                  {done ? "✓" : stage.emoji}
                </div>
                {i < STAGES.length - 1 && (
                  <div className={`h-0.5 flex-1 ${i < currentIndex ? "bg-accent" : "bg-line"}`} />
                )}
              </div>
              <p
                className={`mt-2 text-xs font-medium ${
                  current || done ? "text-ink" : "text-low"
                }`}
              >
                {stage.label}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-6 rounded-md border border-accentSoft bg-accentSoft/40 p-4 text-center">
        <p className="text-sm text-ink">{STAGES[currentIndex].message}</p>
        {status === "RESOLVIDO" && (
          <p className="mt-2 text-sm text-low">
            A solução foi aplicada. Se o problema continuar, envie uma mensagem para a equipe de TI.
          </p>
        )}
        {status === "AGUARDANDO_USUARIO" && (
          <p className="mt-2 text-sm font-medium text-high">
            ⏳ Precisamos de uma resposta sua para continuar — a equipe de TI deve ter tentado
            falar com você pelo contato informado.
          </p>
        )}
      </div>
    </div>
  );
}
