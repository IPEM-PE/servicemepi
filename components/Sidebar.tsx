"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { RoleName } from "@/types/domain";

interface NavItem {
  href: string;
  label: string;
  roles?: RoleName[];
}

const ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Painel" },
  { href: "/tickets", label: "Chamados" },
  { href: "/tickets/concluidos", label: "Concluídos" },
  { href: "/categories", label: "Categorias", roles: ["admin"] },
  { href: "/departments", label: "Setores", roles: ["admin"] },
  { href: "/users", label: "Usuários", roles: ["admin"] },
  { href: "/sla", label: "SLA", roles: ["admin"] },
  { href: "/audit", label: "Auditoria", roles: ["admin"] },
];

export function Sidebar({ roles, fullName }: { roles: RoleName[]; fullName: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const [open, setOpen] = useState(false);

  // Fecha a gaveta do celular automaticamente ao navegar para outra tela.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const visibleItems = ITEMS.filter((item) => !item.roles || item.roles.some((r) => roles.includes(r)));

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
      <div>
        <p className="mb-8 px-2 font-display text-lg tracking-tight text-ink">Service MEPI</p>
        <nav className="space-y-1">
          {visibleItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`block rounded-sm px-3 py-2 text-sm font-medium ${
                isActive(item) ? "bg-accentSoft text-accent" : "text-ink hover:bg-paper"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="border-t border-line pt-4">
        <p className="truncate px-2 text-sm font-medium text-ink">{fullName}</p>
        <p className="px-2 text-xs text-low">{roles.join(", ") || "sem papel"}</p>
        <button onClick={handleLogout} className="btn-secondary mt-3 w-full">
          Sair
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Barra superior — só no celular/tablet estreito */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-white px-4 py-3 md:hidden">
        <p className="font-display text-lg tracking-tight text-ink">Service MEPI</p>
        <button
          onClick={() => setOpen(true)}
          aria-label="Abrir menu"
          className="rounded-sm border border-line p-2 text-ink"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {/* Fundo escurecido atrás da gaveta, no celular */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/30 md:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar: fixa/estática no desktop; gaveta deslizante no celular */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-64 max-w-[80vw] transform flex-col justify-between border-r border-line bg-white px-4 py-6 transition-transform duration-200 ease-out md:static md:z-auto md:w-60 md:max-w-none md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {navContent}
      </aside>
    </>
  );
}
