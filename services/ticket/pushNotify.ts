import { createClient } from "@supabase/supabase-js";

type TicketLite = {
  id: string;
  title: string;
  protocol?: string | null;
  priority?: string | null;
  assigned_to?: string | null;
};

function admin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function staffUserIds(supabase: NonNullable<ReturnType<typeof admin>>): Promise<string[]> {
  const { data } = await supabase.from("user_roles").select("user_id, roles(name)");
  const ids = new Set<string>();
  for (const row of data ?? []) {
    const name = (row as { roles?: { name?: string } | { name?: string }[] }).roles;
    const roleName = Array.isArray(name) ? name[0]?.name : name?.name;
    if (roleName === "technician" || roleName === "admin") ids.add(row.user_id);
  }
  return [...ids];
}

async function sendFcm(tokens: string[], ticket: TicketLite, title: string, body: string) {
  const key = process.env.FCM_SERVER_KEY;
  if (!key || tokens.length === 0) return 0;
  const critical = ticket.priority === "CRITICA";
  let sent = 0;
  for (const token of tokens) {
    try {
      const res = await fetch("https://fcm.googleapis.com/fcm/send", {
        method: "POST",
        headers: {
          Authorization: `key=${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          to: token,
          priority: "high",
          notification: { title, body, sound: "default" },
          data: {
            ticket_id: ticket.id,
            priority: critical ? "critical" : String(ticket.priority ?? ""),
          },
        }),
      });
      if (res.ok) sent += 1;
    } catch {
      /* não bloqueia o chamado */
    }
  }
  return sent;
}

export async function notifyTicketEvent(
  ticket: TicketLite,
  kind: "created" | "assigned" | "status"
) {
  const supabase = admin();
  if (!supabase) return;

  const targets = ticket.assigned_to
    ? [ticket.assigned_to]
    : await staffUserIds(supabase);
  if (targets.length === 0) return;

  const title =
    kind === "assigned"
      ? `Chamado atribuído a você`
      : kind === "status"
        ? `Chamado atualizado`
        : `Novo chamado`;
  const body = [ticket.protocol, ticket.title].filter(Boolean).join(" — ") || ticket.title;

  const rows = targets.map((user_id) => ({
    user_id,
    ticket_id: ticket.id,
    channel: "web",
    type: kind === "created" ? "ticket_created" : kind === "assigned" ? "ticket_assigned" : "ticket_updated",
    payload: { title, body, priority: ticket.priority },
  }));
  await supabase.from("notifications").insert(rows);

  const { data: devices } = await supabase.from("device_tokens").select("token, user_id").in("user_id", targets);
  const tokens = (devices ?? []).map((d) => d.token).filter(Boolean);
  await sendFcm(tokens, ticket, title, body);
}
