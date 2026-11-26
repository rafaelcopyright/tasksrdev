import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  ArrowDownWideNarrow,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Code2,
  Columns3,
  ListTodo,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { AccountGate } from "@/components/account-gate";
import { AccountControls } from "@/components/account-controls";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DEFAULT_CATEGORIES,
  PRIORITIES,
  STATUSES,
  newTask,
  sortTasks,
  useTasks,
  type Status,
  type Task,
  TASK_TYPES,
  SOCIAL_PLATFORMS,
  SOCIAL_FORMATS,
  SOCIAL_STAGES,
  DEV_KINDS,
  DEV_ENVS,
  emptySocial,
  emptyDev,
  type SocialFields,
  type DevFields,
  type ChecklistItem,
  checklistProgress,
} from "@/lib/tasks";

const lbl = "space-y-1 text-xs text-muted-foreground";

function ChecklistField({
  label,
  items,
  onChange,
}: {
  label: string;
  items: ChecklistItem[] | undefined;
  onChange: (items: ChecklistItem[]) => void;
}) {
  const [item, setItem] = useState("");
  const list = items ?? [];
  const add = () => {
    const v = item.trim();
    if (v) onChange([...list, { text: v, done: false }]);
    setItem("");
  };
  return (
    <div className="space-y-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      {list.map((c, i) => (
        <label key={i} className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="accent-primary"
            checked={c.done}
            onChange={() => onChange(list.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))}
          />
          <span className={c.done ? "text-muted-foreground line-through" : ""}>{c.text}</span>
          <button
            type="button"
            className="ml-auto text-muted-foreground hover:text-destructive"
            onClick={() => onChange(list.filter((_, j) => j !== i))}
          >
            ×
          </button>
        </label>
      ))}
      <div className="flex items-center gap-2">
        <input
          className={`${field} min-w-0 flex-1`}
          aria-label={`Novo item: ${label}`}
          placeholder="Novo item"
          enterKeyHint="done"
          value={item}
          onChange={(e) => setItem(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              add();
            }
          }}
        />
        <Button type="button" variant="outline" disabled={!item.trim()} onClick={add}>
          Adicionar
        </Button>
      </div>
    </div>
  );
}

