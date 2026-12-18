import type { AttendanceList } from "@workspace/api-client-react";
import { Check, Minus } from "lucide-react";
import { RealtimeStatusBadge } from "@/components/realtime-status-badge";
import { Button } from "@/components/ui/button";
import { FASE_LABEL, QUORUM_MINIMO, type Fase } from "./shared";

/** Franja fija: quórum ponderado, fase y conexión siempre a la vista mientras se conduce. */
export function StatusStrip({ attendance, failed, onRetry, fase, detalle }: {
  attendance: AttendanceList | undefined;
  failed: boolean;
  onRetry: () => void;
  fase: Fase;
  detalle?: string;
}) {
  const presente = attendance?.presentWeight ?? 0;
  const total = attendance?.totalWeight ?? 0;
  const hayQuorum = total > 0 && presente >= total * QUORUM_MINIMO;

  return (
    <div className="sticky top-0 z-30 mb-6 border-y-2 border-foreground bg-card">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 px-1 py-2">
        {!attendance ? (
          <p className="flex flex-wrap items-center gap-x-2 text-sm" role={failed ? "alert" : "status"}>
            <span className="text-muted-foreground">Quórum</span>
            <span className="font-bold">{failed ? "No disponible: no se pudo cargar la asistencia" : "Calculando…"}</span>
            {failed && <Button size="sm" variant="outline" onClick={onRetry}>Reintentar</Button>}
          </p>
        ) : (
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-sm text-muted-foreground">Quórum</span>
          <span className="font-display text-2xl font-bold tabular-nums">{presente.toFixed(2)}</span>
          <span className="text-sm tabular-nums text-muted-foreground">de {total.toFixed(2)}</span>
          <span className="flex items-center gap-1 text-sm font-bold">
            {hayQuorum ? <Check className="h-4 w-4" aria-hidden="true" /> : <Minus className="h-4 w-4" aria-hidden="true" />}
            {hayQuorum ? "Hay quórum" : "Sin quórum"}
          </span>
          {failed && <span role="alert" className="text-sm font-medium text-abstencion">Dato sin actualizar</span>}
        </p>
        )}
        <p className="text-sm">
          <span className="text-muted-foreground">Fase: </span>
          <span className="font-bold">{FASE_LABEL[fase]}</span>
          {detalle && <span className="text-muted-foreground"> · {detalle}</span>}
        </p>
        <RealtimeStatusBadge className="sm:ml-auto" />
      </div>
    </div>
  );
}
