import { liveQueryInterval } from "@/lib/realtime";
import { useEffect, useMemo, useState } from "react";
import {
  useListSpeakingTurns,
  getListSpeakingTurnsQueryKey,
  type SpeakingTurn,
} from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { computeRemaining } from "@/components/speaking-timer";

function formatClock(seconds: number): string {
  const sign = seconds < 0 ? "-" : "";
  const abs = Math.abs(seconds);
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  return `${sign}${m}:${s.toString().padStart(2, "0")}`;
}

function isMine(turn: SpeakingTurn, currentUserId?: number): boolean {
  if (!currentUserId) return false;
  if (turn.userId === currentUserId) return true;
  return turn.participants?.some((p) => p.userId === currentUserId) ?? false;
}

/**
 * Quién tiene la palabra, con su reloj sincronizado. Lo ve toda persona presente;
 * si la palabra es de quien mira, el aviso lo dice con letras grandes y borde de tinta.
 * `live` indica si la sincronización en vivo está conectada.
 */
export function CurrentSpeaker({
  sessionId,
  currentUserId,
  live = false,
}: {
  sessionId: number;
  currentUserId?: number;
  live?: boolean;
}) {
  const { data: turns } = useListSpeakingTurns(sessionId, {
    query: {
      enabled: !!sessionId,
      refetchInterval: liveQueryInterval,
      queryKey: getListSpeakingTurnsQueryKey(sessionId),
    },
  });

  const current = useMemo(
    () => (turns ?? []).find((t) => t.status === "hablando") ?? null,
    [turns],
  );

  const isRunning = !!current?.startedAt;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!isRunning) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [isRunning]);

  const connection = (
    <p className="text-xs text-muted-foreground">
      {live ? "Se actualiza en vivo." : "Se actualiza cada 30 segundos."}
    </p>
  );

  if (!current) {
    return (
      <section aria-label="Palabra" className="border border-dashed p-5">
        <p className="text-lg font-bold">Nadie tiene la palabra</p>
        <p className="text-sm text-muted-foreground">La Mesa todavía no concede el uso de la palabra.</p>
        {connection}
      </section>
    );
  }

  const remaining = computeRemaining(current, now);
  const overtime = remaining < 0;
  const mine = isMine(current, currentUserId);
  const collective = current.kind === "colectiva";
  const state = overtime ? "Tiempo excedido" : isRunning ? "Tiempo restante" : "En pausa";

  return (
    <section aria-label="Palabra" className={`bg-card p-5 ${mine ? "border-2 border-foreground" : "border"}`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          {mine ? (
            <>
              <p className="font-display text-3xl font-bold leading-tight">Tienes la palabra</p>
              <p className="text-sm text-muted-foreground">
                {collective ? `Palabra colectiva${current.faculty ? `, ${current.faculty}` : ""}` : "Es tu turno para intervenir ante el pleno."}
              </p>
            </>
          ) : (
            <>
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                En el uso de la palabra
                {collective && <Badge variant="secondary">Colectiva</Badge>}
              </p>
              <p className="font-display text-2xl font-bold leading-tight">{current.label}</p>
              {collective && current.participants && current.participants.length > 0 && (
                <p className="text-sm text-muted-foreground">{current.participants.map((p) => p.displayName).join(", ")}</p>
              )}
            </>
          )}
        </div>
        <div className="text-right">
          <p className={`font-display text-[40px] font-bold leading-none tabular-nums ${overtime ? "text-destructive" : ""}`}>
            {formatClock(remaining)}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{state}</p>
        </div>
      </div>
      <div className="mt-3">{connection}</div>
    </section>
  );
}
