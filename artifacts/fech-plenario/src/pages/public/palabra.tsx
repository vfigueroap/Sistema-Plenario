
import { useState } from "react";
import type { AdminHistorySession } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { ShapeMark } from "@/components/shape-mark";
import { cargoDe, formatShortDate, mmss, nombreCompleto, type SpeakerRow } from "./data";

export function Palabra({ speakers, past }: { speakers: SpeakerRow[]; past: AdminHistorySession[] }) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("promedio");
  const first = [...past].reverse().find((s) => s.speakers?.length);
  const query = search.trim().toLocaleLowerCase("es");
  const average = (s: SpeakerRow) => s.seconds / Math.max(s.attended, 1);
  const ranked = speakers.filter((s) => [s.name, s.group ?? ""].some((value) => value.toLocaleLowerCase("es").includes(query)))
    .sort((a, b) => sort === "total" ? b.seconds - a.seconds : average(b) - average(a));

  if (!speakers.length) return <p>Aún no hay intervenciones registradas en sesiones cerradas. Vuelve a consultar cuando se publique un registro.</p>;

  return (
    <div className="space-y-3">
      {first && <p className="text-sm text-muted-foreground">
        El registro comienza en {first.title} ({formatShortDate(first.scheduledAt)}). Los plenos anteriores no tienen intervenciones registradas.
      </p>}
      <div className="flex flex-wrap items-end gap-3">
        <label className="block min-w-0 flex-1 basis-56 text-sm font-medium">
          Buscar interviniente
          <Input className="mt-1" type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <label className="block text-sm font-medium">
          Orden de la tabla
          <select className="mt-1 block min-h-11 border border-input bg-card px-3 text-foreground" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="promedio">Por sesión asistida</option>
            <option value="total">Tiempo total</option>
          </select>
        </label>
      </div>
      <p className="text-sm text-muted-foreground">El promedio divide el tiempo de palabra entre las sesiones a las que asistió cada integrante.</p>
      {!ranked.length ? <p>No hay coincidencias. Prueba con otro nombre o estamento.</p> : (
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tabla de uso de la palabra">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="border-y border-border text-right">
              <tr><th className="py-3 pr-3">Puesto</th><th className="text-left">Interviniente</th><th>Total</th><th>Por sesión</th><th>Turnos</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {ranked.map((s, i) => (
                <tr key={s.name} className="text-right tabular-nums">
                  <td className="py-3 pr-3">{i + 1}</td>
                  <td className="py-3 text-left">
                    <div className="flex items-center gap-2 font-medium"><ShapeMark estamento={s.estamento} />{nombreCompleto(s.name, s.estamento)}</div>
                    <p className="text-xs text-muted-foreground">{cargoDe(s.estamento, s.collective, s.faculty)}</p>
                  </td>
                  <td className="pl-3">{mmss(s.seconds)}</td><td className="pl-3">{s.attended ? mmss(average(s)) : "Sin asistencia"}</td><td className="pl-3">{s.turns}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
