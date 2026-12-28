import { useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { checkForUpdate, dismissUpdate, installUpdate, type AppUpdate } from "@/lib/atualizacao";

/**
 * Aviso discreto de nova versão, verificado ao abrir o app no Android.
 * Na web e sem atualização disponível, não renderiza nada.
 */
export function UpdateBanner() {
  const [update, setUpdate] = useState<AppUpdate | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    void checkForUpdate().then((found) => {
      if (active) setUpdate(found);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!update) return null;

  const startUpdate = async () => {
    setDownloading(true);
    try {
      await installUpdate(update);
      toast("Download concluído. Confirme a instalação para atualizar.");
      setUpdate(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      toast.error(message || "Não foi possível baixar a atualização. Tente de novo.");
    } finally {
      setDownloading(false);
    }
  };

  const dismiss = () => {
    dismissUpdate(update.version);
    setUpdate(null);
  };

  return (
    <div
      role="status"
      className="mx-4 mt-3 flex items-center gap-3 rounded-2xl bg-secondary px-4 py-3"
    >
      <Download className="h-6 w-6 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Nova versão disponível</p>
        <p className="truncate text-sm text-muted-foreground">
          {downloading
            ? "Baixando a atualização…"
            : `Ws Music ${update.version} já pode ser instalado.`}
        </p>
      </div>
      <Button
        variant="music"
        size="free"
        onClick={dismiss}
        disabled={downloading}
        className="shrink-0 px-2 py-2 text-sm font-semibold text-muted-foreground"
      >
        Depois
      </Button>
      <Button
        variant="music"
        size="free"
        onClick={() => void startUpdate()}
        disabled={downloading}
        className="flex shrink-0 items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-sm font-bold"
      >
        {downloading && <RefreshCw className="h-4 w-4 animate-spin" />}
        Atualizar
      </Button>
    </div>
  );
}
