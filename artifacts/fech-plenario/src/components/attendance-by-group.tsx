import { ESTAMENTOS, buildGroupStats, type Person } from "@/lib/groups";
import { ShapeMark } from "@/components/shape-mark";

/** Asistencia por estamento: forma y nombre, personas presentes y ponderación. */
export function AttendanceByGroup({
  present,
  absent,
  variant = "full",
}: {
  present: Person[];
  absent: Person[];
  variant?: "full" | "compact";
}) {
  const stats = buildGroupStats(present, absent);

  if (stats.length === 0) {
    return <p className="text-sm text-muted-foreground">Todavía no hay miembres registrades.</p>;
  }

  if (variant === "compact") {
    return (
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {stats.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <ShapeMark estamento={s.key} />
            <span className="font-medium">{ESTAMENTOS[s.key].short}</span>
            <span className="tabular-nums text-muted-foreground">{s.presentCount} de {s.totalCount}</span>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul className="divide-y">
      {stats.map((s) => {
        const pct = s.totalCount > 0 ? (s.presentCount / s.totalCount) * 100 : 0;
        return (
          <li key={s.key} className="py-3 first:pt-0 last:pb-0">
            <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
              <span className="flex items-center gap-2 font-medium">
                <ShapeMark estamento={s.key} size={16} />
                {ESTAMENTOS[s.key].label}
              </span>
              <span className="tabular-nums text-muted-foreground">
                {s.presentCount} de {s.totalCount} personas · ponderación {s.presentWeight.toFixed(2)} de {s.totalWeight.toFixed(2)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden border bg-muted" aria-hidden="true">
              <div className="h-full bg-estamento" style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
