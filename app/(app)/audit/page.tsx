import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { PdfPrintButton } from "@/components/PdfPrintButton";
import { createClient } from "@/lib/supabase/server";

const PAGE_SIZE = 500;

const HISTORY_ACTION_LABELS: Record<string, string> = {
  created: "Chamado criado",
  assigned: "Chamado atribuído",
  status_changed: "Status alterado",
  comment_added: "Comentário adicionado",
};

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

function formatAction(action: string) {
  return HISTORY_ACTION_LABELS[action] ?? action.replace(/_/g, " ");
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function valueOrDash(value: string | null | undefined) {
  return value ?? "—";
}

function Count({ value }: { value: number }) {
  return <span className="badge badge-neutral shrink-0">{value} registros</span>;
}

function EmptyState({ message }: { message: string }) {
  return <div className="empty mx-4 my-4 px-4 py-7 sm:mx-5">{message}</div>;
}

function LoadError() {
  return (
    <div className="m-4 rounded-sm border border-critical/20 bg-criticalSoft p-4 text-sm leading-5 text-critical sm:m-5">
      Não foi possível carregar estes registros. Atualize a página para tentar novamente.
    </div>
  );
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
        <section className="card overflow-hidden !p-0" aria-labelledby="ticket-history-heading">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
            <div className="min-w-0">
              <h2 id="ticket-history-heading" className="text-base font-semibold text-ink">
                Histórico de chamados
              </h2>
              <p className="mt-1 text-sm text-muted">Ações realizadas nos chamados.</p>
            </div>
            <Count value={history.length} />
          </header>

          {historyRes.error ? (
            <LoadError />
          ) : history.length === 0 ? (
            <EmptyState message="Ainda não há movimentações de chamados para exibir." />
          ) : (
            <>
              <div className="hidden overflow-x-auto xl:block">
                <table className="min-w-[900px] text-sm">
                  <thead>
                    <tr>
                      <th scope="col">Protocolo</th>
                      <th scope="col">Ação</th>
                      <th scope="col">De</th>
                      <th scope="col">Para</th>
                      <th scope="col">Autor</th>
                      <th scope="col">Quando</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((entry: any) => (
                      <tr key={entry.id}>
                        <td className="whitespace-nowrap font-mono text-xs">
                          {entry.ticket_id ? (
                            <Link href={`/tickets/${entry.ticket_id}`} className="text-accent underline underline-offset-2">
                              {entry.tickets?.protocol ?? "Ver chamado"}
                            </Link>
                          ) : (
                            entry.tickets?.protocol ?? "—"
                          )}
                        </td>
                        <td>{formatAction(entry.action)}</td>
                        <td className="max-w-48 break-words text-muted">{valueOrDash(entry.from_value)}</td>
                        <td className="max-w-48 break-words text-muted">{valueOrDash(entry.to_value)}</td>
                        <td className="max-w-48 break-words text-muted">{entry.profiles?.full_name ?? "Sistema"}</td>
                        <td className="whitespace-nowrap text-muted">
                          <time dateTime={entry.created_at}>{formatDate(entry.created_at)}</time>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="divide-y divide-line xl:hidden">
                {history.map((entry: any) => (
                  <li key={entry.id} className="min-w-0 space-y-3 p-4 sm:p-5">
                    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                      <p className="min-w-0 text-sm font-semibold text-ink">{formatAction(entry.action)}</p>
                      {entry.ticket_id ? (
                        <Link
                          href={`/tickets/${entry.ticket_id}`}
                          className="max-w-full break-all font-mono text-xs text-accent underline underline-offset-2"
                        >
                          {entry.tickets?.protocol ?? "Ver chamado"}
                        </Link>
                      ) : null}
                    </div>
                    <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-3 text-sm">
                      <div className="min-w-0">
                        <dt className="text-xs font-medium text-muted">De</dt>
                        <dd className="mt-0.5 break-words text-ink">{valueOrDash(entry.from_value)}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs font-medium text-muted">Para</dt>
                        <dd className="mt-0.5 break-words text-ink">{valueOrDash(entry.to_value)}</dd>
                      </div>
                    </dl>
                    <div className="flex min-w-0 flex-wrap justify-between gap-x-4 gap-y-1 border-t border-line pt-2 text-xs text-muted">
                      <span className="min-w-0 break-words">{entry.profiles?.full_name ?? "Sistema"}</span>
                      <time className="shrink-0" dateTime={entry.created_at}>{formatDate(entry.created_at)}</time>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="card overflow-hidden !p-0" aria-labelledby="admin-history-heading">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
            <div className="min-w-0">
              <h2 id="admin-history-heading" className="text-base font-semibold text-ink">
                Ações administrativas
              </h2>
              <p className="mt-1 text-sm text-muted">Alterações feitas na administração do sistema.</p>
            </div>
            <Count value={adminLogs.length} />
          </header>

          {adminLogRes.error ? (
            <LoadError />
          ) : adminLogs.length === 0 ? (
            <EmptyState message="Ainda não há ações administrativas para exibir." />
          ) : (
            <>
              <div className="hidden overflow-x-auto xl:block">
                <table className="min-w-[640px] text-sm">
                  <thead>
                    <tr>
                      <th scope="col">Ação</th>
                      <th scope="col">Entidade</th>
                      <th scope="col">Autor</th>
                      <th scope="col">Quando</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminLogs.map((entry: any) => (
                      <tr key={entry.id}>
                        <td className="max-w-64 break-words">{formatAction(entry.action)}</td>
                        <td className="max-w-64 break-words text-muted">{entry.entity ?? "—"}</td>
                        <td className="max-w-64 break-words text-muted">{entry.profiles?.full_name ?? "—"}</td>
                        <td className="whitespace-nowrap text-muted">
                          <time dateTime={entry.created_at}>{formatDate(entry.created_at)}</time>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className="divide-y divide-line xl:hidden">
                {adminLogs.map((entry: any) => (
                  <li key={entry.id} className="min-w-0 space-y-2 p-4 sm:p-5">
                    <p className="break-words text-sm font-semibold text-ink">{formatAction(entry.action)}</p>
                    <p className="break-words text-sm text-muted">{entry.entity ?? "—"}</p>
                    <div className="flex min-w-0 flex-wrap justify-between gap-x-4 gap-y-1 border-t border-line pt-2 text-xs text-muted">
                      <span className="min-w-0 break-words">{entry.profiles?.full_name ?? "—"}</span>
                      <time className="shrink-0" dateTime={entry.created_at}>{formatDate(entry.created_at)}</time>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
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
                  <td>{formatAction(entry.action)}</td>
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
                  <td>{formatAction(entry.action)}</td>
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
