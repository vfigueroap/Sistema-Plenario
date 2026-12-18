
import type { AdminHistorySession, PublicAgendaPoint, PublicAttendee, PublicMemberRef, PublicSpeaker } from "@workspace/api-client-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { ShapeMark } from "@/components/shape-mark";
import { estamentoOf } from "@/lib/groups";
import { CandidateResultsBar, ResultsBar } from "@/components/results-bar";
import { QUORUM_MINIMO } from "@/pages/admin/session/shared";
import { cargoDe, formatDate, hhmm, mmss, nombreCompleto } from "./data";

export function Agenda({ points }: { points: PublicAgendaPoint[] }) {
  if (!points.length) return <p className="text-sm text-muted-foreground">La tabla de esta sesión aún no está publicada.</p>;

  const ordered = [...points].sort((a, b) => a.position - b.position);
  const total = ordered.reduce((sum, point) => sum + (point.estimatedMinutes ?? 0), 0);
  return (
    <>
      <ol className="divide-y divide-border border-y border-border">
        {ordered.map((point, index) => (
          <li key={index} className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-baseline gap-3 py-3">
            <span aria-hidden className="font-display text-[28px] leading-none tabular-nums">{String(index + 1).padStart(2, "0")}</span>
            <span className="break-words text-lg">{point.title}</span>
            <span className="max-w-20 text-right text-xs tabular-nums text-muted-foreground">
              {point.estimatedMinutes == null ? "Sin estimación" : point.estimatedMinutes + " min"}
            </span>
          </li>
        ))}
      </ol>
      {total > 0 && <p className="mt-3 text-right text-sm tabular-nums">Total estimado {hhmm(total * 60)}</p>}
    </>
  );
}

export function ActaLink({ session }: { session: AdminHistorySession }) {
  return (
    <Button variant="outline" asChild>
      <a href={"/api/public/sessions/" + session.sessionId + "/acta"} download={session.actaFileName ?? undefined}>
        Descargar acta
      </a>
    </Button>
  );
}

export function SessionLinks({ session, live }: { session: AdminHistorySession; live?: boolean }) {
  if (!session.meetingLink && !session.hasActa) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {session.meetingLink && (
        <Button asChild variant={live ? "default" : "outline"}>
          <a href={session.meetingLink} target="_blank" rel="noopener noreferrer">
            {live ? "Unirse al pleno en vivo" : "Enlace del pleno"}
          </a>
        </Button>
      )}
      {session.hasActa && <ActaLink session={session} />}
    </div>
  );
}

export function Quorum({ session }: { session: AdminHistorySession }) {
  const minimum = session.totalWeight * QUORUM_MINIMO;
  return (
    <section className="min-w-0">
      <h3 className="text-xl font-bold">Quórum</h3>
      <p className="mt-3 text-sm">Ponderación presente</p>
      <p className="flex flex-wrap items-baseline gap-x-2 font-display tabular-nums">
        <span className="text-[40px] leading-none md:text-[56px]">{session.presentWeight.toFixed(2)}</span>
        <span className="text-xl">de {session.totalWeight.toFixed(2)}</span>
      </p>
      <p className="mt-3 text-sm tabular-nums">
        {session.totalWeight > 0 && (100 * session.presentWeight / session.totalWeight).toFixed(1) + "% de ponderación presente. "}
        Umbral del 60% ({minimum.toFixed(2)})
      </p>
      <p className="text-sm font-medium">
        {session.totalWeight <= 0 ? "Sin ponderación habilitada" : session.presentWeight >= minimum ? "Quórum alcanzado" : "Quórum insuficiente"}
      </p>
      <p className="mt-3 border-t border-border pt-3 text-sm tabular-nums">
        Personas presentes {session.presentCount} de {session.totalMembers}
      </p>
    </section>
  );
}

export function SessionMeta({ session }: { session: AdminHistorySession }) {
  return <p className="text-sm text-muted-foreground">{formatDate(session.scheduledAt) ?? "Fecha sin publicar"}{session.location && " · " + session.location}</p>;
}

