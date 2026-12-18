import type { AttendanceRecord } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { ESTAMENTOS, estamentoOf } from "@/lib/groups";
import { ShapeMark } from "@/components/shape-mark";

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
}

export function LiveRoster({
  present,
  checkedOut,
}: {
  present: AttendanceRecord[];
  checkedOut: AttendanceRecord[];
}) {
  const sortedPresent = [...present].sort((a, b) => a.displayName.localeCompare(b.displayName));
  const sortedOut = [...checkedOut].sort((a, b) => a.displayName.localeCompare(b.displayName));

  return (
    <div className="space-y-6">
      <section aria-labelledby="roster-presentes">
        <div className="mb-2 flex items-center justify-between">
          <h3 id="roster-presentes" className="text-base font-bold">Presentes</h3>
          <Badge variant="secondary">{sortedPresent.length}</Badge>
        </div>
        {sortedPresent.length === 0 ? (
          <p className="text-sm text-muted-foreground">Todavía no hay asistentes. Aparecerán aquí al registrar su asistencia.</p>
        ) : (
          <ul className="max-h-80 divide-y overflow-y-auto border-y">
            {sortedPresent.map((p) => {
              const key = estamentoOf(p.group);
              return (
                <li key={p.userId} className="flex items-center gap-2 py-2 text-sm">
                  <ShapeMark estamento={key} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{p.displayName}</span>
                    <span className="block text-xs text-muted-foreground">{ESTAMENTOS[key].short}</span>
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {p.modality === "online" ? "Online" : "Presencial"} · {timeLabel(p.timestamp)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {sortedOut.length > 0 && (
        <section aria-labelledby="roster-retirades">
          <div className="mb-2 flex items-center justify-between">
            <h3 id="roster-retirades" className="text-base font-bold">Retirades</h3>
            <Badge variant="outline">{sortedOut.length}</Badge>
          </div>
          <ul className="max-h-40 divide-y overflow-y-auto border-y">
            {sortedOut.map((p) => (
              <li key={p.userId} className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
                <ShapeMark estamento={estamentoOf(p.group)} filled={false} />
                <span className="min-w-0 flex-1 truncate">{p.displayName}</span>
                {p.checkedOutAt && <span className="text-xs tabular-nums">Se retiró a las {timeLabel(p.checkedOutAt)}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
