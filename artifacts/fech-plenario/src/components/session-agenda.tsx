import type { AgendaPoint } from "@workspace/api-client-react";

export function formatMinutes(min: number | null | undefined): string | null {
  if (min === null || min === undefined || min <= 0) return null;
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

/** Número de punto de la tabla: 01, 02, 03. */
export function PointNumber({ index }: { index: number }) {
  return <span className="mr-4 w-10 shrink-0 font-display text-[28px] font-bold leading-none tabular-nums">{String(index + 1).padStart(2, "0")}</span>;
}

export function SessionAgenda({ points }: { points: AgendaPoint[] }) {
  const sorted = [...points].sort((a, b) => a.position - b.position || a.id - b.id);

  if (sorted.length === 0) {
    return <p className="text-sm text-muted-foreground">La Mesa todavía no publica puntos para la tabla.</p>;
  }

  const totalLabel = formatMinutes(sorted.reduce((sum, p) => sum + (p.estimatedMinutes ?? 0), 0));

  return (
    <div>
      <ol className="divide-y border-y">
        {sorted.map((p, i) => (
          <li key={p.id} className="flex items-center py-3">
            <PointNumber index={i} />
            <span className="min-w-0 flex-1 text-lg leading-tight">{p.title}</span>
            <span className="ml-3 whitespace-nowrap text-sm tabular-nums text-muted-foreground">
              {formatMinutes(p.estimatedMinutes) ?? "Sin duración"}
            </span>
          </li>
        ))}
      </ol>
      {totalLabel && (
        <p className="mt-2 text-right text-sm text-muted-foreground">
          Tiempo estimado total: <span className="font-medium tabular-nums text-foreground">{totalLabel}</span>
        </p>
      )}
    </div>
  );
}
