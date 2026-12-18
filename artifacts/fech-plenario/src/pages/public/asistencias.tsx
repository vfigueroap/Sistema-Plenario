
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ShapeMark } from "@/components/shape-mark";
import { ESTAMENTOS, ESTAMENTO_ORDER, type EstamentoKey } from "@/lib/groups";
import type { MemberAttendance } from "./data";

export function Asistencias({ attendance }: { attendance: MemberAttendance[] }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<EstamentoKey | "todos">("todos");
  const query = search.trim().toLocaleLowerCase("es");
  const shown = attendance.filter((m) => (filter === "todos" || m.estamento === filter)
    && [m.name, m.group ?? "", ESTAMENTOS[m.estamento].label].some((value) => value.toLocaleLowerCase("es").includes(query)));

  if (!attendance.length) return <p>Aún no hay registros de asistencia en sesiones cerradas. Consulta la pestaña Sesiones cuando se publique un registro.</p>;

  return (
    <div className="space-y-3">
      <label htmlFor="attendance-search" className="block text-sm font-medium">Buscar por nombre o estamento</label>
      <Input id="attendance-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por estamento">
        {(["todos", ...ESTAMENTO_ORDER] as const).map((k) => {
          const count = k === "todos" ? attendance.length : attendance.filter((m) => m.estamento === k).length;
          if (!count && filter !== k) return null;
          return (
            <Button key={k} variant="outline" aria-pressed={filter === k} className="aria-pressed:border-foreground aria-pressed:bg-muted"
              onClick={() => setFilter(k)}>
              {k !== "todos" && <ShapeMark estamento={k} />}
              {k === "todos" ? "Todos" : ESTAMENTOS[k].short} ({count})
            </Button>
          );
        })}
      </div>
      {!shown.length && <p>No hay integrantes que coincidan. Cambia la búsqueda o el estamento.</p>}
      <ul className="divide-y divide-border border-y border-border">
        {shown.map((m) => (
          <li key={m.name} className="py-3">
            <details>
              <summary className="min-h-11 cursor-pointer py-3">
                <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                  <ShapeMark estamento={m.estamento} />
                  <strong>{m.name}</strong>
                  <span className="text-sm text-muted-foreground">{m.group ?? ESTAMENTOS[m.estamento].label}</span>
                </span>
                <span className="block text-sm tabular-nums">
                  {m.attended} de {m.total} sesiones
                  {m.total > 0 && " (" + Math.round(m.attended / m.total * 100) + "%)"}
                  {" · "}{m.presencial} presenciales · {m.online} en línea
                  {m.votables > 0 && " · Votó en " + m.emitidos + " de " + m.votables + " mociones"}
                </span>
              </summary>
              <div className="space-y-8 pb-3">
                <section>
                  <h3 className="text-lg font-bold">Asistencia por sesión</h3>
                  {!m.sessions.length && <p>No hay registros de asistencia para este integrante.</p>}
                  <ul className="divide-y divide-border text-sm">
                    {m.sessions.map((s, i) => (
                      <li key={i} className="flex flex-wrap justify-between gap-2 py-3">
                        <span>{s.title} · {s.date}</span><span>{!s.present ? "Ausente" : s.modality === "online" ? "En línea" : "Presencial"}</span>
                      </li>
                    ))}
                  </ul>
                </section>
                <section>
                  <h3 className="text-lg font-bold">Votaciones ({m.votos.length})</h3>
                  {!m.votos.length && <p>No hay votaciones registradas para este integrante.</p>}
                  {[...new Set(m.votos.map((v) => v.sesionId))].map((id) => {
                    const votes = m.votos.filter((v) => v.sesionId === id);
                    return (
                      <div key={id} className="pt-3">
                        <h4 className="font-semibold">{votes[0].sesion} · {votes[0].fecha}</h4>
                        <ul className="divide-y divide-border text-sm">
                          {votes.map((v, i) => (
                            <li key={i} className="flex flex-wrap justify-between gap-2 py-3">
                              <span>{v.mocion}{v.aprobada != null && (v.aprobada ? " · Aprobada" : " · Rechazada")}</span>
                              <strong className="first-letter:uppercase">{v.voto ?? "Ausente"}</strong>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </section>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
