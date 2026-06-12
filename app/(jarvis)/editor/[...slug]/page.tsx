"use client";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import NeonButton from "@/components/ui/NeonButton";
import MarkdownPreview from "@/components/editor/MarkdownPreview";
import { useVault, encodeSlug } from "@/hooks/useVault";
import {
  DEFAULT_OBSIDIAN_VAULT_NAME,
  NEW_NOTE_FOLDER,
} from "@/lib/vault-paths";

const MarkdownEditor = dynamic(
  () => import("@/components/editor/MarkdownEditor"),
  { ssr: false, loading: () => <p className="p-5 text-xs text-text-dim">CARREGANDO EDITOR...</p> }
);

type TemplateKey = "nota" | "decisao" | "reuniao" | "post";

function template(kind: TemplateKey, title: string): string {
  const date = new Date().toISOString().slice(0, 10);
  const fm = (type: string, tags: string[]) =>
    `---\ndate: ${date}\ntype: ${type}\ntags:\n${tags.map((t) => `  - ${t}`).join("\n")}\n---\n\n`;
  switch (kind) {
    case "decisao":
      return `${fm("decisao", ["decisao"])}# ${title}\n\n## Contexto\n\n\n## Decisão\n\n\n## Consequências\n\n\n## Conexões\n\n- [[(C) Registro de Decisoes]]\n`;
    case "reuniao":
      return `${fm("reuniao", ["reuniao"])}# ${title}\n\n**Participantes:** \n\n## Pauta\n\n\n## Notas\n\n\n## Próximas ações\n\n- [ ] \n`;
    case "post":
      return `${fm("post", ["conteudo", "post"])}# ${title}\n\n**Plataforma:** Instagram / TikTok\n**Status:** rascunho\n\n## Hook\n\n\n## Roteiro\n\n\n## CTA\n\n`;
    default:
      return `${fm("nota", ["nota"])}# ${title}\n\n`;
  }
}

const TEMPLATES: { key: TemplateKey; label: string }[] = [
  { key: "nota", label: "Nota simples" },
  { key: "decisao", label: "Decisão" },
  { key: "reuniao", label: "Reunião" },
  { key: "post", label: "Post" },
];

interface NoteData {
  path: string;
  title: string;
  content: string;
  backlinks: { path: string; title: string }[];
}

