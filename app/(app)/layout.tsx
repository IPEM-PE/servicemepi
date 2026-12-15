import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Sidebar } from "@/components/Sidebar";
import { TicketNotificationsProvider } from "@/components/TicketNotifications";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <TicketNotificationsProvider>
      <div className="app-shell flex min-h-screen flex-col bg-canvas md:flex-row">
        <Sidebar roles={user.roles} fullName={user.profile?.full_name ?? user.authUser.email ?? ""} />
        <main className="app-main min-w-0 flex-1 overflow-x-hidden px-3 py-4 sm:px-4 sm:py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </TicketNotificationsProvider>
  );
}
