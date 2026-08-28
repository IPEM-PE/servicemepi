import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Sidebar } from "@/components/Sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="flex">
      <Sidebar roles={user.roles} fullName={user.profile?.full_name ?? user.authUser.email ?? ""} />
      <main className="min-h-screen flex-1 bg-paper px-8 py-8">{children}</main>
    </div>
  );
}
