import { describe, expect, it } from "vitest";
import { checklistProgress, newTask, type ChecklistItem } from "@/lib/tasks";

const items: ChecklistItem[] = [
  { text: "Rodar sem erros no console", done: true },
  { text: "Responsivo no celular", done: false },
  { text: "Aprovado pelo cliente", done: false },
];

describe("critérios de aceite", () => {
  it("conta quantos critérios já foram cumpridos", () => {
    expect(checklistProgress(items)).toEqual({ done: 1, total: 3 });
  });

  it("trata tarefa geral sem critérios como 0 de 0", () => {
    expect(checklistProgress(undefined)).toEqual({ done: 0, total: 0 });
  });

  it("tarefa geral nova já traz a lista de critérios vazia", () => {
    expect(newTask({ title: "X" }).acceptance).toEqual([]);
  });
});
