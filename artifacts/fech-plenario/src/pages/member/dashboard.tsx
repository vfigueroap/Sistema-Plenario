import { liveQueryInterval, getSocket } from "@/lib/realtime";
import { useState } from "react";
import { Link } from "wouter";
import {
  useGetMe,
  useListSessions,
  useMarkAttendance,
  useListTopics,
  useListAttendance,
  useListAgendaPoints,
  useCheckOutAttendance,
  useRejoinAttendance,
  getListTopicsQueryKey,
  getListSessionsQueryKey,
  getListAttendanceQueryKey,
  getListAgendaPointsQueryKey,
  type AttendanceInputModality,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ShapeMark } from "@/components/shape-mark";
import { useToast } from "@/hooks/use-toast";
import { SessionAgenda } from "@/components/session-agenda";
import { LiveRoster } from "@/components/live-roster";
import { SpeakingPanel } from "@/components/speaking-panel";
import { CurrentSpeaker } from "@/components/current-speaker";
import { SessionResources } from "@/components/session-resources";
import { useSessionLive } from "@/hooks/use-session-live";
import { useLobbyLive } from "@/hooks/use-lobby-live";
import { TopicBallotDetails } from "@/components/topic-ballot-details";
import { QuorumMeter, QUORUM_MINIMO } from "@/components/quorum-meter";
import { ESTAMENTOS, estamentoOf } from "@/lib/groups";

const MODALITIES: { value: AttendanceInputModality; label: string }[] = [
  { value: "presencial", label: "Presencial" },
  { value: "online", label: "Online" },
];

function Failure({ title, onRetry }: { title: string; onRetry: () => void }) {
  return (
    <div role="alert" className="border p-4">
      <p className="font-medium">{title}</p>
      <p className="text-sm text-muted-foreground">Puede ser un corte de conexión. Lo que ya registraste no se pierde.</p>
      <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>Reintentar</Button>
    </div>
  );
}

