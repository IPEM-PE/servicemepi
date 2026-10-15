"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { getPollIntervalMs } from "@/lib/pollInterval";

const BASE_TITLE = "Service MEPI";

const OpenTicketsContext = createContext(0);

/** Quantidade de chamados abertos visíveis para o usuário logado. */
export function useOpenTicketsCount() {
  return useContext(OpenTicketsContext);
}

/**
 * Mantém o título da aba e a navegação sincronizados com a fila de chamados,
 * no estilo do contador de não lidos do Gmail. A atualização é feita sozinha
 * por polling no mesmo ritmo da lista de chamados (8s no expediente, 1x por
 * hora fora dele), pausando quando a aba não está visível.
 */
export function TicketNotificationsProvider({ children }: { children: React.ReactNode }) {
  const [count, setCount] = useState(0);
  const pathname = usePathname();

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/tickets/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { count?: number };
      setCount(typeof data.count === "number" ? data.count : 0);
    } catch {
      // Rede instável: mantém o último valor e tenta de novo no próximo ciclo.
    }
  }, []);

  // Ao trocar de tela o contador não espera o próximo ciclo: quem resolve um
  // chamado e volta para a lista deve ver o número cair na hora.
  useEffect(() => {
    refresh();
  }, [pathname, refresh]);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;

    function scheduleNext() {
      if (stopped) return;
      timeoutId = setTimeout(async () => {
        await refresh();
        scheduleNext();
      }, getPollIntervalMs());
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        stopped = false;
        refresh();
        scheduleNext();
      } else {
        stopped = true;
        if (timeoutId) clearTimeout(timeoutId);
      }
    }

    if (document.visibilityState === "visible") scheduleNext();
    window.addEventListener("focus", handleVisibility);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      stopped = true;
      if (timeoutId) clearTimeout(timeoutId);
      window.removeEventListener("focus", handleVisibility);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [refresh]);

  useEffect(() => {
    document.title = count > 0 ? `${BASE_TITLE} (${count})` : BASE_TITLE;
  }, [count]);

  // Fora da área logada (login, formulário público) o título volta ao padrão.
  useEffect(
    () => () => {
      document.title = BASE_TITLE;
    },
    []
  );

  return <OpenTicketsContext.Provider value={count}>{children}</OpenTicketsContext.Provider>;
}

/** Rótulo curto do contador — evita estourar a largura do chip em filas grandes. */
export function formatTicketCount(count: number) {
  return count > 99 ? "99+" : String(count);
}
