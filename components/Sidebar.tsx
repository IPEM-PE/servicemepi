"use client";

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

export function Sidebar({
  roles,
  fullName,
}: {
  roles: RoleName[];
  fullName: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const visibleItems = ITEMS.filter((item) => !item.roles || item.roles.some((r) => roles.includes(r)));

  return (
    <aside className="flex h-screen w-60 flex-col justify-between border-r border-line bg-white px-4 py-6">
      <div>
        <p className="mb-8 px-2 font-display text-lg tracking-tight text-ink">
          Service MEPI
        </p>
        <nav className="space-y-1">
          {visibleItems.map((item) => {
            const isTicketsHome = item.href === "/tickets";
            const active = isTicketsHome
              ? pathname === "/tickets" ||
                (pathname.startsWith("/tickets/") && !pathname.startsWith("/tickets/concluidos"))
              : pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`block rounded-sm px-3 py-2 text-sm font-medium ${
                  active ? "bg-accentSoft text-accent" : "text-ink hover:bg-paper"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-line pt-4">
        <p className="truncate px-2 text-sm font-medium text-ink">{fullName}</p>
        <p className="px-2 text-xs text-low">{roles.join(", ") || "sem papel"}</p>
        <button onClick={handleLogout} className="btn-secondary mt-3 w-full">
          Sair
        </button>
      </div>
    </aside>
  );
}
