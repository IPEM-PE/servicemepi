"use client";

import { useEffect, useState } from "react";

interface Category {
  id: string;
  name: string;
  is_active: boolean;
  subcategories: { id: string; name: string; is_active: boolean }[];
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [subNames, setSubNames] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/categories");
    const data = await res.json();
    setCategories(data.categories ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        subcategories: subNames
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    });
    setBusy(false);
    setName("");
    setSubNames("");
    load();
  }

  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 font-display text-2xl text-ink">Categorias</h1>

      <form onSubmit={handleSubmit} className="card mb-6 space-y-3">
        <p className="text-sm font-medium text-ink">Nova categoria</p>
        <input
          className="input"
          placeholder="Nome da categoria"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className="input"
          placeholder="Subcategorias separadas por vírgula (opcional)"
          value={subNames}
          onChange={(e) => setSubNames(e.target.value)}
        />
        <button type="submit" disabled={busy} className="btn-primary">
          Adicionar
        </button>
      </form>

      <div className="space-y-3">
        {categories.map((c) => (
          <div key={c.id} className="card">
            <p className="font-medium text-ink">{c.name}</p>
            {c.subcategories.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-2">
                {c.subcategories.map((s) => (
                  <li key={s.id} className="badge bg-paper text-low">
                    {s.name}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
