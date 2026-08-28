"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface Category {
  id: string;
  name: string;
  subcategories: { id: string; name: string }[];
}

export default function NewTicketPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [priority, setPriority] = useState<"NORMAL" | "ALTA">("NORMAL");
  const [assetTag, setAssetTag] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => setCategories(d.categories ?? []));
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
    router.push(`/tickets/${ticket.id}`);
  }

  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 font-display text-2xl text-ink">Abrir chamado</h1>

      <form onSubmit={handleSubmit} className="card space-y-4">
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

        <div className="grid grid-cols-2 gap-4">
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
            <option value="NORMAL">Normal</option>
            <option value="ALTA">Alta — impede meu trabalho, sem alternativa</option>
          </select>
          <p className="mt-1 text-xs text-low">
            Chamados críticos (indisponibilidade geral) são classificados pela equipe de TI na triagem.
          </p>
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

        {error && <p className="text-sm text-critical">{error}</p>}

        <button type="submit" disabled={loading} className="btn-primary">
          {loading ? "Enviando..." : "Abrir chamado"}
        </button>
      </form>
    </div>
  );
}
