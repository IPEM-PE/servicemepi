import type { ReactNode } from "react";
import { IconInbox } from "@/components/icons";

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon ?? <IconInbox />}</div>
      <p className="text-sm font-medium text-ink">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-xs text-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

// Versão compacta, usada dentro de colunas do quadro.
export function EmptyColumnState({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-lineStrong bg-white/50 px-4 py-8 text-center">
      <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-md border border-dashed border-lineStrong text-brand-300">
        <IconInbox className="h-4 w-4" />
      </div>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}
