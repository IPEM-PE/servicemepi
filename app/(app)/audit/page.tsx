import { PageHeader } from "@/components/ui/PageHeader";
import { PdfPrintButton } from "@/components/PdfPrintButton";
import { createClient } from "@/lib/supabase/server";

const PAGE_SIZE = 500;

async function loadAllPages<T>(
  loadPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>
) {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await loadPage(from, from + PAGE_SIZE - 1);
    if (error) return { data: rows, error };
    const page = data ?? [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return { data: rows, error: null };
  }
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function valueOrDash(value: string | null | undefined) {
  return value ?? "—";
}

export default async function AuditPage() {
  const supabase = createClient();
  const [historyRes, adminLogRes] = await Promise.all([
    loadAllPages((from, to) =>
      supabase
        .from("ticket_history")
        .select("*, tickets(protocol), profiles(full_name)")
        .order("created_at", { ascending: false })
        .range(from, to)
    ),
    loadAllPages((from, to) =>
      supabase
        .from("admin_audit_log")
        .select("*, profiles(full_name)")
        .order("created_at", { ascending: false })
        .range(from, to)
    ),
  ]);

  const history = historyRes.data ?? [];
  const adminLogs = adminLogRes.data ?? [];
  const hasError = Boolean(historyRes.error || adminLogRes.error);

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="no-print">
        <PageHeader
          title="Auditoria"
          description="Histórico completo de alterações nos chamados e ações administrativas."
          actions={
            <PdfPrintButton
              filename={`auditoria-${new Date().toISOString().slice(0, 10)}`}
              disabled={hasError || (history.length === 0 && adminLogs.length === 0)}
            />
          }
        />
        <p className="-mt-3 mb-4 text-xs text-muted">
          O relatório inclui todos os registros. Na janela de impressão, escolha “Salvar como PDF”.
        </p>
        {hasError ? (
          <p role="alert" className="mb-4 rounded-sm border border-critical/20 bg-criticalSoft p-3 text-sm text-critical">
            Não foi possível carregar todos os logs; o PDF está desativado para evitar um relatório incompleto.
          </p>
        ) : null}
      </div>

      <div className="no-print space-y-8">
        <section className="card overflow-hidden !p-0">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
            <h2 className="text-base font-semibold text-ink">Histórico de chamados</h2>
            <span className="badge badge-neutral">{history.length} registros</span>
          </header>
          <div className="overflow-x-auto">
            <table className="min-w-[720px] text-sm">
              <thead>
                <tr>
                  <th>Protocolo</th>
                  <th>Ação</th>
                  <th>De</th>
                  <th>Para</th>
                  <th>Autor</th>
                  <th>Quando</th>
                </tr>
              </thead>
              <tbody>
                {history.map((entry: any) => (
                  <tr key={entry.id}>
                    <td className="whitespace-nowrap font-mono text-xs">{entry.tickets?.protocol ?? "—"}</td>
                    <td className="break-words">{entry.action}</td>
                    <td className="max-w-48 break-words text-muted">{valueOrDash(entry.from_value)}</td>
                    <td className="max-w-48 break-words text-muted">{valueOrDash(entry.to_value)}</td>
                    <td className="break-words text-muted">{entry.profiles?.full_name ?? "Sistema"}</td>
                    <td className="whitespace-nowrap text-muted">{formatDate(entry.created_at)}</td>
                  </tr>
                ))}
                {history.length === 0 ? (
                  <tr><td colSpan={6} className="py-8 text-center text-muted">Nenhuma alteração registrada.</td></tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card overflow-hidden !p-0">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
            <h2 className="text-base font-semibold text-ink">Ações administrativas</h2>
            <span className="badge badge-neutral">{adminLogs.length} registros</span>
          </header>
          <div className="overflow-x-auto">
            <table className="min-w-[640px] text-sm">
              <thead>
                <tr>
                  <th>Ação</th>
                  <th>Entidade</th>
                  <th>Autor</th>
                  <th>Quando</th>
                </tr>
              </thead>
              <tbody>
                {adminLogs.map((entry: any) => (
                  <tr key={entry.id}>
                    <td className="break-words">{entry.action}</td>
                    <td className="break-words text-muted">{entry.entity}</td>
                    <td className="break-words text-muted">{entry.profiles?.full_name ?? "—"}</td>
                    <td className="whitespace-nowrap text-muted">{formatDate(entry.created_at)}</td>
                  </tr>
                ))}
                {adminLogs.length === 0 ? (
                  <tr><td colSpan={4} className="py-8 text-center text-muted">Nenhuma ação administrativa registrada.</td></tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="print-only hidden pdf-report">
        <h1>Relatório completo de auditoria</h1>
        <p>Gerado em {formatDate(new Date().toISOString())}</p>

        <h2>Histórico de chamados — {history.length} registros</h2>
        {history.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>ID do registro</th>
                <th>ID do chamado</th>
                <th>Protocolo</th>
                <th>ID do autor</th>
                <th>Autor</th>
                <th>Ação</th>
                <th>De</th>
                <th>Para</th>
                <th>Data e hora</th>
              </tr>
            </thead>
            <tbody>
              {history.map((entry: any) => (
                <tr key={entry.id}>
                  <td>{entry.id}</td>
                  <td>{entry.ticket_id}</td>
                  <td>{entry.tickets?.protocol ?? "—"}</td>
                  <td>{entry.actor_id ?? "—"}</td>
                  <td>{entry.profiles?.full_name ?? "Sistema"}</td>
                  <td>{entry.action}</td>
                  <td>{valueOrDash(entry.from_value)}</td>
                  <td>{valueOrDash(entry.to_value)}</td>
                  <td>{formatDate(entry.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p>Nenhum registro.</p>}

        <h2>Ações administrativas — {adminLogs.length} registros</h2>
        {adminLogs.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>ID do registro</th>
                <th>ID do autor</th>
                <th>Autor</th>
                <th>Ação</th>
                <th>Entidade</th>
                <th>ID da entidade</th>
                <th>De</th>
                <th>Para</th>
                <th>Data e hora</th>
              </tr>
            </thead>
            <tbody>
              {adminLogs.map((entry: any) => (
                <tr key={entry.id}>
                  <td>{entry.id}</td>
                  <td>{entry.actor_id ?? "—"}</td>
                  <td>{entry.profiles?.full_name ?? "—"}</td>
                  <td>{entry.action}</td>
                  <td>{entry.entity}</td>
                  <td>{valueOrDash(entry.entity_id)}</td>
                  <td>{valueOrDash(entry.from_value)}</td>
                  <td>{valueOrDash(entry.to_value)}</td>
                  <td>{formatDate(entry.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p>Nenhum registro.</p>}
      </div>
    </div>
  );
}
