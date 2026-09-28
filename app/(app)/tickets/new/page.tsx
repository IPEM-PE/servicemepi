"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SEDE_RECIFE, TICKET_BRANCH_LABELS, TICKET_BRANCHES } from "@/types/domain";

interface Category {
  id: string;
  name: string;
  subcategories: { id: string; name: string }[];
}

export default function NewTicketPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [requesterName, setRequesterName] = useState("");
  const [departmentName, setDepartmentName] = useState("");
  const [branch, setBranch] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [priority, setPriority] = useState<"CRITICA" | "ALTA" | "NORMAL" | "BAIXA">("NORMAL");
  const [assetTag, setAssetTag] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/categories?active=1")
      .then((r) => r.json())
      .then((d) => setCategories(d.categories ?? []));
    fetch("/api/departments")
      .then((r) => r.json())
      .then((d) =>
        setDepartments(
          (d.departments ?? []).filter((x: { name: string }) => x.name !== "Não informado")
        )
      );
  }, []);

  const selectedCategory = categories.find((c) => c.id === categoryId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requester_name: requesterName,
        department_name: departmentName,
        branch,
        title,
        description,
        category_id: categoryId,
        subcategory_id: subcategoryId || null,
        priority,
        asset_tag: assetTag || null,
      }),
    });

    setLoading(false);

    if (!res.ok) {
      const data = await res.json();
      setError(typeof data.error === "string" ? data.error : "Verifique os campos e tente novamente.");
      return;
    }

    const { ticket } = await res.json();

    for (const file of files) {
      const form = new FormData();
      form.append("file", file);
      await fetch(`/api/tickets/${ticket.id}/attachments`, { method: "POST", body: form });
    }

    router.push(`/tickets/${ticket.id}`);
  }

  return (
    <div className="max-w-2xl">
      <h1 className="mb-1 font-display text-2xl text-ink">Registrar chamado</h1>
      <p className="mb-6 text-sm text-low">
        Use para registrar em nome de alguém (ex.: ligação telefônica). O solicitante em si não
        tem conta — o autoatendimento fica em{" "}
        <a href="/solicitar" target="_blank" className="text-accent underline">
          /solicitar
        </a>
        .
      </p>

      <form onSubmit={handleSubmit} className="card space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Nome do solicitante</label>
          <input
            className="input"
            required
            minLength={2}
            value={requesterName}
            onChange={(e) => setRequesterName(e.target.value)}
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Sede</label>
          <select
            className="input"
            required
            value={branch}
            onChange={(e) => {
              const next = e.target.value;
              setBranch(next);
              if (next !== SEDE_RECIFE) setDepartmentName("");
            }}
          >
            <option value="">Selecione</option>
            {TICKET_BRANCHES.map((b) => (
              <option key={b} value={b}>
                {TICKET_BRANCH_LABELS[b]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-ink">Setor</label>
          <select
            className={`input ${branch !== SEDE_RECIFE ? "opacity-50 cursor-not-allowed bg-paper" : ""}`}
            required={branch === SEDE_RECIFE}
            disabled={branch !== SEDE_RECIFE}
            value={departmentName}
            onChange={(e) => setDepartmentName(e.target.value)}
          >
            <option value="">
              {branch === SEDE_RECIFE ? "Selecione o setor" : "Disponível apenas para Recife"}
            </option>
            {departments.map((d) => (
              <option key={d.id} value={d.name}>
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
          <label className="mb-1 block text-sm font-medium text-ink">
            Prioridade
          </label>
          <select className="input" value={priority} onChange={(e) => setPriority(e.target.value as any)}>
            <option value="BAIXA">Baixa</option>
            <option value="NORMAL">Normal</option>
            <option value="ALTA">Alta</option>
            <option value="CRITICA">Crítica — indisponibilidade geral</option>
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

        <div>
          <label className="mb-1 block text-sm font-medium text-ink">
            Patrimônio/equipamento (opcional)
          </label>
          <input className="input" value={assetTag} onChange={(e) => setAssetTag(e.target.value)} />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-ink">
            Anexos <span className="text-low">(opcional — prints, fotos, PDF)</span>
          </label>
          <input
            type="file"
            multiple
            accept=".png,.jpg,.jpeg,.gif,.pdf,.doc,.docx,.xls,.xlsx,.txt,.log"
            onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            className="block w-full text-sm text-ink file:mr-3 file:rounded-sm file:border-0 file:bg-ink file:px-3 file:py-2 file:text-sm file:text-white"
          />
          <p className="mt-1 text-xs text-low">Até 5 arquivos, 10MB cada.</p>
        </div>

        {error && <p className="text-sm text-critical">{error}</p>}

        <button type="submit" disabled={loading} className="btn-primary">
          {loading ? "Enviando..." : "Abrir chamado"}
        </button>
      </form>
    </div>
  );
}
