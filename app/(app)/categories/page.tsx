"use client";

import { useEffect, useState } from "react";

interface Subcategory {
  id: string;
  name: string;
  is_active: boolean;
}

interface Category {
  id: string;
  name: string;
  is_active: boolean;
  subcategories: Subcategory[];
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [subNames, setSubNames] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/categories");
    const data = await res.json();
    setCategories(data.categories ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/categories", {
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
    if (!res.ok) {
      const d = await res.json();
      setError(typeof d.error === "string" ? d.error : "Não foi possível criar a categoria.");
      return;
    }
    setName("");
    setSubNames("");
    load();
  }

  async function renameCategory(id: string, newName: string) {
    await fetch(`/api/categories/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName }),
    });
    load();
  }

  async function toggleCategoryActive(cat: Category) {
    await fetch(`/api/categories/${cat.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !cat.is_active }),
    });
    load();
  }

  async function deleteCategory(id: string) {
    if (!confirm("Excluir esta categoria e todas as suas subcategorias? Isso não pode ser desfeito.")) return;
    const res = await fetch(`/api/categories/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const d = await res.json();
      alert(typeof d.error === "string" ? d.error : "Não foi possível excluir.");
      return;
    }
    load();
  }

  async function addSubcategory(categoryId: string, subName: string) {
    if (!subName.trim()) return;
    await fetch(`/api/categories/${categoryId}/subcategories`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: subName.trim() }),
    });
    load();
  }

  async function renameSubcategory(id: string, newName: string) {
    await fetch(`/api/subcategories/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName }),
    });
    load();
  }

  async function toggleSubcategoryActive(sub: Subcategory) {
    await fetch(`/api/subcategories/${sub.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !sub.is_active }),
    });
    load();
  }

  async function deleteSubcategory(id: string) {
    if (!confirm("Excluir esta subcategoria?")) return;
    const res = await fetch(`/api/subcategories/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const d = await res.json();
      alert(typeof d.error === "string" ? d.error : "Não foi possível excluir.");
      return;
    }
    load();
  }

  return (
    <div className="max-w-3xl">
      <h1 className="mb-1 font-display text-2xl text-ink">Categorias</h1>
      <p className="mb-6 text-sm text-low">
        Categorias/subcategorias com chamados vinculados não podem ser excluídas — desative-as em
        vez disso (elas somem das opções do formulário, mas o histórico é preservado).
      </p>

      <form onSubmit={handleCreate} className="card mb-6 space-y-3">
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
        {error && <p className="text-sm text-critical">{error}</p>}
        <button type="submit" disabled={busy} className="btn-primary">
          Adicionar
        </button>
      </form>

      <div className="space-y-3">
        {categories.map((c) => (
          <CategoryRow
            key={c.id}
            category={c}
            onRename={renameCategory}
            onToggleActive={toggleCategoryActive}
            onDelete={deleteCategory}
            onAddSubcategory={addSubcategory}
            onRenameSubcategory={renameSubcategory}
            onToggleSubcategoryActive={toggleSubcategoryActive}
            onDeleteSubcategory={deleteSubcategory}
          />
        ))}
      </div>
    </div>
  );
}

function CategoryRow({
  category,
  onRename,
  onToggleActive,
  onDelete,
  onAddSubcategory,
  onRenameSubcategory,
  onToggleSubcategoryActive,
  onDeleteSubcategory,
}: {
  category: Category;
  onRename: (id: string, name: string) => void;
  onToggleActive: (cat: Category) => void;
  onDelete: (id: string) => void;
  onAddSubcategory: (categoryId: string, name: string) => void;
  onRenameSubcategory: (id: string, name: string) => void;
  onToggleSubcategoryActive: (sub: Subcategory) => void;
  onDeleteSubcategory: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(category.name);
  const [newSubName, setNewSubName] = useState("");

  return (
    <div className={`card ${!category.is_active ? "opacity-60" : ""}`}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        {editing ? (
          <div className="flex flex-1 gap-2">
            <input
              className="input"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              autoFocus
            />
            <button
              className="btn-secondary"
              onClick={() => {
                onRename(category.id, draftName);
                setEditing(false);
              }}
            >
              Salvar
            </button>
            <button className="btn-secondary" onClick={() => setEditing(false)}>
              Cancelar
            </button>
          </div>
        ) : (
          <p className="font-medium text-ink">
            {category.name}
            {!category.is_active && <span className="badge ml-2 bg-line text-low">Inativa</span>}
          </p>
        )}

        {!editing && (
          <div className="flex flex-wrap shrink-0 gap-2">
            <button className="btn-secondary" onClick={() => setEditing(true)}>
              Editar
            </button>
            <button className="btn-secondary" onClick={() => onToggleActive(category)}>
              {category.is_active ? "Desativar" : "Ativar"}
            </button>
            <button className="btn-secondary text-critical" onClick={() => onDelete(category.id)}>
              Excluir
            </button>
          </div>
        )}
      </div>

      {category.subcategories.length > 0 && (
        <ul className="mb-3 space-y-1">
          {category.subcategories.map((s) => (
            <SubcategoryRow
              key={s.id}
              subcategory={s}
              onRename={onRenameSubcategory}
              onToggleActive={onToggleSubcategoryActive}
              onDelete={onDeleteSubcategory}
            />
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        <input
          className="input"
          placeholder="Nova subcategoria"
          value={newSubName}
          onChange={(e) => setNewSubName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              onAddSubcategory(category.id, newSubName);
              setNewSubName("");
            }
          }}
        />
        <button
          className="btn-secondary"
          onClick={() => {
            onAddSubcategory(category.id, newSubName);
            setNewSubName("");
          }}
        >
          Adicionar
        </button>
      </div>
    </div>
  );
}

function SubcategoryRow({
  subcategory,
  onRename,
  onToggleActive,
  onDelete,
}: {
  subcategory: Subcategory;
  onRename: (id: string, name: string) => void;
  onToggleActive: (sub: Subcategory) => void;
  onDelete: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(subcategory.name);

  return (
    <li className="flex items-center justify-between gap-2 rounded-sm bg-paper px-3 py-1.5 text-sm">
      {editing ? (
        <div className="flex flex-1 gap-2">
          <input
            className="input"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            autoFocus
          />
          <button
            className="btn-secondary"
            onClick={() => {
              onRename(subcategory.id, draftName);
              setEditing(false);
            }}
          >
            Salvar
          </button>
          <button className="btn-secondary" onClick={() => setEditing(false)}>
            Cancelar
          </button>
        </div>
      ) : (
        <>
          <span className={!subcategory.is_active ? "text-low line-through" : "text-ink"}>
            {subcategory.name}
          </span>
          <div className="flex shrink-0 gap-2">
            <button className="text-xs text-accent" onClick={() => setEditing(true)}>
              Editar
            </button>
            <button className="text-xs text-low" onClick={() => onToggleActive(subcategory)}>
              {subcategory.is_active ? "Desativar" : "Ativar"}
            </button>
            <button className="text-xs text-critical" onClick={() => onDelete(subcategory.id)}>
              Excluir
            </button>
          </div>
        </>
      )}
    </li>
  );
}
