"use client";

import { useEffect, useState } from "react";

interface Department {
  id: string;
  name: string;
}

export default function DepartmentsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  async function load() {
    const res = await fetch("/api/departments");
    const data = await res.json();
    setDepartments(data.departments ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/departments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    setBusy(false);
    if (!res.ok) {
      const d = await res.json();
      setError(typeof d.error === "string" ? d.error : "Não foi possível criar o setor.");
      return;
    }
    setName("");
    load();
  }

  async function saveRename(id: string) {
    await fetch(`/api/departments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: draftName }),
    });
    setEditingId(null);
    load();
  }

  async function handleDelete(id: string) {
    if (!confirm("Excluir este setor?")) return;
    const res = await fetch(`/api/departments/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const d = await res.json();
      alert(typeof d.error === "string" ? d.error : "Não foi possível excluir.");
      return;
    }
    load();
  }

  return (
    <div className="max-w-2xl">
      <h1 className="mb-1 font-display text-2xl text-ink">Setores</h1>
      <p className="mb-6 text-sm text-low">
        Setor/área a que pertence cada usuário da equipe (cadastro de Técnico/Admin, em Usuários).
        O setor informado nos chamados é digitado por quem abre a solicitação e não usa esta
        lista.
      </p>

      <form onSubmit={handleCreate} className="card mb-6 space-y-3">
        <p className="text-sm font-medium text-ink">Novo setor</p>
        <input
          className="input"
          placeholder="Ex.: Recursos Humanos"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        {error && <p className="text-sm text-critical">{error}</p>}
        <button type="submit" disabled={busy} className="btn-primary">
          Adicionar
        </button>
      </form>

      <div className="card overflow-x-auto !p-0">
        <table className="w-full text-sm">
          <tbody>
            {departments.map((d) => (
              <tr key={d.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3">
                  {editingId === d.id ? (
                    <input
                      className="input"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      autoFocus
                    />
                  ) : (
                    <span className="text-ink">{d.name}</span>
                  )}
                </td>
                <td className="w-56 px-4 py-3 text-right">
                  {editingId === d.id ? (
                    <div className="flex justify-end gap-2">
                      <button className="btn-secondary" onClick={() => saveRename(d.id)}>
                        Salvar
                      </button>
                      <button className="btn-secondary" onClick={() => setEditingId(null)}>
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <div className="flex justify-end gap-2">
                      <button
                        className="btn-secondary"
                        onClick={() => {
                          setEditingId(d.id);
                          setDraftName(d.name);
                        }}
                      >
                        Editar
                      </button>
                      <button className="btn-secondary text-critical" onClick={() => handleDelete(d.id)}>
                        Excluir
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {departments.length === 0 && (
              <tr>
                <td colSpan={2} className="px-4 py-6 text-center text-low">
                  Nenhum setor cadastrado ainda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