function SocialForm({ v, onChange }: { v: SocialFields; onChange: (v: SocialFields) => void }) {
  const s = (p: Partial<SocialFields>) => onChange({ ...v, ...p });
  return (
    <div className="space-y-3 rounded-lg border border-border bg-secondary/40 p-3">
      <div className="flex flex-wrap gap-1.5">
        {SOCIAL_PLATFORMS.map((p) => (
          <button
            type="button"
            key={p}
            onClick={() =>
              s({
                platforms: v.platforms.includes(p)
                  ? v.platforms.filter((x) => x !== p)
                  : [...v.platforms, p],
              })
            }
            className={`rounded-full border px-2.5 py-0.5 text-xs ${v.platforms.includes(p) ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}
          >
            {p}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <label className={lbl}>
          Formato
          <select
            className={field}
            value={v.format}
            onChange={(e) => s({ format: e.target.value })}
          >
            {SOCIAL_FORMATS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label className={lbl}>
          Etapa
          <select className={field} value={v.stage} onChange={(e) => s({ stage: e.target.value })}>
            {SOCIAL_STAGES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label className={lbl}>
          Horário
          <input
            type="time"
            className={field}
            value={v.publishTime}
            onChange={(e) => s({ publishTime: e.target.value })}
          />
        </label>
      </div>
      <textarea
        className={field}
        rows={3}
        placeholder="Legenda / copy"
        value={v.caption}
        onChange={(e) => s({ caption: e.target.value })}
      />
      <div className="grid grid-cols-2 gap-2">
        <input
          className={field}
          placeholder="#hashtags"
          value={v.hashtags}
          onChange={(e) => s({ hashtags: e.target.value })}
        />
        <input
          className={field}
          placeholder="Chamada para ação (CTA)"
          value={v.cta}
          onChange={(e) => s({ cta: e.target.value })}
        />
        <input
          className={field}
          placeholder="Link dos arquivos (Drive/Figma)"
          value={v.assetsUrl}
          onChange={(e) => s({ assetsUrl: e.target.value })}
        />
        <input
          className={field}
          placeholder="Link do post publicado"
          value={v.postUrl}
          onChange={(e) => s({ postUrl: e.target.value })}
        />
      </div>
    </div>
  );
}

function DevForm({ v, onChange }: { v: DevFields; onChange: (v: DevFields) => void }) {
  const s = (p: Partial<DevFields>) => onChange({ ...v, ...p });
  return (
    <div className="space-y-3 rounded-lg border border-border bg-secondary/40 p-3">
      <div className="grid grid-cols-2 gap-2">
        <input
          className={field}
          placeholder="Projeto"
          value={v.project}
          onChange={(e) => s({ project: e.target.value })}
        />
        <input
          className={field}
          placeholder="Cliente"
          value={v.client}
          onChange={(e) => s({ client: e.target.value })}
        />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <label className={lbl}>
          Tipo
          <select className={field} value={v.kind} onChange={(e) => s({ kind: e.target.value })}>
            {DEV_KINDS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label className={lbl}>
          Ambiente
          <select
            className={field}
            value={v.environment}
            onChange={(e) => s({ environment: e.target.value })}
          >
            {DEV_ENVS.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label className={lbl}>
          Estimativa (h)
          <input
            type="number"
            min="0"
            step="0.5"
            className={field}
            value={v.estimateHours}
            onChange={(e) => s({ estimateHours: e.target.value })}
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <input
          className={field}
          placeholder="Repositório / PR"
          value={v.repoUrl}
          onChange={(e) => s({ repoUrl: e.target.value })}
        />
        <input
          className={field}
          placeholder="Link de preview"
          value={v.previewUrl}
          onChange={(e) => s({ previewUrl: e.target.value })}
        />
      </div>
      <ChecklistField
        label="Checklist / critérios de aceite"
        items={v.checklist}
        onChange={(checklist) => s({ checklist })}
      />
    </div>
  );
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Tarefas — Rafael.dev" },
      {
        name: "description",
        content: "Gestão de tarefas com Kanban, calendário e visão dos próximos dias.",
      },
      { property: "og:title", content: "Tarefas — Rafael.dev" },
      { property: "og:description", content: "Kanban, calendário e próximos dias em um só lugar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AccountGate>
      <App />
    </AccountGate>
  ),
});

type View = "proximos" | "kanban" | "calendario";
const prio = (p: string) => PRIORITIES.find((x) => x.id === p)!;

export function App() {
  const {
    tasks,
    upsert,
    remove,
    move,
    ready,
    busy,
    error,
    notice,
    refresh,
    legacyCount,
    importLegacy,
  } = useTasks();
  const [view, setView] = useState<View>("proximos");
  const [editing, setEditing] = useState<Task | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");

  const categories = useMemo(
    () => Array.from(new Set([...DEFAULT_CATEGORIES, ...tasks.map((t) => t.category)])),
    [tasks],
  );
  const filtered = tasks.filter(
    (t) =>
      (!cat || t.category === cat) &&
      (!q || (t.title + " " + t.tags.join(" ")).toLowerCase().includes(q.toLowerCase())),
  );

  const tabs: { id: View; label: string; icon: typeof ListTodo }[] = [
    { id: "proximos", label: "Próximos dias", icon: ListTodo },
    { id: "kanban", label: "Kanban", icon: Columns3 },
    { id: "calendario", label: "Calendário", icon: CalendarDays },
  ];

  return (
    <div className="min-h-screen bg-background bg-grid">
      <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-6 py-3">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-md bg-primary text-primary-foreground">
              <Code2 className="h-4 w-4" />
            </span>
            <span className="text-lg">
              Rafael<span className="text-primary">.</span>tasks
            </span>
          </div>
          <nav className="mx-auto flex gap-1 rounded-lg border border-border bg-card p-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setView(t.id)}
                className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition ${
                  view === t.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <t.icon className="h-4 w-4" /> {t.label}
              </button>
            ))}
          </nav>
          <Button disabled={!ready || busy} onClick={() => setEditing(newTask())}>
            <Plus className="h-4 w-4" /> Nova tarefa
          </Button>
        </div>
      </header>

      <AccountControls />
      <main className="mx-auto max-w-7xl px-6 py-8">
        {!ready && !error && <p role="status">Carregando tarefas…</p>}
        {error && (
          <div
            role="alert"
            className="mb-4 rounded border border-destructive p-3 text-sm text-destructive"
          >
            {error}{" "}
            <button className="underline" onClick={() => void refresh()}>
              Atualizar tarefas
            </button>
          </div>
        )}
        {notice && (
          <p role="status" className="mb-4 text-sm text-muted-foreground">
            {notice}
          </p>
        )}
        {legacyCount > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded border p-3 text-sm">
            <span>{legacyCount} tarefas antigas encontradas neste navegador.</span>
            <Button variant="outline" disabled={!ready || busy} onClick={() => void importLegacy()}>
              Importar para minha conta
            </Button>
          </div>
        )}
        <h1 className="text-4xl font-medium tracking-tight">
          Organizando o trabalho com <span className="text-brand-gradient">intenção.</span>
        </h1>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar tarefa ou tag…"
              className="w-56 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {["", ...categories].map((c) => (
              <button
                key={c || "all"}
                onClick={() => setCat(c)}
                className={`rounded-full border px-3 py-1 text-xs transition ${
                  cat === c
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {c || "Todas"}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8" aria-busy={busy} inert={!ready || busy}>
          {view === "proximos" && <Upcoming tasks={filtered} onOpen={setEditing} onToggle={move} />}
          {view === "kanban" && (
            <Kanban
              tasks={filtered}
              onOpen={setEditing}
              onMove={move}
              onAdd={(s) => setEditing(newTask({ status: s }))}
            />
          )}
          {view === "calendario" && (
            <CalendarView
              tasks={filtered}
              onOpen={setEditing}
              onMove={move}
              onAdd={(d) => setEditing(newTask({ dueDate: d }))}
            />
          )}
        </div>
      </main>

      <TaskDialog
        task={editing}
        categories={categories}
        onClose={() => setEditing(null)}
        busy={busy}
        error={error}
        onSave={async (t) => {
          if (await upsert(t)) setEditing(null);
        }}
        onDelete={async (id) => {
          if (window.confirm("Excluir esta tarefa e seu evento vinculado?")) {
            if (await remove(id)) setEditing(null);
          }
        }}
      />
    </div>
  );
}

function TaskCard({
  t,
  onOpen,
  draggable = true,
}: {
  t: Task;
  onOpen: (t: Task) => void;
  draggable?: boolean;
}) {
  const p = prio(t.priority);
  const acc = checklistProgress(t.acceptance);
  return (
    <div
      draggable={draggable}
      onDragStart={(e) => e.dataTransfer.setData("id", t.id)}
      onClick={() => onOpen(t)}
      className="cursor-pointer rounded-lg border border-border bg-card p-3 transition hover:border-primary/60"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
          {t.category}
        </span>
        <span className={`rounded px-1.5 py-0.5 text-[10px] ${p.cls}`}>{p.label}</span>
      </div>
      <p
        className={`mt-1.5 text-sm ${t.status === "done" ? "text-muted-foreground line-through" : ""}`}
      >
        {t.title}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {t.type === "social" && t.social && (
          <span className="rounded bg-amber/15 px-1.5 py-0.5 text-[10px] text-amber">
            {t.social.platforms.join(", ") || "Social"} · {t.social.stage}
          </span>
        )}
        {t.type === "dev" && t.dev && (
          <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] text-primary">
            {t.dev.kind}
            {t.dev.checklist.length
              ? ` · ${t.dev.checklist.filter((c) => c.done).length}/${t.dev.checklist.length}`
              : ""}
          </span>
        )}
        {(t.type ?? "geral") === "geral" && acc.total > 0 && (
          <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] text-primary">
            Critérios {acc.done}/{acc.total}
          </span>
        )}
        {t.tags.map((tag) => (
          <span
            key={tag}
            className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-secondary-foreground"
          >
            #{tag}
          </span>
        ))}
        {t.dueDate && (
          <span className="ml-auto text-[11px] text-muted-foreground">
            {format(parseISO(t.dueDate), "dd MMM", { locale: ptBR })}
          </span>
        )}
      </div>
    </div>
  );
}

function Upcoming({
  tasks,
  onOpen,
  onToggle,
}: {
  tasks: Task[];
  onOpen: (t: Task) => void;
  onToggle: (id: string, p: Partial<Task>) => void;
}) {
  const todayStr = format(new Date(), "yyyy-MM-dd");
  const overdue = tasks.filter((t) => t.dueDate && t.dueDate < todayStr && t.status !== "done");
  const days = Array.from({ length: 7 }, (_, i) => addDays(new Date(), i));
  const noDate = tasks.filter((t) => !t.dueDate && t.status !== "done");

  const Row = ({ t }: { t: Task }) => (
    <div className="flex items-center gap-3 rounded-md border border-border bg-card px-3 py-2 hover:border-primary/60">
      <input
        type="checkbox"
        checked={t.status === "done"}
        onChange={(e) => onToggle(t.id, { status: e.target.checked ? "done" : "todo" })}
        className="h-4 w-4 accent-primary"
      />
      <button
        onClick={() => onOpen(t)}
        className={`min-w-0 flex-1 break-words text-left text-sm ${t.status === "done" ? "text-muted-foreground line-through" : ""}`}
      >
        {t.title}
      </button>
      {t.tags.map((g) => (
        <span key={g} className="hidden text-[11px] text-muted-foreground sm:inline">
          #{g}
        </span>
      ))}
      <span className="text-[11px] text-muted-foreground">{t.category}</span>
      <span className={`rounded px-1.5 py-0.5 text-[10px] ${prio(t.priority).cls}`}>
        {prio(t.priority).label}
      </span>
    </div>
  );

  const Section = ({
    title,
    items,
    highlight,
  }: {
    title: string;
    items: Task[];
    highlight?: string | undefined;
  }) => (
    <section>
      <h3
        className={`mb-2 flex items-center gap-2 text-sm ${highlight ?? "text-muted-foreground"}`}
      >
        {title}{" "}
        <span className="rounded bg-secondary px-1.5 text-[11px] text-muted-foreground">
          {items.length}
        </span>
      </h3>
      <div className="space-y-1.5">
        {items.length ? (
          items.map((t) => <Row key={t.id} t={t} />)
        ) : (
          <p className="text-xs text-muted-foreground/60">Nada por aqui.</p>
        )}
      </div>
    </section>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {overdue.length > 0 && (
        <div className="lg:col-span-2">
          <Section title="Atrasadas" items={overdue} highlight="text-destructive" />
        </div>
      )}
      {days.map((d, i) => {
        const key = format(d, "yyyy-MM-dd");
        const label =
          i === 0 ? "Hoje" : i === 1 ? "Amanhã" : format(d, "EEEE, dd/MM", { locale: ptBR });
        return (
          <Section
            key={key}
            title={label}
            items={tasks.filter((t) => t.dueDate === key)}
            highlight={i === 0 ? "text-primary" : undefined}
          />
        );
      })}
      <Section title="Sem data" items={noDate} />
    </div>
  );
}

function Kanban({
  tasks,
  onOpen,
  onMove,
  onAdd,
}: {
  tasks: Task[];
  onOpen: (t: Task) => void;
  onMove: (id: string, p: Partial<Task>) => void;
  onAdd: (s: Status) => void;
}) {
  const [over, setOver] = useState<Status | null>(null);
  return (
    <>
      <p className="mb-3 flex items-center gap-1.5 text-xs text-muted-foreground">
        <ArrowDownWideNarrow className="h-3.5 w-3.5" /> Em cada coluna: maior prioridade primeiro,
        depois a data mais próxima.
      </p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {STATUSES.map((s) => {
          const items = sortTasks(tasks.filter((t) => t.status === s.id));
          return (
            <div
              key={s.id}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(s.id);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => {
                onMove(e.dataTransfer.getData("id"), { status: s.id });
                setOver(null);
              }}
              className={`flex min-h-80 flex-col rounded-xl border bg-card/50 p-3 transition ${over === s.id ? "border-primary" : "border-border"}`}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm">
                  {s.label} <span className="ml-1 text-muted-foreground">{items.length}</span>
                </span>
                <button
                  onClick={() => onAdd(s.id)}
                  className="text-muted-foreground hover:text-primary"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-2">
                {items.map((t) => (
                  <TaskCard key={t.id} t={t} onOpen={onOpen} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function CalendarView({
  tasks,
  onOpen,
  onMove,
  onAdd,
}: {
  tasks: Task[];
  onOpen: (t: Task) => void;
  onMove: (id: string, p: Partial<Task>) => void;
  onAdd: (d: string) => void;
}) {
  const [month, setMonth] = useState(new Date());
  const start = startOfWeek(startOfMonth(month), { weekStartsOn: 0 });
  const end = endOfWeek(endOfMonth(month), { weekStartsOn: 0 });
  const days: Date[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);

  return (
    <div className="rounded-xl border border-border bg-card/50 p-4">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl capitalize">{format(month, "MMMM yyyy", { locale: ptBR })}</h2>
        <div className="flex gap-1">
          <Button variant="outline" size="icon" onClick={() => setMonth(subMonths(month, 1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" onClick={() => setMonth(new Date())}>
            Hoje
          </Button>
          <Button variant="outline" size="icon" onClick={() => setMonth(addMonths(month, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-border bg-border">
        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
          <div key={d} className="bg-card px-2 py-1.5 text-xs text-muted-foreground">
            {d}
          </div>
        ))}
        {days.map((d) => {
          const key = format(d, "yyyy-MM-dd");
          const items = tasks.filter((t) => t.dueDate === key);
          return (
            <div
              key={key}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => onMove(e.dataTransfer.getData("id"), { dueDate: key })}
              onDoubleClick={() => onAdd(key)}
              className={`group min-h-28 bg-card p-1.5 ${isSameMonth(d, month) ? "" : "opacity-40"}`}
            >
              <div className="mb-1 flex items-center justify-between">
                <span
                  className={`grid h-6 w-6 place-items-center rounded-full text-xs ${isToday(d) ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
                >
                  {format(d, "d")}
                </span>
                <button
                  onClick={() => onAdd(key)}
                  className="opacity-0 text-muted-foreground hover:text-primary group-hover:opacity-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-1">
                {items.map((t) => (
                  <div
                    key={t.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("id", t.id)}
                    onClick={() => onOpen(t)}
                    className={`cursor-pointer truncate rounded px-1.5 py-0.5 text-[11px] ${prio(t.priority).cls} ${t.status === "done" ? "line-through opacity-60" : ""}`}
                  >
                    {t.title}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const field =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary";

function TaskDialog({
  task,
  categories,
  onClose,
  onSave,
  onDelete,
  busy,
  error,
}: {
  busy: boolean;
  error: string;
  task: Task | null;
  categories: string[];
  onClose: () => void;
  onSave: (t: Task) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <Dialog open={!!task} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        {task && (
          <TaskForm
            busy={busy}
            error={error}
            key={task.id}
            task={task}
            categories={categories}
            onSave={onSave}
            onDelete={onDelete}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function TaskForm({
  task,
  categories,
  onSave,
  onDelete,
  busy,
  error,
}: {
  busy: boolean;
  error: string;
  task: Task;
  categories: string[];
  onSave: (t: Task) => void;
  onDelete: (id: string) => void;
}) {
  const [t, setT] = useState(task);
  const [tagInput, setTagInput] = useState("");
  const set = (p: Partial<Task>) => setT((x) => ({ ...x, ...p }));
  const addTag = () => {
    const v = tagInput.trim().replace(/^#/, "");
    if (v && !t.tags.includes(v)) set({ tags: [...t.tags, v] });
    setTagInput("");
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (t.title.trim()) onSave(t);
      }}
      className="space-y-4"
    >
      <fieldset disabled={busy} className="space-y-4">
        <DialogHeader>
          <DialogTitle>{task.title ? "Editar tarefa" : "Nova tarefa"}</DialogTitle>
        </DialogHeader>
        <input
          required
          maxLength={500}
          aria-label="Título da tarefa"
          autoFocus
          className={field}
          placeholder="Título da tarefa"
          value={t.title}
          onChange={(e) => set({ title: e.target.value })}
        />
        <textarea
          className={field}
          rows={3}
          placeholder="Descrição"
          value={t.description}
          onChange={(e) => set({ description: e.target.value })}
        />
        <div className="flex gap-1 rounded-lg border border-border p-1">
          {TASK_TYPES.map((ty) => (
            <button
              type="button"
              key={ty.id}
              onClick={() =>
                set({
                  type: ty.id,
                  social: ty.id === "social" ? (t.social ?? emptySocial()) : t.social,
                  dev: ty.id === "dev" ? (t.dev ?? emptyDev()) : t.dev,
                })
              }
              className={`flex-1 rounded-md px-2 py-1.5 text-xs ${(t.type ?? "geral") === ty.id ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              {ty.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 text-xs text-muted-foreground">
            Status
            <select
              className={field}
              value={t.status}
              onChange={(e) => set({ status: e.target.value as Status })}
            >
              {STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            Prioridade
            <select
              className={field}
              value={t.priority}
              onChange={(e) => set({ priority: e.target.value as Task["priority"] })}
            >
              {PRIORITIES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            Categoria
            <input
              list="cats"
              className={field}
              value={t.category}
              onChange={(e) => set({ category: e.target.value })}
            />
            <datalist id="cats">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            Data
            <input
              type="date"
              className={field}
              value={t.dueDate ?? ""}
              onChange={(e) => set({ dueDate: e.target.value || null })}
            />
          </label>
        </div>
        {t.type === "social" && t.social && (
          <SocialForm v={t.social} onChange={(social) => set({ social })} />
        )}
        {t.type === "dev" && t.dev && <DevForm v={t.dev} onChange={(dev) => set({ dev })} />}
        {(t.type ?? "geral") === "geral" && (
          <ChecklistField
            label="Critérios de aceite"
            items={t.acceptance}
            onChange={(acceptance) => set({ acceptance })}
          />
        )}
        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              className={field}
              placeholder="Adicionar tag e Enter"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addTag();
                }
              }}
            />
            <Button type="button" variant="outline" onClick={addTag}>
              Tag
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {t.tags.map((g) => (
              <button
                type="button"
                key={g}
                onClick={() => set({ tags: t.tags.filter((x) => x !== g) })}
                className="rounded-full bg-primary/15 px-2 py-0.5 text-xs text-primary hover:bg-destructive/15 hover:text-destructive"
              >
                #{g} ×
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-1 accent-primary"
            checked={t.syncCalendar ?? true}
            onChange={(e) => set({ syncCalendar: e.target.checked })}
          />
          <span>
            Enviar para minha agenda pessoal
            <span className="block text-xs text-muted-foreground">
              Requer uma data. Sem horário, evento de dia inteiro.
            </span>
          </span>
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex justify-between pt-2">
          {task.title ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => onDelete(t.id)}
              className="text-destructive"
            >
              <Trash2 className="h-4 w-4" /> Excluir
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" disabled={busy}>
            {busy ? "Salvando…" : "Salvar"}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
