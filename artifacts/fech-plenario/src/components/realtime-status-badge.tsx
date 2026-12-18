import { useRealtimeStatus } from "@/hooks/use-realtime-status";
import { cn } from "@/lib/utils";

const CONFIG = {
  polling: {
    label: "Actualización periódica",
    dot: "bg-muted-foreground",
    title: "Se consultan los datos cada 3–4 segundos mientras esta pestaña está visible",
  },
  connected: {
    label: "En vivo",
    dot: "bg-favor",
    title: "Actualizaciones en tiempo real activas",
  },
  reconnecting: {
    label: "Reconectando…",
    dot: "bg-abstencion",
    title: "Conexión en vivo interrumpida; reintentando. Mientras tanto se actualiza más lento.",
  },
  disconnected: {
    label: "Sin conexión en vivo",
    dot: "bg-destructive",
    title: "No se pudo restablecer la conexión en vivo. Los datos se actualizan más lento.",
  },
} as const;

export function RealtimeStatusBadge({ className }: { className?: string }) {
  const status = useRealtimeStatus();
  const config = CONFIG[status];

  return (
    <span
      role="status"
      aria-live="polite"
      title={config.title}
      className={cn(
        "inline-flex items-center gap-1.5 text-xs text-muted-foreground",
        className,
      )}
    >
      <span className={cn("h-2 w-2 rounded-full", config.dot)} aria-hidden="true" />
      {config.label}
    </span>
  );
}
