import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallApp() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [help, setHelp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    const display = window.matchMedia("(display-mode: standalone)");
    const update = () =>
      setInstalled(
        display.matches || !!(navigator as Navigator & { standalone?: boolean }).standalone,
      );
    const offer = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const complete = () => {
      setInstalled(true);
      setPrompt(null);
      setHelp(false);
    };
    update();
    setIos(
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
    );
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", complete);
    display.addEventListener("change", update);
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", complete);
      display.removeEventListener("change", update);
    };
  }, []);
  if (installed) return null;
  return (
    <>
      <div className="border-b border-border bg-card px-4 py-2 text-right">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={async () => {
            if (!prompt) {
              setHelp(true);
              return;
            }
            setBusy(true);
            try {
              await prompt.prompt();
              await prompt.userChoice;
            } catch {
              setHelp(true);
            } finally {
              setPrompt(null);
              setBusy(false);
            }
          }}
        >
          <Download aria-hidden="true" className="h-4 w-4" />
          Instalar aplicativo
        </Button>
      </div>
      <Dialog open={help} onOpenChange={setHelp}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Instalar Rafael.tasks</DialogTitle>
            <DialogDescription>
              Adicione o aplicativo à tela inicial para acessá-lo com facilidade.
            </DialogDescription>
          </DialogHeader>
          {ios ? (
            <p className="text-sm">
              Abra este endereço no Safari, toque em Compartilhar e escolha “Adicionar à Tela de
              Início”. Confirme em “Adicionar”.
            </p>
          ) : (
            <p className="text-sm">
              No Chrome ou Samsung Internet, abra o menu do navegador e procure “Instalar
              aplicativo” ou “Adicionar à tela inicial”. No computador, procure o ícone de
              instalação na barra de endereço ou a opção de instalar no menu.
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Se abriu por um link em outro aplicativo, use a opção de abrir no navegador. A
            instalação depende do suporte do navegador; acessar e editar tarefas continua exigindo
            internet.
          </p>
          <Button type="button" onClick={() => setHelp(false)}>
            Entendi
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
