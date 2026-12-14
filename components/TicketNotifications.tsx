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
const TICKET_AUDIO_VOLUME = 0.25;

const OpenTicketsContext = createContext(0);
const TicketSoundContext = createContext({ enabled: false, ready: false, toggle: () => {}, test: () => {} });

const SOUND_ENABLED_KEY = "service-mepi-ticket-sound-enabled";

/** Quantidade de chamados abertos visíveis para o usuário logado. */
export function useOpenTicketsCount() {
  return useContext(OpenTicketsContext);
}

/** Preferência de aviso sonoro para a fila de chamados. */
export function useTicketSound() {
  return useContext(TicketSoundContext);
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
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [soundReady, setSoundReady] = useState(false);
  const pathname = usePathname();
  // Uma instância só para o provider inteiro: o cliente guarda a sessão e é ele
  // que mantém o WebSocket do Realtime.
  const supabase = useMemo(() => createClient(), []);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ticketAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const seenTicketIdsRef = useRef(new Set<string>());
  const ticketBaselineLoadedRef = useRef(false);

  useEffect(() => {
    setSoundEnabled(window.localStorage.getItem(SOUND_ENABLED_KEY) === "true");
  }, []);

  const getTicketAudio = useCallback(() => {
    const audio = ticketAudioRef.current ?? new Audio("/sounds/novo-chamado.ogg?v=20261214-2");
    if (!ticketAudioRef.current) {
      // Troca a URL para evitar que o navegador reutilize um recurso de áudio
      // antigo que tenha ficado em cache.
      ticketAudioRef.current = audio;
      audio.preload = "auto";
      audio.volume = TICKET_AUDIO_VOLUME;

      // Aplica o ganho no fluxo de áudio decodificado. Isso evita depender do
      // volume do elemento de mídia, que alguns navegadores/dispositivos ignoram.
      try {
        const context = new window.AudioContext();
        const gain = context.createGain();
        gain.gain.value = TICKET_AUDIO_VOLUME;
        context.createMediaElementSource(audio).connect(gain);
        gain.connect(context.destination);
        audioContextRef.current = context;
        audio.volume = 1;
      } catch {
        // Mantém a atenuação pelo volume do elemento em navegadores sem Web Audio.
      }
    }
    return audio;
  }, []);

  const playTicketSound = useCallback(async () => {
    const audio = getTicketAudio();
    const resumeAudio =
      audioContextRef.current && audioContextRef.current.state !== "running"
        ? audioContextRef.current.resume()
        : Promise.resolve();
    audio.currentTime = 0;
    // Inicia a mídia no mesmo gesto do clique para satisfazer o bloqueio de
    // autoplay; o contexto retoma em paralelo antes de o áudio ser ouvido.
    await Promise.all([resumeAudio, audio.play()]);
  }, [getTicketAudio]);

  const testSound = useCallback(() => {
    void playTicketSound().then(() => setSoundReady(true)).catch(() => setSoundReady(false));
  }, [playTicketSound]);

  const toggleSound = useCallback(() => {

    // Após recarregar, a preferência pode estar salva, mas o navegador exige
    // um novo gesto para liberar o áudio nessa aba.
    if (soundEnabled && !soundReady) {
      testSound();
      return;
    }
    const nextEnabled = !soundEnabled;
    if (nextEnabled) {
      testSound();
    }
    window.localStorage.setItem(SOUND_ENABLED_KEY, String(nextEnabled));
    setSoundEnabled(nextEnabled);
  }, [soundEnabled, soundReady, testSound]);

  const playNewTicketSound = useCallback(() => {
    if (!soundEnabled) return;
    void playTicketSound().catch(() => {
      // O navegador pode suspender o áudio; o próximo chamado tentará de novo.
    });
  }, [soundEnabled, playTicketSound]);

  const notifyNewTicket = useCallback((ticketId: string) => {
    if (seenTicketIdsRef.current.has(ticketId)) return;
    seenTicketIdsRef.current.add(ticketId);
    // Mantém a memória limitada caso a aba fique aberta por muito tempo.
    if (seenTicketIdsRef.current.size > 500) {
      const oldestId = seenTicketIdsRef.current.values().next().value;
      if (oldestId) seenTicketIdsRef.current.delete(oldestId);
    }
    playNewTicketSound();
  }, [playNewTicketSound]);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/tickets/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { count?: number; recentTicketIds?: string[] };
      setCount(typeof data.count === "number" ? data.count : 0);
      const recentIds = data.recentTicketIds ?? [];
      if (!ticketBaselineLoadedRef.current) {
        recentIds.forEach((ticketId) => seenTicketIdsRef.current.add(ticketId));
        ticketBaselineLoadedRef.current = true;
      } else {
        recentIds.forEach(notifyNewTicket);
      }
    } catch {
      // Rede instável: mantém o último valor e tenta de novo no próximo ciclo.
    }
  }, [notifyNewTicket]);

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
        .on("postgres_changes", { event: "*", schema: "public", table: "tickets" }, (payload) => {
          scheduleRefresh();
          if (payload.eventType === "INSERT") {
            const ticketId = (payload.new as { id?: string }).id;
            if (ticketId) notifyNewTicket(ticketId);
          }
        })
        .subscribe();
    }

    subscribe();

    return () => {
      stopped = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [supabase, scheduleRefresh, notifyNewTicket]);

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

  return (
    <OpenTicketsContext.Provider value={count}>
      <TicketSoundContext.Provider value={{ enabled: soundEnabled, ready: soundReady, toggle: toggleSound, test: testSound }}>
        {children}
      </TicketSoundContext.Provider>
    </OpenTicketsContext.Provider>
  );
}

/** Rótulo curto do contador — evita estourar a largura do chip em filas grandes. */
export function formatTicketCount(count: number) {
  return count > 99 ? "99+" : String(count);
}
