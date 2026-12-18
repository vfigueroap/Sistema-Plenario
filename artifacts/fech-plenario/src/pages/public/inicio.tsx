
import type { AdminHistorySession } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Agenda, AttendanceRoster, Quorum, SessionLinks, SessionMeta } from "./sesiones";
import { MotionDetail } from "./pleno-facil";
import { formatShortDate, hhmm } from "./data";

export function Inicio({ sessions, memberCount, openArchive }: {
  sessions: AdminHistorySession[];
  memberCount: number | string;
  openArchive: () => void;
}) {
  const active = sessions.filter((s) => s.phase === "activo");
  const upcoming = sessions.filter((s) => s.phase === "futuro")
    .sort((a, b) => (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? ""));
  const past = sessions.filter((s) => s.phase === "pasado");
  const latest = past.find((s) => s.hasActa && s.topics.some((t) => t.status === "cerrado")) ?? past[0];
  const featured = active.length ? active : latest ? [latest] : [];
  const decisions = past.flatMap((s) => s.topics.filter((t) => t.status === "cerrado").map((topic) => ({ session: s, topic }))).slice(0, 5);
  const official = past.filter((s) => s.officialMinutes != null);
  const minutes = official.reduce((total, s) => total + (s.officialMinutes ?? 0), 0);

  return (
    <div className="space-y-8">
      {featured.length === 0 && <p>No hay una sesión en curso ni sesiones cerradas publicadas. Consulta las próximas sesiones.</p>}
      {featured.map((s) => (
        <section key={s.sessionId} className="space-y-3">
          <p className="text-sm text-muted-foreground">{s.phase === "activo" ? "Sesión en curso" : s.hasActa && s.topics.some((t) => t.status === "cerrado") ? "Última sesión con acta y votaciones" : "Última sesión publicada"}</p>
          <h2 className="break-words border-b-2 border-foreground pb-3 text-3xl font-bold leading-tight md:text-5xl">{s.title}</h2>
          <SessionMeta session={s} />
          <SessionLinks session={s} live={s.phase === "activo"} />
          {s.phase === "activo" && !s.meetingLink && <p className="text-sm text-muted-foreground">No se ha publicado un enlace para unirse.</p>}
          {s.phase === "pasado" && (
            <>
              {!s.hasActa && <p className="text-sm text-muted-foreground">El acta aún no está publicada.</p>}
              {s.topics.some((t) => t.status === "cerrado") ? (
                <ul className="divide-y divide-border">
                  {s.topics.filter((t) => t.status === "cerrado").map((t) => (
                    <li key={t.topicId}><MotionDetail topic={t} session={s} /></li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted-foreground">Esta sesión no tiene votaciones cerradas publicadas.</p>}
            </>
          )}
          <div className="grid gap-8 pt-5 md:grid-cols-12">
            <div className="min-w-0 md:col-span-8">
              <h3 className="mb-3 text-xl font-bold">Tabla de la sesión</h3>
              <Agenda points={s.agenda ?? []} />
            </div>
            <div className="order-first md:order-none md:col-span-4"><Quorum session={s} /></div>
          </div>
          {s.phase === "activo" && (
            <details className="border-y border-border">
              <summary className="min-h-11 cursor-pointer py-3 font-semibold">Nómina de asistencia</summary>
              <AttendanceRoster attendees={s.attendees ?? []} absentees={s.absentees ?? []} />
            </details>
          )}
        </section>
      ))}

      <section>
        <h2 className="mb-3 text-xl font-bold">Decisiones recientes</h2>
        {decisions.length ? <ul className="divide-y divide-border border-y border-border">
          {decisions.map(({ session, topic }) => (
            <li key={topic.topicId}><MotionDetail topic={topic} session={session} showSession /></li>
          ))}
        </ul> : <p className="text-sm text-muted-foreground">Aún no hay votaciones cerradas publicadas.</p>}
      </section>

      <section>
        <h2 className="mb-3 text-xl font-bold">Próximas sesiones</h2>
        {upcoming.length ? <ul className="divide-y divide-border border-y border-border">
          {upcoming.map((s) => (
            <li key={s.sessionId} className="space-y-3 py-3">
              <h3 className="text-lg font-semibold">{s.title}</h3>
              <SessionMeta session={s} />
              <SessionLinks session={s} />
              <details>
                <summary className="min-h-11 cursor-pointer py-3 font-semibold">Ver tabla de la sesión</summary>
                <Agenda points={s.agenda ?? []} />
              </details>
            </li>
          ))}
        </ul> : <p className="text-sm text-muted-foreground">No hay sesiones programadas. Vuelve a consultar el portal cuando se publique una convocatoria.</p>}
      </section>

      <section>
        <h2 className="mb-3 text-xl font-bold">Archivo</h2>
        <dl className="grid grid-cols-2 gap-3 border-y border-border py-3 sm:grid-cols-4">
          {[
            ["Integrantes", memberCount],
            ["Sesiones realizadas", past.length],
            ["Horas de pleno", official.length ? hhmm(minutes * 60) : "Sin registro"],
            ["Votaciones", past.reduce((total, s) => total + s.topics.length, 0)],
          ].map(([label, value]) => (
            <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="font-display text-xl tabular-nums">{value}</dd></div>
          ))}
        </dl>
        <p className="my-3 text-xs text-muted-foreground">Las horas se registran desde la apertura oficial hasta el cierre.</p>
        <ul className="divide-y divide-border">
          {past.slice(0, 3).map((s) => <li key={s.sessionId} className="py-3 text-sm">{s.title} · {formatShortDate(s.scheduledAt)}</li>)}
        </ul>
        <Button variant="outline" onClick={openArchive}>Consultar el archivo de sesiones</Button>
      </section>
    </div>
  );
}
