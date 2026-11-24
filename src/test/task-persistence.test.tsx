import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api";
import { newTask, useTasks } from "@/lib/tasks";

vi.mock("@/lib/api", () => ({ api: vi.fn() }));
const request = vi.mocked(api);
beforeEach(() => {
  request.mockReset();
  localStorage.clear();
});
afterEach(cleanup);

describe("persistência remota", () => {
  it("não inventa tarefas quando o servidor falha", async () => {
    request.mockRejectedValue(new Error("Sem conexão"));
    const { result } = renderHook(useTasks);
    await waitFor(() => expect(result.current.error).toBe("Sem conexão"));
    expect(result.current.tasks).toEqual([]);
    expect(result.current.ready).toBe(false);
  });

  it("preserva a tarefa e sua versão se o salvamento falhar", async () => {
    const task = newTask({ title: "Original", _version: 3 });
    request.mockResolvedValueOnce({ tasks: [task] }).mockRejectedValueOnce(new Error("Conflito"));
    const { result } = renderHook(useTasks);
    await waitFor(() => expect(result.current.ready).toBe(true));
    let saved: boolean | undefined;
    await act(async () => {
      saved = await result.current.upsert({ ...task, title: "Alterada" });
    });
    expect(saved).toBe(false);
    expect(result.current.tasks[0]).toEqual(task);
    expect(result.current.error).toBe("Conflito");
  });

  it("mantém o resultado salvo mesmo se uma leitura antiga chegar depois", async () => {
    const task = newTask({ title: "Original", _version: 1 });
    const updated = { ...task, title: "Nova", _version: 2 };
    let finishRead!: (data: unknown) => void;
    request
      .mockResolvedValueOnce({ tasks: [task] })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishRead = resolve;
          }),
      )
      .mockResolvedValueOnce({ task: updated, warning: null });
    const { result } = renderHook(useTasks);
    await waitFor(() => expect(result.current.ready).toBe(true));
    act(() => {
      void result.current.refresh();
    });
    await act(async () => {
      await result.current.upsert({ ...task, title: "Nova" });
    });
    await act(async () => {
      finishRead({ tasks: [task] });
    });
    expect(result.current.tasks).toEqual([updated]);
  });

  it("preserva gravação confirmada quando a agenda fica pendente", async () => {
    const task = newTask({ title: "Reunião", _version: 1 });
    request
      .mockResolvedValueOnce({ tasks: [] })
      .mockResolvedValueOnce({ task, warning: "Agenda pendente" });
    const { result } = renderHook(useTasks);
    await waitFor(() => expect(result.current.ready).toBe(true));
    await act(async () => {
      expect(await result.current.upsert(task)).toBe(true);
    });
    expect(result.current.tasks).toEqual([task]);
    expect(result.current.notice).toBe("Agenda pendente");
  });

  it("só importa dados locais por ação explícita e mantém a cópia", async () => {
    const task = newTask({ title: "Legada" });
    localStorage.setItem("rafaeldev-tasks-v1", JSON.stringify([task]));
    request
      .mockResolvedValueOnce({ tasks: [] })
      .mockResolvedValueOnce({ task })
      .mockResolvedValueOnce({ tasks: [task] });
    const { result } = renderHook(useTasks);
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(request).toHaveBeenCalledTimes(1);
    expect(result.current.legacyCount).toBe(1);
    await act(async () => {
      await result.current.importLegacy();
    });
    expect(request).toHaveBeenCalledWith("save", { ...task, _version: 0 });
    expect(localStorage.getItem("rafaeldev-tasks-v1")).toBe(JSON.stringify([task]));
  });
});
