import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";

export type Status = "todo" | "doing" | "review" | "done";
export type Priority = "baixa" | "media" | "alta" | "urgente";

export type TaskType = "geral" | "social" | "dev";

export const TASK_TYPES: { id: TaskType; label: string }[] = [
  { id: "geral", label: "Geral" },
  { id: "social", label: "Post de rede social" },
  { id: "dev", label: "Desenvolvimento" },
];

export const SOCIAL_PLATFORMS = ["Instagram", "LinkedIn", "YouTube", "TikTok", "X", "Blog"];
export const SOCIAL_FORMATS = [
  "Feed",
  "Carrossel",
  "Reels/Shorts",
  "Stories",
  "Vídeo longo",
  "Artigo",
];
export const SOCIAL_STAGES = [
  "Ideia",
  "Roteiro",
  "Design/Gravação",
  "Aprovação",
  "Agendado",
  "Publicado",
];
export const DEV_KINDS = ["Feature", "Bug", "Melhoria", "Refatoração", "Deploy", "Reunião"];
export const DEV_ENVS = ["Local", "Staging", "Produção"];

export interface SocialFields {
  platforms: string[];
  format: string;
  stage: string;
  caption: string;
  hashtags: string;
  cta: string;
  assetsUrl: string;
  publishTime: string;
  postUrl: string;
}

export interface ChecklistItem {
  text: string;
  done: boolean;
}

export interface DevFields {
  project: string;
  client: string;
  kind: string;
  environment: string;
  estimateHours: string;
  repoUrl: string;
  previewUrl: string;
  checklist: ChecklistItem[];
}

// Itens de aceite: quantos já foram cumpridos e quantos existem no total.
export function checklistProgress(items: ChecklistItem[] | undefined) {
  const list = items ?? [];
  return { done: list.filter((i) => i.done).length, total: list.length };
}

export const emptySocial = (): SocialFields => ({
  platforms: [],
  format: "Feed",
  stage: "Ideia",
  caption: "",
  hashtags: "",
  cta: "",
  assetsUrl: "",
  publishTime: "",
  postUrl: "",
});
export const emptyDev = (): DevFields => ({
  project: "",
  client: "",
  kind: "Feature",
  environment: "Local",
  estimateHours: "",
  repoUrl: "",
  previewUrl: "",
  checklist: [],
});

export interface Task {
  id: string;
  _version?: number;
  syncCalendar?: boolean;
  type?: TaskType;
  social?: SocialFields | undefined;
  dev?: DevFields | undefined;
  acceptance?: ChecklistItem[] | undefined; // critérios de aceite (tipo Geral)
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  category: string;
  tags: string[];
  dueDate: string | null; // yyyy-MM-dd
  createdAt: number;
}

export const STATUSES: { id: Status; label: string }[] = [
  { id: "todo", label: "A fazer" },
  { id: "doing", label: "Em andamento" },
  { id: "review", label: "Revisão" },
  { id: "done", label: "Concluído" },
];

export const PRIORITIES: { id: Priority; label: string; cls: string }[] = [
  { id: "baixa", label: "Baixa", cls: "bg-muted text-muted-foreground" },
  { id: "media", label: "Média", cls: "bg-primary/15 text-primary" },
  { id: "alta", label: "Alta", cls: "bg-amber/15 text-amber" },
  { id: "urgente", label: "Urgente", cls: "bg-destructive/15 text-destructive" },
];

export const DEFAULT_CATEGORIES = ["Desenvolvimento", "IA", "Marketing", "Pessoal", "Clientes"];

const prioRank = (p: Priority) => PRIORITIES.findIndex((x) => x.id === p);

// Maior prioridade primeiro; empate -> vence quem vence antes; sem data vai para o fim.
export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const p = prioRank(b.priority) - prioRank(a.priority);
    if (p !== 0) return p;
    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;
    return a.createdAt - b.createdAt;
  });
}

const KEY = "rafaeldev-tasks-v1";

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [legacy, setLegacy] = useState<Task[]>([]);
  const locked = useRef(false);
  const refreshing = useRef(false);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    if (locked.current || refreshing.current) return;
    refreshing.current = true;
    const startedAt = generation.current;
    try {
      const data = await api<{ tasks: Task[] }>("tasks");
      if (!locked.current && startedAt === generation.current) {
        setTasks(data.tasks);
        setError("");
        setReady(true);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      refreshing.current = false;
    }
  }, []);
  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(KEY) || "[]");
      const imported: unknown = JSON.parse(localStorage.getItem(KEY + "-imported") || "[]");
      const importedIds = new Set(Array.isArray(imported) ? imported : []);
      if (Array.isArray(stored))
        setLegacy(
          stored.filter(
            (t) =>
              t &&
              typeof t.id === "string" &&
              typeof t.title === "string" &&
              !importedIds.has(t.id),
          ),
        );
    } catch {
      setError("Não foi possível ler as tarefas antigas deste navegador.");
    }
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 60000);
    const focus = () => {
      void refresh();
    };
    window.addEventListener("focus", focus);
    window.addEventListener("online", focus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", focus);
      window.removeEventListener("online", focus);
    };
  }, [refresh]);
  const mutate = async (action: "save" | "delete", task: Task): Promise<boolean> => {
    if (locked.current) return false;
    generation.current++;
    locked.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const data = await api<{ task: Task; warning: string | null }>(action, task);
      setTasks((previous) =>
        action === "delete"
          ? previous.filter((t) => t.id !== task.id)
          : previous.some((t) => t.id === task.id)
            ? previous.map((t) => (t.id === task.id ? data.task : t))
            : [...previous, data.task],
      );
      setNotice(data.warning || (action === "delete" ? "Tarefa excluída." : "Tarefa salva."));
      return true;
    } catch (err) {
      setError((err as Error).message);
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  const importLegacy = async () => {
    if (locked.current || !ready) return;
    generation.current++;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      const existing = new Set(tasks.map((t) => t.id));
      for (const task of legacy) {
        if (!existing.has(task.id)) await api("save", { ...task, _version: 0 });
      }
      const previous: unknown = JSON.parse(localStorage.getItem(KEY + "-imported") || "[]");
      localStorage.setItem(
        KEY + "-imported",
        JSON.stringify([
          ...new Set([...(Array.isArray(previous) ? previous : []), ...legacy.map((t) => t.id)]),
        ]),
      );
      setLegacy([]);
      setNotice("Tarefas importadas. A cópia local foi preservada.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      locked.current = false;
      setBusy(false);
      await refresh();
    }
  };
  return {
    tasks,
    ready,
    busy,
    error,
    notice,
    refresh,
    legacyCount: legacy.length,
    importLegacy,
    upsert: (task: Task) => mutate("save", task),
    remove: (id: string) => {
      const task = tasks.find((t) => t.id === id);
      return task ? mutate("delete", task) : Promise.resolve(false);
    },
    move: (id: string, patch: Partial<Task>) => {
      const task = tasks.find((t) => t.id === id);
      if (task) void mutate("save", { ...task, ...patch });
    },
  };
}

export function newTask(partial: Partial<Task> = {}): Task {
  return {
    id: crypto.randomUUID(),
    title: "",
    description: "",
    status: "todo",
    priority: "media",
    category: DEFAULT_CATEGORIES[0]!,
    tags: [],
    acceptance: [],
    syncCalendar: true,
    dueDate: null,
    createdAt: Date.now(),
    ...partial,
  };
}
