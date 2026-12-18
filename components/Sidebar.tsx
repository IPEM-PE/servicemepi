"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  formatTicketCount,
  useOpenTicketsCount,
  useTicketSound,
} from "@/components/TicketNotifications";
import { ROLE_LABELS, type RoleName } from "@/types/domain";
import {
  IconBuilding,
  IconCheckCircle,
  IconGrid,
  IconHistory,
  IconInbox,
  IconLogout,
  IconMenu,
  IconPlus,
  IconTag,
  IconUsers,
  IconX,
  IconClock,
  IconAlert,
} from "@/components/icons";

interface NavItem {
  href: string;
  label: string;
  icon: (props: { className?: string }) => JSX.Element;
  roles?: RoleName[];
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Atendimento",
    items: [
      { href: "/dashboard", label: "Painel", icon: IconGrid },
      { href: "/tickets", label: "Chamados", icon: IconInbox },
      { href: "/tickets/concluidos", label: "Encerrados", icon: IconCheckCircle },
      { href: "/service-notices", label: "Avisos de serviços", icon: IconAlert, roles: ["technician", "admin"] },
    ],
  },
  {
    label: "Administração",
    items: [
      { href: "/categories", label: "Categorias", icon: IconTag, roles: ["admin"] },
      { href: "/departments", label: "Setores", icon: IconBuilding, roles: ["admin"] },
      { href: "/users", label: "Usuários", icon: IconUsers, roles: ["admin"] },
      { href: "/sla", label: "SLA", icon: IconClock, roles: ["admin"] },
      { href: "/audit", label: "Auditoria", icon: IconHistory, roles: ["admin"] },
    ],
  },
];

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

// Contador de chamados abertos no estilo "não lidos" do Gmail: só aparece
// quando há fila e é abreviado em 99+ para não esticar a navegação.
function TicketCountBadge({ count, className = "" }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span className={`nav-count ${className}`} title={`${count} chamados abertos`}>
      <span aria-hidden="true">{formatTicketCount(count)}</span>
      <span className="sr-only">{count} chamados abertos</span>
    </span>
  );
}

function BrandMark() {
  return (
    <img
      src="/logos/logo_02.svg"
      alt="Service MEPI"
      className="h-20 w-20 shrink-0 rounded-md bg-white object-contain p-1 shadow-rail"
    />
  );
}

