import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";

export function AccountGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"loading" | "login" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const check = () => {
    setState("loading");
    api<{ authenticated: boolean }>("session")
      .then((s) => setState(s.authenticated ? "ready" : "login"))
      .catch(() => {
        setError("Não foi possível acessar o servidor. Confira sua conexão.");
        setState("error");
      });
  };
  useEffect(check, []);
  if (state === "ready") return children;
  return (
    <main className="min-h-screen bg-background text-foreground grid place-items-center p-6">
      <form
        className="w-full max-w-sm space-y-4 rounded-xl border bg-card p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await api("login", { email, password });
            setPassword("");
            setState("ready");
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <h1 className="text-2xl">Rafael.tasks</h1>
        {state === "loading" ? (
          <p role="status">Conectando…</p>
        ) : state === "error" ? (
          <>
            <p role="alert">{error}</p>
            <Button type="button" onClick={check}>
              Tentar novamente
            </Button>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">Entre para acessar suas tarefas.</p>
            <label className="block text-sm">
              E-mail
              <input
                required
                type="email"
                autoComplete="username"
                className="mt-1 w-full rounded border bg-background p-2"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              Senha
              <input
                required
                type="password"
                autoComplete="current-password"
                className="mt-1 w-full rounded border bg-background p-2"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button className="w-full" disabled={busy}>
              {busy ? "Entrando…" : "Entrar"}
            </Button>
          </>
        )}
      </form>
    </main>
  );
}
