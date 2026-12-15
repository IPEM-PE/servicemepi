"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

interface HealthStatus {
  supabase: boolean;
}

interface ServiceHealthContextValue {
  status: HealthStatus | null;
  healthEndpointUnavailable: boolean;
  checkedAt: Date | null;
}

const ServiceHealthContext = createContext<ServiceHealthContextValue | null>(null);

const POLL_INTERVAL_MS = 30_000;
const REQUEST_TIMEOUT_MS = 7_000;
const REQUESTER_PATHS = ["/solicitar", "/acompanhar"];

function isRequesterPage(pathname: string) {
  return REQUESTER_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function ServiceHealthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<HealthStatus | null>(null);
  const [healthEndpointUnavailable, setHealthEndpointUnavailable] = useState(false);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);

  useEffect(() => {
    let active = true;

    async function checkHealth() {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      try {
        const response = await fetch("/api/health", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Health check failed");
        const result = (await response.json()) as HealthStatus;
        if (active) {
          setStatus(result);
          setHealthEndpointUnavailable(false);
          setCheckedAt(new Date());
        }
      } catch {
        if (active) {
          setHealthEndpointUnavailable(true);
          setCheckedAt(new Date());
        }
      } finally {
        window.clearTimeout(timeout);
      }
    }

    void checkHealth();
    const interval = window.setInterval(() => void checkHealth(), POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  return (
    <ServiceHealthContext.Provider value={{ status, healthEndpointUnavailable, checkedAt }}>
      {children}
    </ServiceHealthContext.Provider>
  );
}

export function useServiceHealth() {
  const value = useContext(ServiceHealthContext);
  if (!value) throw new Error("useServiceHealth precisa estar dentro de ServiceHealthProvider.");
  return value;
}

export function ServiceHealthMonitor() {
  const pathname = usePathname() ?? "/";
  const { status, healthEndpointUnavailable } = useServiceHealth();

  if (!status && !healthEndpointUnavailable) return null;

  const requesterPage = isRequesterPage(pathname);
  const maintenance = healthEndpointUnavailable || status?.supabase === false;
  if (!maintenance) return null;

  if (requesterPage) {
    return (
      <div className="fixed inset-0 z-[100] flex min-h-[100svh] items-center justify-center bg-paper px-5 py-8">
        <div role="alert" className="card w-full max-w-md text-center shadow-pop">
          <h1 className="font-display text-xl font-semibold text-ink">Estamos em manutenção. Volte mais tarde.</h1>
        </div>
      </div>
    );
  }

  const message = status?.supabase === false
    ? "Supabase indisponível — o banco de dados não respondeu."
    : "Não foi possível verificar a conexão com o Supabase.";

  return (
    <div
      role="alert"
      className="fixed inset-x-3 top-3 z-[100] mx-auto flex max-w-3xl flex-col gap-1 rounded-md border border-critical/30 bg-white px-4 py-3 text-sm text-critical shadow-pop sm:inset-x-5 sm:px-5"
    >
      <p>{message}</p>
    </div>
  );
}
