import { createClient } from "@/lib/supabase/server";

export default async function AuditPage() {
  const supabase = createClient();

  const [historyRes, adminLogRes] = await Promise.all([
    supabase
      .from("ticket_history")
      .select("*, tickets(protocol), profiles(full_name)")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("admin_audit_log")
      .select("*, profiles(full_name)")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <h1 className="mb-4 font-display text-2xl text-ink">Auditoria</h1>

        <h2 className="mb-2 text-sm font-semibold text-ink">Histórico de chamados</h2>
        <div className="card overflow-x-auto !p-0">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-line bg-paper text-left text-xs uppercase text-low">
              <tr>
                <th className="px-4 py-2">Protocolo</th>
                <th className="px-4 py-2">Ação</th>
                <th className="px-4 py-2">De</th>
                <th className="px-4 py-2">Para</th>
                <th className="px-4 py-2">Autor</th>
                <th className="px-4 py-2">Quando</th>
              </tr>
            </thead>
            <tbody>
              {(historyRes.data ?? []).map((h: any) => (
                <tr key={h.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-2 font-mono text-xs">{h.tickets?.protocol}</td>
                  <td className="px-4 py-2">{h.action}</td>
                  <td className="px-4 py-2 text-low">{h.from_value ?? "-"}</td>
                  <td className="px-4 py-2 text-low">{h.to_value ?? "-"}</td>
                  <td className="px-4 py-2 text-low">{h.profiles?.full_name ?? "Sistema"}</td>
                  <td className="px-4 py-2 text-low">{new Date(h.created_at).toLocaleString("pt-BR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h2 className="mb-2 text-sm font-semibold text-ink">Ações administrativas</h2>
        <div className="card overflow-x-auto !p-0">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-line bg-paper text-left text-xs uppercase text-low">
              <tr>
                <th className="px-4 py-2">Ação</th>
                <th className="px-4 py-2">Entidade</th>
                <th className="px-4 py-2">Autor</th>
                <th className="px-4 py-2">Quando</th>
              </tr>
            </thead>
            <tbody>
              {(adminLogRes.data ?? []).map((a: any) => (
                <tr key={a.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-2">{a.action}</td>
                  <td className="px-4 py-2 text-low">{a.entity}</td>
                  <td className="px-4 py-2 text-low">{a.profiles?.full_name ?? "-"}</td>
                  <td className="px-4 py-2 text-low">{new Date(a.created_at).toLocaleString("pt-BR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
