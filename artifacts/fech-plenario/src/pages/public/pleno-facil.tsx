
import type { AdminHistorySession, AdminHistoryTopic } from "@workspace/api-client-react";
import { CandidateResultsBar, ResultsBar } from "@/components/results-bar";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ActaLink, Agenda } from "./sesiones";
import { formatShortDate } from "./data";

export function MotionDetail({ topic, session, showSession }: {
  topic: AdminHistoryTopic;
  session: AdminHistorySession;
  showSession?: boolean;
}) {
  const status = topic.approved == null
    ? topic.status === "abierto" ? "Abierta" : topic.type === "candidato" ? "Resuelta" : "Por verificar"
    : topic.approved ? "Aprobada" : "Rechazada";

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className="flex min-h-11 w-full cursor-pointer flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-3 text-left hover:bg-muted">
          <span className="min-w-0 flex-1 basis-40 break-words font-medium">
            {topic.title}
            {showSession && <span className="block text-xs font-normal text-muted-foreground">{session.title} · {formatShortDate(session.scheduledAt)}</span>}
          </span>
          <span className="text-xs text-muted-foreground">{status} · Ver detalle</span>
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto break-words">
        <DialogHeader>
          <DialogTitle>{topic.title}</DialogTitle>
          <DialogDescription>{session.title} · {formatShortDate(session.scheduledAt)}</DialogDescription>
        </DialogHeader>
        <p className="text-sm font-semibold">{status}</p>
        {status === "Por verificar" && <p className="text-sm text-muted-foreground">Faltan datos para calcular el resultado de la votación.</p>}
        {topic.detail && <p className="whitespace-pre-wrap text-sm">{topic.detail}</p>}
        <section>
          <h3 className="mb-3 text-xl font-bold">Cómo se votó</h3>
          {topic.type === "candidato"
            ? <CandidateResultsBar candidates={topic.candidates ?? []} />
            : <ResultsBar percentages={topic.percentages} />}
        </section>
        <p className="text-xs text-muted-foreground">{topic.voteCount} votos emitidos.</p>
      </DialogContent>
    </Dialog>
  );
}

export function PlenoFacil({ past }: { past: AdminHistorySession[] }) {
  const records = past.filter((s) => s.hasActa);
  return (
    <div className="space-y-8">
      <p className="text-sm">
        <strong>El Pleno FECh</strong> es el órgano máximo de la Federación de Estudiantes de la Universidad de Chile:
        una instancia deliberativa, abierta y pública, donde se reúnen las y los representantes electos de los Centros
        de Estudiantes y de las Consejerías FECh para decidir en conjunto el rumbo de la federación.
      </p>
      <section>
        <h2 className="mb-3 text-xl font-bold">Actas de las sesiones</h2>
        {records.length ? <ul className="divide-y divide-border border-y border-border">
          {records.map((s) => (
            <li key={s.sessionId} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div><p className="font-semibold">{s.title}</p><p className="text-sm text-muted-foreground">{formatShortDate(s.scheduledAt)}</p></div>
              <ActaLink session={s} />
            </li>
          ))}
        </ul> : <p className="text-sm text-muted-foreground">Todavía no hay actas publicadas. Consulta las votaciones disponibles abajo.</p>}
      </section>
      <section className="space-y-8">
        <h2 className="text-xl font-bold">Tabla y votaciones de cada pleno</h2>
        {!past.length && <p>Aún no hay sesiones cerradas. Vuelve cuando se publique el registro de una sesión.</p>}
        {past.map((s) => (
          <article key={s.sessionId} className="space-y-3 border-t border-border pt-3">
            <h3 className="text-lg font-semibold">{s.title}</h3>
            <p className="text-sm text-muted-foreground">{formatShortDate(s.scheduledAt)}</p>
            <Agenda points={s.agenda ?? []} />
            {s.topics.length ? <ul className="divide-y divide-border">
              {s.topics.map((t) => <li key={t.topicId}><MotionDetail topic={t} session={s} /></li>)}
            </ul> : <p className="text-sm text-muted-foreground">Esta sesión no tuvo votaciones.</p>}
          </article>
        ))}
        <p className="text-sm text-muted-foreground">Consulta los votos por integrante y la asistencia en la pestaña Sesiones.</p>
      </section>
    </div>
  );
}
