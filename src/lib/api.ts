let csrf = "";
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api<T>(action: string, body?: unknown, method = "POST"): Promise<T> {
  const response = await fetch(`/api/index.php?action=${encodeURIComponent(action)}`, {
    method: body === undefined ? "GET" : method,
    credentials: "same-origin",
    cache: "no-store",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => ({ error: "Resposta inválida do servidor." }));
  if (!response.ok)
    throw new ApiError(data.error || "Não foi possível completar a operação.", response.status);
  if (data.csrf) csrf = data.csrf;
  return data as T;
}