function NewNoteForm() {
  const router = useRouter();
  const params = useSearchParams();
  const initialTemplate = (params.get("template") as TemplateKey) ?? "nota";
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<TemplateKey>(initialTemplate);
  const [folder, setFolder] = useState(NEW_NOTE_FOLDER);

  async function create() {
    if (!title.trim()) return;
    const path = `${folder}/${title.trim()}.md`;
    const res = await fetch(`/api/vault/${encodeSlug(path)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: template(kind, title.trim()) }),
    });
    if (res.ok) router.push(`/editor/${encodeSlug(path)}`);
  }

  return (
    <div className="mx-auto mt-12 w-[480px] max-w-full space-y-4 border border-[rgba(0,255,65,0.25)] bg-black/70 p-6 hud-clip">
      <h1 className="text-lg font-bold tracking-[0.2em] text-neon text-glow">
        NOVA NOTA
      </h1>
      <input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && create()}
        placeholder="título da nota..."
        className="w-full border border-[rgba(0,255,65,0.3)] bg-black px-3 py-2 text-sm text-neon focus:border-neon focus:outline-none"
      />
      <input
        value={folder}
        onChange={(e) => setFolder(e.target.value)}
        placeholder={`pasta (ex.: ${NEW_NOTE_FOLDER})`}
        className="w-full border border-[rgba(0,255,65,0.3)] bg-black px-3 py-2 text-xs text-text-dim focus:border-neon focus:outline-none"
      />
      <div className="flex flex-wrap gap-2">
        {TEMPLATES.map((t) => (
          <button
            key={t.key}
            onClick={() => setKind(t.key)}
            className={`border px-3 py-1 text-xs transition-all ${
              kind === t.key
                ? "border-neon text-neon box-glow"
                : "border-[rgba(0,255,65,0.2)] text-text-dim hover:text-neon"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <NeonButton variant="solid" onClick={create} disabled={!title.trim()}>
        Criar
      </NeonButton>
    </div>
  );
}

function EditorContent() {
  const { slug } = useParams<{ slug: string[] }>();
  const notePath = useMemo(
    () => (slug ?? []).map(decodeURIComponent).join("/"),
    [slug]
  );
  const isNew = notePath === "novo";

  const { files } = useVault();
  const noteTitles = useMemo(() => files.map((f) => f.title), [files]);

  const [note, setNote] = useState<NoteData | null>(null);
  const [content, setContent] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [flash, setFlash] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const contentRef = useRef(content);
  contentRef.current = content;

  useEffect(() => {
    if (isNew) return;
    fetch(`/api/vault/${encodeSlug(notePath)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((n: NoteData) => {
        setNote(n);
        setContent(n.content);
        setDirty(false);
      })
      .catch((s) =>
        setError(s === 404 ? "Nota não encontrada." : "Falha ao carregar a nota.")
      );
  }, [notePath, isNew]);

  const save = useCallback(async () => {
    if (!note) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/vault/${encodeSlug(note.path)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: contentRef.current }),
      });
      if (!res.ok) throw new Error();
      setDirty(false);
      setFlash(true);
      setTimeout(() => setFlash(false), 800);
    } catch {
      setError("Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }, [note]);

  if (isNew) {
    return (
      <Suspense fallback={null}>
        <NewNoteForm />
      </Suspense>
    );
  }

  const vaultName =
    process.env.NEXT_PUBLIC_OBSIDIAN_VAULT ?? DEFAULT_OBSIDIAN_VAULT_NAME;
  const obsidianUrl = note
    ? `obsidian://open?vault=${encodeURIComponent(vaultName)}&file=${encodeURIComponent(
        note.path.replace(/\.md$/, "")
      )}`
    : "#";

  return (
    <div className="flex h-full flex-col">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold text-neon text-glow">
            {note?.title ?? notePath}
            {dirty && <span className="ml-2 text-warn">●</span>}
          </h1>
          <p className="text-[10px] text-text-dim">{note?.path}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/editor/novo">
            <NeonButton>+ Nova nota</NeonButton>
          </Link>
          <a href={obsidianUrl}>
            <NeonButton>Abrir no Obsidian</NeonButton>
          </a>
          <NeonButton variant="solid" onClick={save} disabled={saving || !note}>
            {saving ? "salvando..." : "salvar [ctrl+s]"}
          </NeonButton>
        </div>
      </header>

      {error && <p className="mb-3 text-xs text-alert">{error}</p>}

      <div
        className={`grid min-h-0 flex-1 grid-cols-2 border border-[rgba(0,255,65,0.2)] ${
          flash ? "save-flash" : ""
        }`}
      >
        <div className="min-h-0 overflow-hidden border-r border-[rgba(0,255,65,0.2)]">
          {note && (
            <MarkdownEditor
              value={content}
              onChange={(v) => {
                setContent(v);
                setDirty(true);
              }}
              noteTitles={noteTitles}
              onSave={save}
            />
          )}
        </div>
        <div className="min-h-0 overflow-hidden bg-black/40">
          <MarkdownPreview content={content} />
        </div>
      </div>

      {note && note.backlinks.length > 0 && (
        <footer className="mt-3 text-[11px] text-text-dim">
          <span className="uppercase tracking-wider">backlinks:</span>{" "}
          {note.backlinks.map((b, i) => (
            <span key={b.path}>
              {i > 0 && " · "}
              <Link
                href={`/editor/${encodeSlug(b.path)}`}
                className="text-neon-dim hover:text-neon"
              >
                [[{b.title}]]
              </Link>
            </span>
          ))}
        </footer>
      )}
    </div>
  );
}

export default function EditorPage() {
  return (
    <Suspense fallback={null}>
      <EditorContent />
    </Suspense>
  );
}
