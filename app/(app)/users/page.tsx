"use client";

import { useEffect, useState } from "react";

interface UserRow {
  id: string;
  full_name: string;
  email: string;
  is_active: boolean;
  roles: string[];
}

export default function UsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("technician");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/users");
    const data = await res.json();
    setUsers(data.users ?? []);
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

  return (
    <div className="max-w-3xl">
      <h1 className="mb-1 font-display text-2xl text-ink">Usuários</h1>
      <p className="mb-6 text-sm text-low">
        Só Técnicos e Administradores têm conta. Solicitantes não logam — eles reportam problemas
        pelo formulário público em <span className="font-mono">/solicitar</span>.
      </p>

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
          <select className="input" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="technician">Técnico</option>
            <option value="admin">Administrador</option>
          </select>
        </div>
        {error && <p className="text-sm text-critical">{error}</p>}
        <button type="submit" disabled={busy} className="btn-primary">
          Criar usuário
        </button>
      </form>

      <div className="card overflow-x-auto !p-0">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="border-b border-line bg-paper text-left text-xs uppercase text-low">
            <tr>
              <th className="px-4 py-3">Nome</th>
              <th className="px-4 py-3">E-mail</th>
              <th className="px-4 py-3">Papéis</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3 text-ink">{u.full_name}</td>
                <td className="px-4 py-3 text-low">{u.email}</td>
                <td className="px-4 py-3 text-low">{u.roles.join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
