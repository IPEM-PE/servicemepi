"use client";

import { useEffect, useState } from "react";
import { STAFF_ROLES, STAFF_ROLE_LABELS, type StaffRoleName } from "@/types/domain";

interface UserRow {
  id: string;
  full_name: string;
  email: string;
  is_active: boolean;
  roles: string[];
}

// Se a conta tiver os dois papéis de equipe, o mais permissivo é o que vale.
function staffRoleOf(roles: string[]): StaffRoleName {
  return roles.includes("admin") ? "admin" : "technician";
}

export default function UsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffRoleName>("technician");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [roleTarget, setRoleTarget] = useState<UserRow | null>(null);
  const [newRole, setNewRole] = useState<StaffRoleName>("technician");
  const [passwordTarget, setPasswordTarget] = useState<UserRow | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/users");
    const data = await res.json();
    setUsers(data.users ?? []);
    setCurrentUserId(data.current_user_id ?? null);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ full_name: fullName, email, password, role }),
    });
    setBusy(false);
    if (!res.ok) {
      const d = await res.json();
      setError(typeof d.error === "string" ? d.error : "Não foi possível criar o usuário.");
      return;
    }
    setFullName("");
    setEmail("");
    setPassword("");
    setRole("technician");
    load();
  }

  async function changeRole(e: React.FormEvent) {
    e.preventDefault();
    if (!roleTarget) return;
    setActionBusy(roleTarget.id);
    setError(null);
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_role", user_id: roleTarget.id, role: newRole }),
    });
    setActionBusy(null);
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Não foi possível alterar o papel.");
      return;
    }
    setRoleTarget(null);
    await load();
  }

  async function resetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!passwordTarget) return;
    setActionBusy(passwordTarget.id);
    setError(null);
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset_password", user_id: passwordTarget.id, password: newPassword }),
    });
    setActionBusy(null);
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Não foi possível redefinir a senha.");
      return;
    }
    setNewPassword("");
    setPasswordTarget(null);
  }

  async function deleteUser(target: UserRow) {
    if (!window.confirm(`Excluir permanentemente a conta de ${target.full_name}? Esta ação não pode ser desfeita.`)) {
      return;
    }

    setActionBusy(target.id);
    setError(null);
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", user_id: target.id }),
    });
    setActionBusy(null);
    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Não foi possível excluir o usuário.");
      return;
    }
    if (passwordTarget?.id === target.id) {
      setPasswordTarget(null);
      setNewPassword("");
    }
    if (roleTarget?.id === target.id) setRoleTarget(null);
    await load();
  }

  return (
    <div className="max-w-5xl">
      <h1 className="mb-1 font-display text-2xl text-ink">Usuários</h1>
      <p className="mb-6 text-sm text-low">
        Só Técnicos e Administradores têm conta. Solicitantes não logam — eles reportam problemas
        pelo formulário público em <span className="font-mono">/solicitar</span>.
      </p>

      {error && <p className="mb-4 text-sm text-critical">{error}</p>}

      <form onSubmit={handleSubmit} className="card mb-6 space-y-3">
        <p className="text-sm font-medium text-ink">Novo usuário</p>
        <p className="text-xs text-low">
          A senha abaixo é provisória — o sistema vai pedir para a pessoa trocá-la já no primeiro login.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            className="input"
            placeholder="Nome completo"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <input
            className="input"
            placeholder="E-mail institucional"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            className="input"
            placeholder="Senha provisória"
            type="text"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <select
            className="input"
            value={role}
            onChange={(e) => setRole(e.target.value as StaffRoleName)}
          >
            {STAFF_ROLES.map((staffRole) => (
              <option key={staffRole} value={staffRole}>
                {STAFF_ROLE_LABELS[staffRole]}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" disabled={busy} className="btn-primary">
          Criar usuário
        </button>
      </form>

      {roleTarget && (
        <form onSubmit={changeRole} className="card mb-6 space-y-3">
          <div>
            <p className="text-sm font-medium text-ink">Alterar papel de {roleTarget.full_name}</p>
            <p className="mt-1 text-xs text-low">
              O novo papel passa a valer nas próximas ações da pessoa — o login atual continua válido.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              className="input"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as StaffRoleName)}
            >
              {STAFF_ROLES.map((staffRole) => (
                <option key={staffRole} value={staffRole}>
                  {STAFF_ROLE_LABELS[staffRole]}
                </option>
              ))}
            </select>
            <button type="submit" disabled={actionBusy === roleTarget.id} className="btn-primary shrink-0">
              {actionBusy === roleTarget.id ? "Salvando..." : "Salvar papel"}
            </button>
            <button type="button" className="btn-secondary shrink-0" onClick={() => setRoleTarget(null)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {passwordTarget && (
        <form onSubmit={resetPassword} className="card mb-6 space-y-3">
          <div>
            <p className="text-sm font-medium text-ink">Redefinir senha de {passwordTarget.full_name}</p>
            <p className="mt-1 text-xs text-low">
              Defina uma senha provisória. A pessoa será obrigada a trocá-la no próximo login.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              className="input"
              type="text"
              minLength={8}
              required
              placeholder="Nova senha provisória"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <button type="submit" disabled={actionBusy === passwordTarget.id} className="btn-primary shrink-0">
              {actionBusy === passwordTarget.id ? "Salvando..." : "Redefinir senha"}
            </button>
            <button
              type="button"
              className="btn-secondary shrink-0"
              onClick={() => {
                setPasswordTarget(null);
                setNewPassword("");
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      <div className="card table-scroll scroll-thin !p-0">
        <table className="w-full min-w-[880px] text-sm">
          <thead className="border-b border-line bg-paper text-left text-xs uppercase text-low">
            <tr>
              <th className="px-4 py-3">Nome</th>
              <th className="px-4 py-3">E-mail</th>
              <th className="px-4 py-3">Papéis</th>
              <th className="px-4 py-3">Ações</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3 text-ink">{u.full_name}</td>
                <td className="px-4 py-3 text-low">{u.email}</td>
                <td className="px-4 py-3 text-low">
                  {u.roles.map((userRole) => STAFF_ROLE_LABELS[userRole as StaffRoleName] ?? userRole).join(", ")}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        setPasswordTarget(u);
                        setNewPassword("");
                      }}
                    >
                      Redefinir senha
                    </button>
                    <button
                      type="button"
                      disabled={u.id === currentUserId || actionBusy === u.id}
                      className="btn-secondary"
                      onClick={() => {
                        setRoleTarget(u);
                        setNewRole(staffRoleOf(u.roles));
                      }}
                      title={u.id === currentUserId ? "Você não pode alterar o próprio papel." : undefined}
                    >
                      Alterar papel
                    </button>
                    <button
                      type="button"
                      disabled={u.id === currentUserId || actionBusy === u.id}
                      className={`btn-delete ${u.id === currentUserId ? "btn-delete-disabled" : ""}`}
                      onClick={() => deleteUser(u)}
                      title={u.id === currentUserId ? "Você não pode excluir a própria conta." : undefined}
                    >
                      {actionBusy === u.id ? "Excluindo..." : "Excluir"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
