import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";

type CalendarStatus = {
  configured: boolean;
  connected: boolean;
  calendar: string;
  account?: string | null;
};
export function AccountControls() {
  const [calendar, setCalendar] = useState<CalendarStatus | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(true);
  useEffect(() => {
    api<CalendarStatus>("calendar-status")
      .then(setCalendar)
      .catch(() => setMessage("Não foi possível consultar a agenda."));
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const connect = async () => {
    setBusy(true);
    setMessage("");
    try {
      const { url } = await api<{ url: string }>("google-connect", {});
      window.location.assign(url);
    } catch (error) {
      setMessage((error as Error).message);
      setBusy(false);
    }
  };
  const sync = async () => {
    setBusy(true);
    setMessage("");
    try {
      let result: { warning: string | null; remaining: number };
      do {
        result = await api("calendar-sync", {});
        if (result.warning) break;
      } while (result.remaining > 0);
      setMessage(result.warning || "Agenda sincronizada.");
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <aside
      aria-label="Conta e agenda"
      className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-6 pt-4 text-sm"
    >
      {!online && (
        <p role="status" className="w-full text-amber">
          Sem conexão. Conecte-se à internet para acessar e salvar suas tarefas.
        </p>
      )}
      <span className="min-w-0 break-all text-muted-foreground">
        {calendar
          ? calendar.connected
            ? `Agenda conectada: ${calendar.account || calendar.calendar}`
            : "Agenda não conectada"
          : "Consultando agenda…"}
      </span>
      <Button
        size="sm"
        variant="outline"
        disabled={busy || !online || !calendar?.configured}
        onClick={() => void connect()}
      >
        {calendar?.connected ? "Reconectar Google" : "Conectar Google pessoal"}
      </Button>
      {calendar && !calendar.configured && (
        <span className="text-xs text-muted-foreground">
          OAuth do Google ainda não configurado no servidor.
        </span>
      )}
      {calendar?.connected && (
        <Button size="sm" variant="outline" disabled={busy || !online} onClick={() => void sync()}>
          {busy ? "Sincronizando…" : "Sincronizar pendências"}
        </Button>
      )}
      <Button
        size="sm"
        variant="ghost"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await api("logout", {});
            window.location.reload();
          } catch {
            setMessage("Não foi possível sair. Tente novamente.");
            setBusy(false);
          }
        }}
      >
        Sair
      </Button>
      {message && (
        <p role="status" className="w-full text-xs">
          {message}
        </p>
      )}
    </aside>
  );
}
