"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { StatusJourney } from "@/components/StatusJourney";

interface Category {
  id: string;
  name: string;
  subcategories: { id: string; name: string }[];
}

interface Department {
  id: string;
  name: string;
}

export default function SolicitarPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [requesterName, setRequesterName] = useState("");
  const [requesterContact, setRequesterContact] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [priority, setPriority] = useState<"NORMAL" | "ALTA">("NORMAL");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [protocol, setProtocol] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/categories?active=1")
      .then((r) => r.json())
      .then((d) => setCategories(d.categories ?? []));
    fetch("/api/departments")
      .then((r) => r.json())
      .then((d) => setDepartments(d.departments ?? []));
  }, []);

  const selectedCategory = categories.find((c) => c.id === categoryId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/public/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requester_name: requesterName,
        requester_contact: requesterContact.trim() || null,
        department_id: departmentId,
        title,
        description,
        category_id: categoryId,
        subcategory_id: subcategoryId || null,
        priority,
      }),
    });

    setLoading(false);

    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Verifique os campos e tente novamente.");
      return;
    }

    const data = await res.json();
    setProtocol(data.protocol);
  }

  if (protocol) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper px-4 py-10">
        <div className="card w-full max-w-md text-center">
          <p className="mb-1 text-sm text-low">Chamado registrado</p>
          <p className="mb-4 font-mono text-2xl text-ink">{protocol}</p>
          <p className="mb-6 text-sm text-low">
            Guarde este protocolo. Se você informou e-mail ou telefone, a equipe de TI pode
            entrar em contato por lá; caso contrário, acompanhe o andamento pelo protocolo.
          </p>

          <StatusJourney status="NOVO" />

          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Link href="/acompanhar" className="btn-primary flex-1">
              Acompanhar este chamado
            </Link>
            <button className="btn-secondary flex-1" onClick={() => window.location.reload()}>
              Abrir outro chamado
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper px-4 py-10">
      <div className="mx-auto max-w-xl">
        <div className="mb-6 text-center">
          <p className="font-display text-2xl tracking-tight text-ink">Suporte de TI</p>
          <p className="mt-1 text-sm text-low">
            Descreva o problema abaixo. Você não precisa de login — a equipe entra em contato
            pelo e-mail ou telefone informado.
          </p>
          <p className="mt-2 text-sm">
            <Link href="/acompanhar" className="text-accent underline">
              Já abriu um chamado? Acompanhe aqui
            </Link>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="card space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">Seu nome</label>
              <input
                className="input"
                required
                minLength={2}
                value={requesterName}
                onChange={(e) => setRequesterName(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">
                E-mail ou telefone <span className="text-low">(opcional)</span>
              </label>
              <input
                className="input"
                value={requesterContact}
                onChange={(e) => setRequesterContact(e.target.value)}
                placeholder="voce@orgao.gov.br"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Setor</label>
            <select
              className="input"
              required
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
            >
              <option value="">Selecione seu setor</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Título</label>
            <input
              className="input"
              required
              minLength={5}
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Resumo curto do problema"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">Categoria</label>
              <select
                className="input"
                required
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubcategoryId("");
                }}
              >
                <option value="">Selecione</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink">Subcategoria</label>
              <select
                className="input"
                value={subcategoryId}
                onChange={(e) => setSubcategoryId(e.target.value)}
                disabled={!selectedCategory?.subcategories?.length}
              >
                <option value="">
                  {selectedCategory?.subcategories?.length ? "Selecione" : "Não se aplica"}
                </option>
                {selectedCategory?.subcategories?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Isso é urgente?</label>
            <select className="input" value={priority} onChange={(e) => setPriority(e.target.value as any)}>
              <option value="NORMAL">Não — há alternativa, dá para esperar</option>
              <option value="ALTA">Sim — impede meu trabalho agora</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Descrição</label>
            <textarea
              className="input"
              required
              minLength={10}
              maxLength={2000}
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descreva o problema, quando começou e o que já foi tentado"
            />
          </div>

          {error && <p className="text-sm text-critical">{error}</p>}

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Enviando..." : "Enviar chamado"}
          </button>
        </form>
      </div>
    </div>
  );
}