export function Sidebar({ roles, fullName }: { roles: RoleName[]; fullName: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const [open, setOpen] = useState(false);
  const openTickets = useOpenTicketsCount();
  const { enabled: ticketSoundEnabled, ready: ticketSoundReady, toggle: toggleTicketSound, test: testTicketSound } = useTicketSound();

  // Fecha a gaveta do celular automaticamente ao navegar para outra tela.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const isStaffOnly = (item: NavItem) => !item.roles || item.roles.some((r) => roles.includes(r));

  function isActive(item: NavItem) {
    if (item.href === "/tickets") {
      return (
        pathname === "/tickets" ||
        (pathname.startsWith("/tickets/") && !pathname.startsWith("/tickets/concluidos"))
      );
    }
    return pathname === item.href || pathname.startsWith(item.href + "/");
  }

  const navContent = (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto scroll-thin">
        <div className="flex items-center gap-3 px-2 pb-6">
          <BrandMark />
          <div className="min-w-0">
            <p className="truncate font-display text-[15px] font-semibold tracking-tight text-white">
              Service MEPI
            </p>
            <p className="truncate text-2xs text-brand-200/80">Service Desk · TI</p>
          </div>
        </div>

        <nav aria-label="Navegação principal">
          <div className="mb-5 grid grid-cols-1 gap-2">
            <Link
              href="/tickets/new"
              aria-current={pathname === "/tickets/new" ? "page" : undefined}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-sm bg-brand-600 px-3 py-2.5 text-center text-sm font-semibold leading-5 text-white shadow-card transition-colors hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-200"
            >
              <IconPlus className="h-[18px] w-[18px] shrink-0" />
              <span>Abrir chamado</span>
            </Link>
            {ticketSoundEnabled && ticketSoundReady ? (
              <button
                type="button"
                onClick={testTicketSound}
                aria-label="Testar o som de chegada de chamado"
                className="min-h-11 w-full whitespace-normal rounded-sm border border-white/20 bg-white/5 px-3 py-2 text-center text-sm font-medium leading-5 text-brand-50 transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-200"
              >
                Testar som
              </button>
            ) : null}
            <button
              type="button"
              onClick={toggleTicketSound}
              aria-pressed={ticketSoundEnabled}
              title={
                ticketSoundEnabled && !ticketSoundReady
                  ? "Clique para liberar o áudio neste navegador"
                  : ticketSoundEnabled
                    ? "Desativar aviso sonoro"
                    : "Ativar aviso sonoro para novos chamados"
              }
              className="min-h-11 w-full whitespace-normal rounded-sm border border-white/20 px-3 py-2 text-center text-sm font-medium leading-5 text-brand-50 transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-200"
            >
              {ticketSoundEnabled && !ticketSoundReady
                ? "Liberar aviso sonoro"
                : ticketSoundEnabled
                  ? "Desativar aviso sonoro"
                  : "Ativar aviso sonoro"}
            </button>
          </div>
          {NAV_GROUPS.map((group) => {
            const items = group.items.filter(isStaffOnly);
            if (items.length === 0) return null;
            return (
              <div key={group.label}>
                <p className="nav-group">{group.label}</p>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const active = isActive(item);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`nav-item ${active ? "nav-item-active" : ""}`}
                      >
                        <Icon
                          className={`shrink-0 ${item.href === "/dashboard" ? "h-5 w-5" : "h-[18px] w-[18px]"}`}
                        />
                        <span className="truncate">{item.label}</span>
                        {item.href === "/tickets" ? (
                          <TicketCountBadge count={openTickets} className="ml-auto" />
                        ) : null}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
      </div>

      <div className="mt-4 shrink-0 border-t border-white/10 pt-4">
        <div className="flex items-center gap-3 px-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-semibold text-white">
            {initials(fullName)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">{fullName}</p>
            <p className="truncate text-2xs text-brand-200/80">
              {roles.map((role) => ROLE_LABELS[role] ?? role).join(", ") || "sem papel"}
            </p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-sm border border-white/15 px-3 py-2 text-sm font-medium text-brand-100 transition-colors hover:bg-white/10 hover:text-white"
        >
          <IconLogout className="h-4 w-4" />
          Sair
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Barra superior — só no celular/tablet estreito */}
      <div className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-white/10 bg-brand-950 px-4 py-3 md:hidden">
        <div className="flex items-center gap-2.5">
          <BrandMark />
          <div className="flex items-center gap-2">
            <p className="font-display text-[15px] font-semibold tracking-tight text-white">Service MEPI</p>
            <TicketCountBadge count={openTickets} />
          </div>
        </div>
        <button
          onClick={() => setOpen(true)}
          aria-label="Abrir menu"
          className="rounded-sm border border-white/15 p-2 text-brand-100 transition-colors hover:bg-white/10 hover:text-white"
        >
          <IconMenu />
        </button>
      </div>

      {/* Fundo escurecido atrás da gaveta, no celular */}
      {open && (
        <div
          className="no-print fixed inset-0 z-40 bg-brand-950/50 md:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar: fixa/estática no desktop; gaveta deslizante no celular */}
      <aside
        className={`no-print fixed inset-y-0 right-0 left-auto z-50 flex h-dvh w-72 max-w-[calc(100vw-1rem)] transform flex-col justify-between overflow-hidden bg-brand-950 px-4 py-6 transition-transform duration-200 ease-out md:sticky md:top-0 md:right-auto md:left-auto md:z-auto md:h-screen md:max-w-none md:translate-x-0 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
        aria-label="Menu lateral"
      >
        {open ? (
          <button
            onClick={() => setOpen(false)}
            aria-label="Fechar menu"
            className="absolute right-3 top-4 rounded-sm p-1.5 text-brand-100 hover:bg-white/10 hover:text-white md:hidden"
          >
            <IconX />
          </button>
        ) : null}
        {navContent}
      </aside>
    </>
  );
}