export function AttendanceRoster({ attendees, absentees }: { attendees: PublicAttendee[]; absentees: PublicMemberRef[] }) {
  if (!attendees.length && !absentees.length) return <p className="text-sm text-muted-foreground">Sin registro de asistencia.</p>;
  const groups = [
    ["Asistentes presenciales", attendees.filter((a) => a.modality === "presencial")],
    ["Asistentes en línea", attendees.filter((a) => a.modality === "online")],
    ["Ausentes", absentees],
  ] as const;

  return (
    <div className="space-y-3">
      {groups.map(([label, people]) => (
        <div key={label}>
          <h4 className="text-sm font-semibold">{label} ({people.length})</h4>
          <ul className="flex flex-wrap gap-x-3 gap-y-1 py-2 text-sm">
            {people.map((person, i) => (
              <li key={i} className="flex items-center gap-1">
                <ShapeMark estamento={estamentoOf(person.group)} filled={label !== "Ausentes"} />
                {person.name} {"justified" in person && person.justified ? " · Justificada" : ""}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function SpeakersTable({ speakers }: { speakers: PublicSpeaker[] }) {
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Intervenciones de la sesión">
      <table className="w-full min-w-[420px] text-sm">
        <thead className="border-b border-border text-left">
          <tr><th className="py-3">Interviniente</th><th className="px-3 text-right">Tiempo</th><th className="text-right">Turnos</th></tr>
        </thead>
        <tbody className="divide-y divide-border">
          {speakers.map((sp, i) => {
            const estamento = estamentoOf(sp.group);
            return (
              <tr key={i}>
                <td className="py-3">
                  <div className="flex items-center gap-2"><ShapeMark estamento={estamento} />{nombreCompleto(sp.name, estamento)}</div>
                  <p className="text-xs text-muted-foreground">{cargoDe(estamento, !!sp.collective, sp.faculty)}</p>
                  {(sp.interventions?.length ?? 0) > 1 || sp.interventions?.[0]?.point ? (
                    <details>
                      <summary className="min-h-11 cursor-pointer py-3 text-xs font-medium">Ver intervenciones</summary>
                      <ul className="divide-y divide-border">
                        {sp.interventions?.map((iv, index) => (
                          <li key={index} className="flex justify-between gap-3 py-3">
                            <span>{iv.point ?? "Sin punto de tabla"}</span><span className="tabular-nums">{mmss(iv.seconds)}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </td>
                <td className="px-3 text-right tabular-nums">{mmss(sp.seconds)}</td>
                <td className="text-right tabular-nums">{sp.turns}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="border-t border-border font-semibold tabular-nums">
          <tr>
            <th className="py-3 text-left">Total</th>
            <td className="px-3 text-right">{mmss(speakers.reduce((sum, sp) => sum + sp.seconds, 0))}</td>
            <td className="text-right">{speakers.reduce((sum, sp) => sum + sp.turns, 0)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export function Sesiones({ past }: { past: AdminHistorySession[] }) {
  if (!past.length) return <p>Aún no hay sesiones cerradas. Vuelve cuando se publique el registro de una sesión.</p>;
  return (
    <Accordion type="multiple">
      {past.map((s) => {
        const estimated = (s.agenda ?? []).reduce((total, p) => total + (p.estimatedMinutes ?? 0), 0);
        return (
          <AccordionItem key={s.sessionId} value={String(s.sessionId)}>
            <AccordionTrigger className="min-h-11">
              <span className="min-w-0 text-left">
                <span className="block text-lg font-semibold">{s.title}</span>
                <span className="block text-xs text-muted-foreground">
                  {formatDate(s.scheduledAt) ?? "Fecha sin publicar"}{s.location && " · " + s.location}
                  {" · "}{s.topics.length} votaciones · {s.presentCount} de {s.totalMembers} presentes
                  {s.speakers?.length ? " · " + s.speakers.length + " intervinientes" : ""}
                  {s.officialMinutes != null ? " · " + hhmm(s.officialMinutes * 60) + " de sesión" : estimated > 0 ? " · " + hhmm(estimated * 60) + " estimados" : ""}
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent>
              <div className="space-y-8 py-3">
                <SessionLinks session={s} />
                <Quorum session={s} />
                <section><h3 className="mb-3 text-xl font-bold">Tabla tratada</h3><Agenda points={s.agenda ?? []} /></section>
                {s.speakers?.length ? <section><h3 className="mb-3 text-xl font-bold">Uso de la palabra</h3><SpeakersTable speakers={s.speakers} /></section> : null}
                <section>
                  <h3 className="mb-3 text-xl font-bold">Asistencia</h3>
                  <AttendanceRoster attendees={s.attendees ?? []} absentees={s.absentees ?? []} />
                </section>
                <section>
                  <h3 className="mb-3 text-xl font-bold">Votaciones</h3>
                  {!s.topics.length && <p>Esta sesión no tuvo votaciones.</p>}
                  <ul className="divide-y divide-border">
                    {s.topics.map((t) => (
                      <li key={t.topicId} className="space-y-3 py-3">
                        <h4 className="text-lg font-semibold">{t.title}</h4>
                        {t.approved != null ? <p className="text-sm">{t.approved ? "Aprobada" : "Rechazada"}</p>
                          : t.type === "mocion" && t.status === "cerrado" && <p className="text-sm">Por verificar</p>}
                        {t.detail && <p className="whitespace-pre-wrap break-words text-sm">{t.detail}</p>}
                        {t.type === "candidato" ? <CandidateResultsBar candidates={t.candidates ?? []} /> : <ResultsBar percentages={t.percentages} />}
                        {t.ballots?.length ? (
                          <details>
                            <summary className="min-h-11 cursor-pointer py-3 font-semibold">Votos por integrante ({t.ballots.length})</summary>
                            <ul className="max-h-72 divide-y divide-border overflow-y-auto">
                              {t.ballots.map((b, i) => (
                                <li key={i} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                                  <span>{b.name}{b.group && " · " + b.group}</span>
                                  <strong className="first-letter:uppercase">{b.status === "absent" ? "Ausente" : b.voteLabel ?? "No votó"}</strong>
                                </li>
                              ))}
                            </ul>
                          </details>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </AccordionContent>
          </AccordionItem>
        );
      })}
    </Accordion>
  );
}
