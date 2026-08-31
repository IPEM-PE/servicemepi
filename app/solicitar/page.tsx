"use client";

import { useEffect, useRef, useState } from "react";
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

const MAX_FILES = 5;
const MAX_FILE_SIZE_MB = 10;
const ACCEPTED_EXTENSIONS = ".png,.jpg,.jpeg,.gif,.pdf,.doc,.docx,.xls,.xlsx,.txt,.log";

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
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ protocol: string; accessPin: string } | null>(null);
  const [attachmentWarning, setAttachmentWarning] = useState<string | null>(null);

  const turnstileRef = useRef<HTMLDivElement>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  useEffect(() => {
    fetch("/api/categories?active=1")
      .then((r) => r.json())
      .then((d) => setCategories(d.categories ?? []));
    fetch("/api/departments")
      .then((r) => r.json())
      .then((d) => setDepartments(d.departments ?? []));
  }, []);

  // Carrega o widget do Cloudflare Turnstile só se o site key estiver
  // configurado (NEXT_PUBLIC_TURNSTILE_SITE_KEY) — sem isso, o formulário
  // funciona normalmente sem captcha.
  useEffect(() => {
    if (!turnstileSiteKey) return;

    const scriptId = "turnstile-script";
    if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
      script.async = true;
      document.body.appendChild(script);
    }

    let rendered = false;
    const interval = setInterval(() => {
      const turnstile = (window as any).turnstile;
      if (turnstile && turnstileRef.current && !rendered) {
        rendered = true;
        turnstile.render(turnstileRef.current, {
          sitekey: turnstileSiteKey,
          callback: (token: string) => setTurnstileToken(token),
        });
        clearInterval(interval);
      }
    }, 300);

    return () => clearInterval(interval);
  }, [turnstileSiteKey]);

  const selectedCategory = categories.find((c) => c.id === categoryId);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(e.target.files ?? []);
    if (chosen.length > MAX_FILES) {
      setError(`Escolha no máximo ${MAX_FILES} arquivos.`);
      return;
    }
    const tooBig = chosen.find((f) => f.size > MAX_FILE_SIZE_MB * 1024 * 1024);
    if (tooBig) {
      setError(`"${tooBig.name}" passa de ${MAX_FILE_SIZE_MB}MB. Escolha um arquivo menor.`);
      return;
    }
    setError(null);
    setFiles(chosen);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setAttachmentWarning(null);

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
        turnstile_token: turnstileToken ?? undefined,
      }),
    });

    if (!res.ok) {
      const data = await res.json();
      setLoading(false);
      setError(typeof data.error === "string" ? data.error : "Verifique os campos e tente novamente.");
      return;
    }

    const data = await res.json();

    // Envia os anexos depois que o chamado já existe. Não bloqueia a tela
    // de sucesso se algum anexo falhar — só avisa.
    if (files.length > 0) {
      let failed = 0;
      for (const file of files) {
        const form = new FormData();
        form.append("file", file);
        form.append("pin", data.access_pin);
        const uploadRes = await fetch(`/api/public/tickets/${data.id}/attachments`, {
          method: "POST",
          body: form,
        });
        if (!uploadRes.ok) failed += 1;
      }
      if (failed > 0) {
        setAttachmentWarning(
          `${failed} de ${files.length} anexo(s) não foram enviados. O chamado foi registrado normalmente.`
        );
      }
    }

    setLoading(false);
    setResult({ protocol: data.protocol, accessPin: data.access_pin });
  }

  if (result) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper px-4 py-10">
        <div className="card w-full max-w-md text-center">
          <p className="mb-1 text-sm text-low">Chamado registrado</p>
          <p className="mb-1 font-mono text-2xl text-ink">{result.protocol}</p>
          <p className="mb-4 text-sm text-low">
            Código de acesso: <span className="font-mono font-medium text-ink">{result.accessPin}</span>
          </p>
          <p className="mb-6 text-sm text-low">
            Guarde os dois — protocolo <strong>e</strong> código de acesso — para acompanhar o
            andamento em <span className="font-mono">/acompanhar</span>. Se você informou e-mail ou
            telefone, a equipe de TI também pode entrar em contato por lá.
          </p>

          {attachmentWarning && (
            <p className="mb-4 rounded-sm bg-amber-50 p-3 text-xs text-amber-800">{attachmentWarning}</p>
          )}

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

          <div>
            <label className="mb-1 block text-sm font-medium text-ink">
              Anexos <span className="text-low">(opcional — prints, fotos, PDF)</span>
            </label>
            <input
              type="file"
              multiple
              accept={ACCEPTED_EXTENSIONS}
              onChange={handleFileChange}
              className="block w-full text-sm text-ink file:mr-3 file:rounded-sm file:border-0 file:bg-ink file:px-3 file:py-2 file:text-sm file:text-white"
            />
            <p className="mt-1 text-xs text-low">
              Até {MAX_FILES} arquivos, {MAX_FILE_SIZE_MB}MB cada. Imagens, PDF, Word, Excel ou texto.
            </p>
          </div>

          {turnstileSiteKey && <div ref={turnstileRef} className="flex justify-center" />}

          {error && <p className="text-sm text-critical">{error}</p>}

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Enviando..." : "Enviar chamado"}
          </button>
        </form>
      </div>
    </div>
  );
}
