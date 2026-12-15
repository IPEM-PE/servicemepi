import Link from "next/link";
import type { ReactNode } from "react";

export interface TabItem {
  href: string;
  label: string;
  active?: boolean;
  count?: number;
}

export function Tabs({ items, children }: { items: TabItem[]; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line">
      <nav className="flex min-w-0 max-w-full items-center gap-1 overflow-x-auto scroll-thin" aria-label="Seções">
        {items.map((item) =>
          item.active ? (
            <span key={item.href} className="tab tab-active" aria-current="page">
              {item.label}
              <CountBadge value={item.count} active />
            </span>
          ) : (
            <Link key={item.href} href={item.href} className="tab">
              {item.label}
              <CountBadge value={item.count} />
            </Link>
          )
        )}
      </nav>
      {children ? <div className="flex items-center gap-2 pb-2">{children}</div> : null}
    </div>
  );
}

function CountBadge({ value, active }: { value?: number; active?: boolean }) {
  if (value === undefined) return null;
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-2xs font-semibold ${
        active ? "bg-brand-100 text-brand-700" : "bg-lowSoft text-muted"
      }`}
    >
      {value}
    </span>
  );
}