export default function MemberDashboard() {
  const { data: user } = useGetMe();
  const sessionsQuery = useListSessions({ query: { queryKey: getListSessionsQueryKey() } });
  const markAttendance = useMarkAttendance();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [sessionCode, setSessionCode] = useState("");
  const [codeError, setCodeError] = useState(false);
  const [modality, setModality] = useState<AttendanceInputModality>("presencial");
  const [confirmCheckout, setConfirmCheckout] = useState(false);

  const openSession = sessionsQuery.data?.find((s) => s.status === "abierta");
  const sessionId = openSession?.id || 0;
  const topicsQuery = useListTopics(sessionId, { query: { enabled: !!openSession, queryKey: getListTopicsQueryKey(sessionId) } });
  const topics = topicsQuery.data;
  // El sondeo queda como respaldo; la conexión en vivo entrega los cambios al instante.
  const attendanceQuery = useListAttendance(sessionId, { query: { enabled: !!openSession, refetchInterval: liveQueryInterval, queryKey: getListAttendanceQueryKey(sessionId) } });
  const attendance = attendanceQuery.data;
  const { data: agenda } = useListAgendaPoints(sessionId, { query: { enabled: !!openSession, refetchInterval: liveQueryInterval, queryKey: getListAgendaPointsQueryKey(sessionId) } });
  const checkOut = useCheckOutAttendance();
  const rejoin = useRejoinAttendance();

  const { connected: liveConnected } = useSessionLive(openSession?.id);
  useLobbyLive();

  const openTopics = topics?.filter((t) => t.status === "abierto") ?? [];

  const myAttendance = attendance?.present?.find((p) => p.userId === user?.id);
  const iCheckedOut = attendance?.checkedOut?.some((p) => p.userId === user?.id) ?? false;
  const isPresent = !!myAttendance;
  const estado = isPresent ? "Presente" : iCheckedOut ? "Retirade" : "Pendiente";

  const refreshAttendance = () => queryClient.invalidateQueries({ queryKey: getListAttendanceQueryKey(sessionId) });

  const handleCheckOut = () => {
    if (!openSession || checkOut.isPending) return;
    checkOut.mutate({ id: openSession.id }, {
      onSuccess: () => {
        toast({ title: "Te retiraste de la sesión" });
        // Las actualizaciones en vivo solo llegan a quienes asisten: al retirarse se sale de la sala.
        getSocket().emit("leave", openSession.id);
        refreshAttendance();
      },
      onError: () => toast({ title: "No se pudo registrar el retiro", description: "Sigues presente. Intenta de nuevo.", variant: "destructive" }),
      onSettled: () => setConfirmCheckout(false),
    });
  };

  const handleRejoin = () => {
    if (!openSession || rejoin.isPending) return;
    rejoin.mutate({ id: openSession.id }, {
      onSuccess: () => {
        toast({ title: "Reingresaste a la sesión" });
        // Al retirarse se salió de la sala de eventos: hay que volver a entrar para recibir actualizaciones.
        getSocket().emit("join", openSession.id);
        refreshAttendance();
      },
      onError: (err) => toast({
        title: "No se pudo reingresar",
        description: err instanceof Error ? err.message.slice(0, 200) : undefined,
        variant: "destructive",
      }),
    });
  };

  const handleMarkAttendance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!openSession || !sessionCode || markAttendance.isPending) return;
    setCodeError(false);
    markAttendance.mutate({ id: openSession.id, data: { sessionCode, modality } }, {
      onSuccess: () => {
        toast({ title: "Asistencia registrada" });
        setSessionCode("");
        // Ya eres asistente: entra a la sala para recibir las actualizaciones al instante.
        getSocket().emit("join", openSession.id);
        refreshAttendance();
      },
      onError: () => setCodeError(true),
    });
  };

  if (sessionsQuery.isLoading) {
    return (
      <AppLayout>
        <div role="status" className="mx-auto max-w-5xl">
          <Spinner aria-label="Cargando tu panel" className="mb-2" />
          <p className="text-muted-foreground">Cargando tu panel…</p>
        </div>
      </AppLayout>
    );
  }

  // Un sondeo fallido con datos previos conserva lo que ya se ve.
  if (sessionsQuery.isError && !sessionsQuery.data) {
    return (
      <AppLayout>
        <div className="mx-auto max-w-5xl space-y-4">
          <h1 className="border-b-2 border-foreground pb-3 text-3xl font-bold">Panel</h1>
          <Failure title="No se pudieron cargar las sesiones." onRetry={() => sessionsQuery.refetch()} />
        </div>
      </AppLayout>
    );
  }

  if (!openSession) {
    return (
      <AppLayout>
        <div className="mx-auto max-w-5xl space-y-4">
          <h1 className="border-b-2 border-foreground pb-3 text-3xl font-bold">Panel</h1>
          <section>
            <h2 className="text-xl font-bold">No hay una sesión abierta</h2>
            <p className="mt-1 max-w-prose text-muted-foreground">
              Cuando la Mesa abra la sesión, aparecerá aquí con su código de asistencia. Mientras no haya una, la página no consulta datos de la sesión. Si ya la abrieron, usa Actualizar en la cabecera.
            </p>
            <Link href="/member/history" className={buttonVariants({ variant: "outline", className: "mt-4" })}>Ver el historial de sesiones</Link>
          </section>
        </div>
      </AppLayout>
    );
  }

  const estamento = estamentoOf(user?.group);

  const taskTitle = isPresent ? "Mociones abiertas" : iCheckedOut ? "Te retiraste de la sesión" : "Registra tu asistencia";

  const motionList = (
    topicsQuery.isLoading ? (
      <p role="status" className="text-muted-foreground">Cargando las mociones…</p>
    ) : topicsQuery.isError && !topics ? (
      <Failure title="No se pudieron cargar las mociones." onRetry={() => topicsQuery.refetch()} />
    ) : openTopics.length > 0 ? (
      <ul className="divide-y border-y">
        {openTopics.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span className="min-w-0 flex-1 text-lg">{t.title}</span>
            {isPresent && (
              <Link href={`/member/vote/${t.id}`} className={buttonVariants()}>
                Votar<span className="sr-only">: {t.title}</span>
              </Link>
            )}
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-muted-foreground">No hay mociones abiertas. Cuando la Mesa abra una, aparecerá aquí.</p>
    )
  );

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-8">
        <div>
          <p className="text-sm text-muted-foreground">Sesión en curso</p>
          <h1 className="border-b-2 border-foreground pb-3 text-3xl font-bold">{openSession.title}</h1>
          <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-3">
            <div>
              <dt className="text-sm text-muted-foreground">Ponderación de tu voto</dt>
              <dd className="font-display text-2xl font-bold tabular-nums">{user?.votingWeight ?? "Sin dato"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Estamento</dt>
              <dd className="flex items-center gap-2 font-medium">
                <ShapeMark estamento={estamento} size={16} filled={isPresent} />
                {ESTAMENTOS[estamento].label}
                {user?.faculty && <span className="font-normal text-muted-foreground">· {user.faculty}</span>}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Tu asistencia</dt>
              <dd className="font-medium">{attendanceQuery.isLoading ? "Comprobando…" : estado}</dd>
            </div>
          </dl>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-8">
            <section aria-labelledby="tarea">
              <h2 id="tarea" className="mb-3 text-xl font-bold">{attendanceQuery.isLoading ? "Tu asistencia" : taskTitle}</h2>
              {attendanceQuery.isLoading ? (
                <p role="status" className="text-muted-foreground">Comprobando tu asistencia…</p>
              ) : attendanceQuery.isError && !attendance ? (
                <Failure title="No se pudo comprobar tu asistencia." onRetry={() => attendanceQuery.refetch()} />
              ) : isPresent ? (
                motionList
              ) : iCheckedOut ? (
                <div className="space-y-4">
                  <p className="max-w-prose">No cuentas para el quórum y no puedes votar. Si reingresas, recuperas ambas cosas.</p>
                  <Button disabled={rejoin.isPending} onClick={handleRejoin}>
                    {rejoin.isPending ? "Reingresando…" : "Reingresar a la sesión"}
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleMarkAttendance} className="max-w-md space-y-4">
                  <p className="text-muted-foreground">Ingresa el código que muestra la sala. Sin asistencia registrada no puedes votar ni pedir la palabra.</p>
                  <fieldset>
                    <legend className="mb-2 text-sm font-medium">Modalidad de participación</legend>
                    <div className="grid grid-cols-2 gap-2">
                      {MODALITIES.map((m) => (
                        <label key={m.value} className="flex min-h-11 items-center gap-2 border-2 border-input bg-card px-3 has-[:checked]:border-foreground has-[:checked]:bg-muted">
                          <input type="radio" name="modalidad" value={m.value} checked={modality === m.value} onChange={() => setModality(m.value)} className="h-5 w-5 accent-foreground" />
                          {m.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <div className="space-y-1">
                    <Label htmlFor="session-code">Código de la sesión</Label>
                    <Input
                      id="session-code"
                      autoComplete="off"
                      autoCapitalize="characters"
                      placeholder="Ejemplo: ABC12"
                      value={sessionCode}
                      aria-invalid={codeError}
                      aria-describedby={codeError ? "session-code-error" : undefined}
                      onChange={(e) => { setSessionCode(e.target.value.toUpperCase()); setCodeError(false); }}
                      className="text-lg tracking-widest"
                    />
                    {codeError && (
                      <p id="session-code-error" role="alert" className="text-sm text-destructive">
                        No se registró tu asistencia. Revisa el código que muestra la sala e intenta de nuevo.
                      </p>
                    )}
                  </div>
                  <Button type="submit" disabled={markAttendance.isPending || !sessionCode}>
                    {markAttendance.isPending ? "Registrando…" : "Registrar asistencia"}
                  </Button>
                </form>
              )}
            </section>

            {!attendanceQuery.isLoading && !attendanceQuery.isError && !isPresent && (
              <section aria-labelledby="mociones-espera">
                <h2 id="mociones-espera" className="mb-3 text-xl font-bold">Mociones abiertas</h2>
                {openTopics.length > 0 && (
                  <p className="mb-3 text-muted-foreground">
                    {iCheckedOut ? "Para votar, primero reingresa a la sesión." : "Para votar, primero registra tu asistencia con el código."}
                  </p>
                )}
                {motionList}
              </section>
            )}

            <section aria-labelledby="palabra">
              <h2 id="palabra" className="mb-3 text-xl font-bold">Palabra</h2>
              <div className="space-y-6">
                <CurrentSpeaker sessionId={sessionId} currentUserId={user?.id} live={liveConnected} />
                {!isPresent && <p className="text-sm text-muted-foreground">Para pedir la palabra, tu asistencia debe estar registrada.</p>}
                <SpeakingPanel
                  sessionId={sessionId}
                  agenda={agenda ?? []}
                  isAdmin={false}
                  currentUserId={user?.id}
                  speakingRoundOpen={openSession.speakingRoundOpen}
                  speakingRoundAgendaPointId={openSession.speakingRoundAgendaPointId}
                />
              </div>
            </section>

            <section aria-labelledby="tabla">
              <h2 id="tabla" className="mb-3 text-xl font-bold">Tabla de la sesión</h2>
              <SessionAgenda points={agenda ?? []} />
            </section>

            <section aria-labelledby="nomina">
              <h2 id="nomina" className="mb-3 text-xl font-bold">Nómina en vivo</h2>
              <LiveRoster present={attendance?.present ?? []} checkedOut={attendance?.checkedOut ?? []} />
              {(topics ?? []).length > 0 && (
                <div className="mt-6 space-y-2 border-t pt-4">
                  <h3 className="text-base font-bold">Cómo votó cada integrante</h3>
                  {(topics ?? []).map((t) => (
                    <TopicBallotDetails key={t.id} topic={t} sessionId={sessionId} />
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="space-y-8 lg:col-span-4" aria-label="Asistencia y sesión">
            <section aria-labelledby="asistencia-total">
              <h2 id="asistencia-total" className="mb-2 text-xl font-bold">Asistencia</h2>
              {attendance ? (
                <QuorumMeter
                  presente={attendance.presentWeight}
                  total={attendance.totalWeight}
                  minimo={QUORUM_MINIMO}
                  personas={{ presentes: attendance.present.length, retirades: attendance.checkedOut.length, ausentes: attendance.absent.length }}
                />
              ) : (
                <p className="text-muted-foreground">Quórum no disponible todavía.</p>
              )}
            </section>

            <section aria-labelledby="datos-sesion">
              <h2 id="datos-sesion" className="mb-2 text-xl font-bold">Datos de la sesión</h2>
              <dl className="space-y-1 text-sm">
                {openSession.location && <div className="flex gap-2"><dt className="text-muted-foreground">Lugar:</dt><dd>{openSession.location}</dd></div>}
                {openSession.scheduledAt && <div className="flex gap-2"><dt className="text-muted-foreground">Fecha:</dt><dd>{new Date(openSession.scheduledAt).toLocaleString("es-CL")}</dd></div>}
              </dl>
              <SessionResources meetingLink={openSession.meetingLink} actaObjectPath={openSession.actaObjectPath} actaFileName={openSession.actaFileName} className="mt-3" />
            </section>

            {isPresent && (
              <section aria-labelledby="retiro" className="border-t pt-6">
                <h2 id="retiro" className="mb-1 text-xl font-bold">Retirarte</h2>
                <p className="mb-3 text-sm text-muted-foreground">Dejarás de contar para el quórum y no podrás votar. Puedes reingresar mientras la sesión siga abierta.</p>
                <Button variant="destructive" onClick={() => setConfirmCheckout(true)} disabled={checkOut.isPending}>Retirarme de la sesión</Button>
              </section>
            )}
          </aside>
        </div>
      </div>

      <ConfirmDialog
        open={confirmCheckout}
        onOpenChange={setConfirmCheckout}
        title="¿Retirarte de la sesión?"
        description="Dejarás de contar para el quórum y no podrás votar. Puedes reingresar mientras la sesión siga abierta."
        confirmLabel="Retirarme"
        pending={checkOut.isPending}
        onConfirm={handleCheckOut}
      />
    </AppLayout>
  );
}
