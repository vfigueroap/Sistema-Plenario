import { useGetMyVotes, useGetMyAttendance, useGetMyHistory } from "@workspace/api-client-react";
import { AppLayout } from "@/components/layout";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ShapeMark } from "@/components/shape-mark";
import { estamentoOf } from "@/lib/groups";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ResultsBar, CandidateResultsBar, MyVoteBadge } from "@/components/results-bar";
import { SessionResources } from "@/components/session-resources";
import { CheckCircle2, XCircle, MapPin, Clock, Mic, Hourglass } from "lucide-react";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const hhmm = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
};

function HistoricoTab() {
  const { data: history, isLoading, isError, refetch } = useGetMyHistory();

  if (isLoading) {
    return <p role="status" className="py-3">Cargando historial…</p>;
  }
  if (isError) {
    return <HistoryError message="No se pudo cargar tu historial de sesiones." retry={() => void refetch()} />;
  }
  if (!history || history.length === 0) {
    return (
      <div className="py-3 text-muted-foreground">
        Aún no hay sesiones registradas. Aquí aparecerán los registros de tus sesiones.
      </div>
    );
  }

  // Registro propio de uso de la palabra, acumulado en todas las sesiones.
  const misSegundos = history.reduce((n, s) => n + (s.mySeconds ?? 0), 0);
  const misTurnos = history.reduce((n, s) => n + (s.myTurns ?? 0), 0);
  const sesionesHablando = history.filter((s) => (s.myTurns ?? 0) > 0).length;
  const asistidas = history.filter((s) => s.attended).length;
  const horasPleno = history.reduce((n, s) => n + (s.officialMinutes ?? 0), 0);

  return (
    <div className="space-y-8">
      {misTurnos > 0 && (
        <dl className="grid grid-cols-2 gap-3 border-y border-border py-3 sm:grid-cols-4">
          {[
            { v: mmss(misSegundos), l: "Mi tiempo de palabra" },
            { v: misTurnos, l: "Intervenciones" },
            { v: `${sesionesHablando} de ${asistidas}`, l: "Sesiones en que hablé" },
            { v: horasPleno > 0 ? hhmm(horasPleno * 60) : "Sin registro", l: "Horas de pleno" },
          ].map((x) => (
            <div key={x.l}>
              <dt className="text-sm text-muted-foreground">{x.l}</dt>
              <dd className="font-display text-xl font-bold tabular-nums">{x.v}</dd>
            </div>
          ))}
        </dl>
      )}

    <Accordion type="multiple">
      {history.map((s) => (
        <AccordionItem key={s.sessionId} value={String(s.sessionId)}>
          <AccordionTrigger className="min-h-11 hover:no-underline">
            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3 pr-3 text-left">
              <div>
                <div className="break-words text-lg font-semibold">{s.title}</div>
                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground mt-1">
                  {s.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{s.location}</span>}
                  {s.scheduledAt && <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{new Date(s.scheduledAt).toLocaleString()}</span>}
                  <span>{s.topics.length} {s.topics.length === 1 ? "moción" : "mociones"}</span>
                  {s.officialMinutes != null && (
                    <span className="flex items-center gap-1"><Hourglass className="w-3 h-3" />{hhmm(s.officialMinutes * 60)}</span>
                  )}
                  {(s.myTurns ?? 0) > 0 && (
                    <span className="flex items-center gap-1 font-semibold">
                      <Mic className="w-3 h-3" />Hablaste {mmss(s.mySeconds ?? 0)}
                    </span>
                  )}
                </div>
              </div>
              {s.attended ? (
                <Badge variant="outline">
                  <CheckCircle2 className="w-3 h-3 mr-1" /> Asististe
                </Badge>
              ) : s.justified ? (
                <Badge variant="outline">
                  <XCircle className="w-3 h-3 mr-1" /> Inasistencia justificada
                </Badge>
              ) : (
                <Badge variant="outline">
                  <XCircle className="w-3 h-3 mr-1" /> Ausente
                </Badge>
              )}
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <div className="space-y-8 pb-3">
              <SessionResources meetingLink={s.meetingLink} actaObjectPath={s.actaObjectPath} actaFileName={s.actaFileName} />

              {/* Quiénes tomaron la palabra en esta sesión. Es el registro
                  público de la deliberación, no solo del voto. */}
              {(s.speakers?.length ?? 0) > 0 && (
                <div>
                  <h4 className="mb-3 text-xl font-bold">Uso de la palabra ({s.speakers!.length})</h4>
                  <div className="overflow-x-auto border-y border-border" tabIndex={0} role="region" aria-label="Uso de la palabra">
                    <table className="w-full min-w-[380px] text-sm">
                      <thead>
                        <tr className="border-b border-border text-xs text-muted-foreground">
                          <th className="px-3 py-2 text-left font-bold">Interviniente</th>
                          <th className="w-24 px-3 py-2 text-right font-bold">Tiempo</th>
                          <th className="w-20 px-3 py-2 text-right font-bold">Turnos</th>
                        </tr>
                      </thead>
                      <tbody>
                        {s.speakers!.map((sp, i) => (
                          <tr key={i} className="border-b last:border-b-0">
                            <td className="px-3 py-3">
                              <span className="inline-flex items-center gap-2 font-medium"><ShapeMark estamento={estamentoOf(sp.group)} />{sp.name}</span>
                              {sp.collective && (
                                <span className="ml-2 text-xs font-semibold">
                                  Colectiva
                                </span>
                              )}
                              {sp.group && <span className="ml-2 text-xs text-muted-foreground">{sp.group}</span>}
                            </td>
                            <td className="px-3 py-1.5 text-right tabular-nums">{mmss(sp.seconds)}</td>
                            <td className="px-3 py-1.5 text-right tabular-nums text-muted-foreground">{sp.turns}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {s.topics.length === 0 ? (
                <div className="text-sm text-muted-foreground py-2">Esta sesión no tuvo mociones.</div>
              ) : (
                s.topics.map((t) => (
                  <section key={t.topicId} className="border-t border-border py-3">
                    <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="break-words text-xl font-bold">{t.title}</h4>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <Badge variant="outline">
                            {t.status === "abierto" ? "Abierta" : "Cerrada"}
                          </Badge>
                          {t.approved !== null && (
                            <Badge variant="outline">
                              {t.approved ? "Aprobada" : "Rechazada"}
                            </Badge>
                          )}
                          {t.type === "mocion" && t.status === "cerrado" && t.approved === null && (
                            <Badge variant="outline">Por verificar</Badge>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-muted-foreground">Mi voto</div>
                        <div className="mt-1"><MyVoteBadge myVote={t.myVote} attended={s.attended} /></div>
                      </div>
                    </div>
                    {/* Qué se sometió a votación: sin el detalle, el histórico
                        deja solo el título y se pierde el contenido de la moción. */}
                    {t.detail && (
                      <div className="mb-3 border-t border-border pt-3">
                        <div className="mb-1 text-sm font-semibold">
                          Detalle de la moción
                        </div>
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">{t.detail}</p>
                      </div>
                    )}
                    {t.type === "candidato" ? (
                      <CandidateResultsBar candidates={t.candidates ?? []} />
                    ) : (
                      <ResultsBar percentages={t.percentages} />
                    )}
                  </section>
                ))
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
    </div>
  );
}

function HistoryError({ message, retry }: { message: string; retry: () => void }) {
  return <div role="alert" className="space-y-3 py-3"><p>{message}</p><Button variant="outline" onClick={retry}>Reintentar</Button></div>;
}

export default function MemberHistory() {
  const votesQuery = useGetMyVotes();
  const attendanceQuery = useGetMyAttendance();
  const { data: votes } = votesQuery;
  const { data: attendance } = attendanceQuery;

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-8">
        <h1 className="border-b-2 border-foreground pb-3 text-3xl font-bold">Mi historial</h1>

        <Tabs defaultValue="historico">
          <TabsList aria-label="Mi historial" className="flex-wrap">
            <TabsTrigger value="historico">Histórico</TabsTrigger>
            <TabsTrigger value="votes">Mis votos</TabsTrigger>
            <TabsTrigger value="attendance">Asistencias</TabsTrigger>
          </TabsList>

          <TabsContent value="historico">
            <HistoricoTab />
          </TabsContent>

          <TabsContent value="votes">
            <div className="border-y border-border">
              {votesQuery.isLoading ? (
                <p role="status" className="py-3">Cargando votos…</p>
              ) : votesQuery.isError ? (
                <HistoryError message="No se pudieron cargar tus votos." retry={() => void votesQuery.refetch()} />
              ) : votes && votes.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Sesión</TableHead>
                      <TableHead>Tema</TableHead>
                      <TableHead>Ponderación</TableHead>
                      <TableHead>Mi voto</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {votes.map((vote, i) => (
                      <TableRow key={i}>
                        <TableCell className="whitespace-nowrap">{new Date(vote.timestamp).toLocaleDateString()} {new Date(vote.timestamp).toLocaleTimeString()}</TableCell>
                        <TableCell className="text-muted-foreground">{vote.sessionTitle}</TableCell>
                        <TableCell className="font-medium">{vote.topicTitle}</TableCell>
                        <TableCell>{vote.weightAtVote}</TableCell>
                        <TableCell>
                          <MyVoteBadge myVote={vote.option} attended />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="py-3 text-muted-foreground">
                  Aún no has emitido ningún voto. Aquí podrás consultar los votos que emitas.
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="attendance">
            <div className="border-y border-border">
              {attendanceQuery.isLoading ? (
                <p role="status" className="py-3">Cargando asistencias…</p>
              ) : attendanceQuery.isError ? (
                <HistoryError message="No se pudieron cargar tus asistencias." retry={() => void attendanceQuery.refetch()} />
              ) : attendance && attendance.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha de registro</TableHead>
                      <TableHead>Sesión</TableHead>
                      <TableHead>Lugar</TableHead>
                      <TableHead>Hora programada</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {attendance.map((a, i) => (
                      <TableRow key={i}>
                        <TableCell className="whitespace-nowrap">{new Date(a.timestamp).toLocaleDateString()} {new Date(a.timestamp).toLocaleTimeString()}</TableCell>
                        <TableCell className="font-medium">{a.sessionTitle}</TableCell>
                        <TableCell className="text-muted-foreground">{a.location || "Lugar sin registrar"}</TableCell>
                        <TableCell className="text-muted-foreground whitespace-nowrap">{a.scheduledAt ? new Date(a.scheduledAt).toLocaleString("es-CL") : "Sin hora programada"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="py-3 text-muted-foreground">
                  Aún no tienes asistencias registradas. Aquí aparecerán cuando marques asistencia en una sesión.
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}
