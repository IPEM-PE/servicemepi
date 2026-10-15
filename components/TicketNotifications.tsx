"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BACKGROUND_POLL_MS, getPollIntervalMs } from "@/lib/pollInterval";

const BASE_TITLE = "Service MEPI";

// Eventos do Realtime chegam em rajada (ex.: alteração em lote); agrupa para não
// disparar um fetch por linha alterada. Só o aviso é agrupado — o valor em si
// vem sempre do endpoint, que já aplica a RLS.
const REALTIME_DEBOUNCE_MS = 400;

const OpenTicketsContext = createContext(0);

/** Quantidade de chamados abertos visíveis para o usuário logado. */
export function useOpenTicketsCount() {
  return useContext(OpenTicketsContext);
}

/**
 * Mantém o título da aba e a navegação sincronizados com a fila de chamados,
 * no estilo do contador de não lidos do Gmail.
 *
 * A atualização normal vem por **push**: uma assinatura do Supabase Realtime
 * avisa quando qualquer chamado é criado ou muda de status, e o contador
 * reconfere o total. Isso funciona com a aba em segundo plano, que é onde o
 * polling sozinho falha — o navegador estrangula (e depois congela) timers de
 * aba oculta, então o título ficava congelado até o usuário clicar na aba.
 *
 * O polling continua como rede de segurança (socket caído, máquina que dormiu,
 * Realtime indisponível): 8s no expediente, 1h fora dele e 1min com a aba em
 * segundo plano. Foco/visibilidade e troca de tela também forçam uma consulta.
 */
export function TicketNotificationsProvider({ children }: { children: React.ReactNode }) {
  const [count, setCount] = useState(0);
  const pathname = usePathname();
  // Uma instância só para o provider inteiro: o cliente guarda a sessão e é ele
  // que mantém o WebSocket do Realtime.
  const supabase = useMemo(() => createClient(), []);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const scheduleRefresh = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(refresh, REALTIME_DEBOUNCE_MS);
  }, [refresh]);

  useEffect(
    () => () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    },
    []
  );

  // Push: qualquer mudança em `tickets` que o usuário possa ver vira um aviso.
  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let stopped = false;

    async function subscribe() {
      // O Realtime aplica a RLS por evento, então o canal precisa do token do
      // usuário: assinar antes de a sessão carregar deixaria o canal sem
      // autorização e nenhum evento chegaria.
      const { data } = await supabase.auth.getSession();
      if (stopped) return;
      const token = data.session?.access_token;
      if (token) supabase.realtime.setAuth(token);

      channel = supabase
        .channel("tickets-notifications")
        .on("postgres_changes", { event: "*", schema: "public", table: "tickets" }, scheduleRefresh)
        .subscribe();
    }

    subscribe();

    return () => {
      stopped = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [supabase, scheduleRefresh]);

  // Ao trocar de tela o contador não espera o próximo ciclo: quem resolve um
  // chamado e volta para a lista deve ver o número cair na hora.
  useEffect(() => {
    refresh();
  }, [pathname, refresh]);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    function scheduleNext() {
      if (cancelled) return;
      // Aba oculta continua consultando — senão o título congela quando o
      // usuário está em outra aba —, só que mais devagar.
      const delay =
        document.visibilityState === "visible" ? getPollIntervalMs() : BACKGROUND_POLL_MS;
      timeoutId = setTimeout(async () => {
        await refresh();
        scheduleNext();
      }, delay);
    }

    // Trocar de aba (ou voltar o foco) não espera o próximo ciclo: atualiza já
    // e reagenda no ritmo da nova visibilidade.
    function handleVisibility() {
      if (timeoutId) clearTimeout(timeoutId);
      refresh();
      scheduleNext();
    }

    scheduleNext();
    window.addEventListener("focus", handleVisibility);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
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
