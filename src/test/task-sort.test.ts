import { describe, expect, it } from "vitest";
import { newTask, sortTasks, type Task } from "@/lib/tasks";

const t = (p: Partial<Task>): Task => newTask(p);

describe("sortTasks (ordem do Kanban)", () => {
  it("coloca prioridade maior primeiro, mesmo com data mais longe", () => {
    const out = sortTasks([
      t({ id: "a", title: "baixa hoje", priority: "baixa", dueDate: "2026-11-06" }),
      t({ id: "b", title: "urgente semana que vem", priority: "urgente", dueDate: "2026-11-20" }),
      t({ id: "c", title: "alta amanhã", priority: "alta", dueDate: "2026-11-07" }),
      t({ id: "d", title: "media depois", priority: "media", dueDate: "2026-11-08" }),
    ]).map((x) => x.id);
    expect(out).toEqual(["b", "c", "d", "a"]);
  });

  it("na mesma prioridade, vence a data mais próxima", () => {
    const out = sortTasks([
      t({ id: "longe", priority: "alta", dueDate: "2026-12-01" }),
      t({ id: "perto", priority: "alta", dueDate: "2026-11-06" }),
      t({ id: "meio", priority: "alta", dueDate: "2026-11-15" }),
    ]).map((x) => x.id);
    expect(out).toEqual(["perto", "meio", "longe"]);
  });

  it("joga tarefas sem data para o fim da coluna", () => {
    const out = sortTasks([
      t({ id: "sem-data", priority: "urgente", dueDate: null }),
      t({ id: "com-data", priority: "urgente", dueDate: "2026-11-30" }),
    ]).map((x) => x.id);
    expect(out).toEqual(["com-data", "sem-data"]);
  });

  it("mantém o array original intacto", () => {
    const input = [t({ id: "x", priority: "baixa" }), t({ id: "y", priority: "urgente" })];
    sortTasks(input);
    expect(input.map((x) => x.id)).toEqual(["x", "y"]);
  });
});
