import { liveQueryInterval } from "@/lib/realtime";
import { useRef, useState } from "react";
import { Link, useParams } from "wouter";
import {
  useGetSession,
  useUpdateSession,
  useListAttendance,
  useListTopics,
  useListAgendaPoints,
  useListMembers,
  useListSpeakingTurns,
  getListMembersQueryKey,
  getGetSessionQueryKey,
  getListAttendanceQueryKey,
  getListTopicsQueryKey,
  getListAgendaPointsQueryKey,
  getListSpeakingTurnsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { AppLayout } from "@/components/layout";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useToast } from "@/hooks/use-toast";
import { useSessionLive } from "@/hooks/use-session-live";
import { StatusStrip } from "./session/status-strip";
import { Activity } from "./session/activity";
import { SpeakingSection } from "./session/speaking-section";
import { TopicsSection } from "./session/topics-section";
import { AgendaSection } from "./session/agenda-section";
import { AttendanceSection } from "./session/attendance-section";
import { Administration } from "./session/administration";
import { OpenSessionDialog } from "./session/open-session-dialog";
import { CodeDialog } from "./session/code-dialog";
import { QuorumDialog } from "./session/quorum-dialog";
import type { Fase } from "./session/shared";

export default function AdminSessionDetail() {
  const params = useParams();
  const id = parseInt(params.id || "0", 10);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // El sondeo queda como respaldo; la conexión en vivo entrega los cambios al instante.
  const live = { enabled: !!id, refetchInterval: liveQueryInterval } as const;
  const sessionQuery = useGetSession(id, { query: { ...live, queryKey: getGetSessionQueryKey(id) } });
  const attendanceQuery = useListAttendance(id, { query: { ...live, queryKey: getListAttendanceQueryKey(id) } });
  const attendance = attendanceQuery.data;
  const { data: topics, isError: topicsStale } = useListTopics(id, { query: { ...live, queryKey: getListTopicsQueryKey(id) } });
  const { data: agenda } = useListAgendaPoints(id, { query: { ...live, queryKey: getListAgendaPointsQueryKey(id) } });
  const { data: turns } = useListSpeakingTurns(id, { query: { ...live, queryKey: getListSpeakingTurnsQueryKey(id) } });
  const { data: members } = useListMembers({ query: { queryKey: getListMembersQueryKey() } });
  const { connected: liveConnected } = useSessionLive(id || undefined);
  const updateSession = useUpdateSession();

  const [openDialog, setOpenDialog] = useState(false);
  const [closeDialog, setCloseDialog] = useState(false);
  const [codeDialog, setCodeDialog] = useState(false);
  const [quorumDialog, setQuorumDialog] = useState(false);

  const session = sessionQuery.data;

  // Al cerrar un diálogo, el foco vuelve al botón que lo abrió.
  const opener = useRef<HTMLElement | null>(null);
  const restoreFocus = (event: Event) => { event.preventDefault(); opener.current?.focus(); };
  const show = (open: (value: boolean) => void) => (event: React.MouseEvent<HTMLElement>) => { opener.current = event.currentTarget; open(true); };

  if (sessionQuery.isLoading) {
    return (
      <AppLayout>
        <div role="status">
          <Spinner aria-label="Cargando la sesión" className="mb-2" />
          <p className="text-muted-foreground">Cargando la sesión…</p>
        </div>
      </AppLayout>
    );
  }

  // Un sondeo fallido con datos previos conserva lo que ya se ve.
  if (!session) {
    return (
      <AppLayout>
        <div role="alert" className="max-w-2xl space-y-4">
          <h1 className="border-b-2 border-foreground pb-3 text-3xl font-bold">No se pudo cargar la sesión</h1>
          <p className="text-muted-foreground">Puede ser un corte de conexión o que la sesión ya no exista.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => sessionQuery.refetch()}>Reintentar</Button>
            <Link href="/admin" className={buttonVariants({ variant: "outline" })}>Volver a las sesiones</Link>
          </div>
        </div>
      </AppLayout>
    );
  }

  const isOpen = session.status === "abierta";
  const openTopics = (topics ?? []).filter((t) => t.status === "abierto");
  const speaker = (turns ?? []).find((t) => t.status === "hablando");
  const fase: Fase = !isOpen ? "cerrada" : openTopics.length > 0 ? "votacion" : speaker ? "palabra" : "reposo";
  const detalle = fase === "votacion" ? openTopics.map((t) => t.title).join(", ") : fase === "palabra" ? speaker?.label : undefined;

  const closeSession = () =>
    updateSession.mutate({ id, data: { status: "cerrada" } }, {
      onSuccess: () => {
        // El servidor cierra también las mociones que seguían abiertas.
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListTopicsQueryKey(id) });
        setCloseDialog(false);
        toast({ title: "Sesión cerrada" });
      },
      onError: () => {
        setCloseDialog(false);
        toast({ title: "No se pudo cerrar la sesión", description: "Sigue abierta. Intenta de nuevo.", variant: "destructive" });
      },
    });

  return (
    <AppLayout>
      <Link href="/admin" className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-3" })}>
        <ArrowLeft aria-hidden="true" /> Todas las sesiones
      </Link>

      <div className="mb-4 mt-1 flex flex-wrap items-start justify-between gap-4 border-b-2 border-foreground pb-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold">{session.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <Badge variant={isOpen ? "default" : "outline"}>{isOpen ? "En curso" : "Cerrada"}</Badge>
            {session.officialStartAt && <Badge variant="outline">Apertura oficial</Badge>}
            {session.location && <span>{session.location}</span>}
            {session.scheduledAt && <span>{new Date(session.scheduledAt).toLocaleString("es-CL")}</span>}
            {session.officialStartAt && (
              <span>
                Inicio oficial {new Date(session.officialStartAt).toLocaleTimeString("es-CL")}
                {session.officialEndAt && `, cierre ${new Date(session.officialEndAt).toLocaleTimeString("es-CL")}`}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={show(setCodeDialog)}>Mostrar código</Button>
          <Button variant="outline" onClick={show(setQuorumDialog)}>Proyectar quórum</Button>
          {isOpen ? (
            <Button variant="destructive" onClick={show(setCloseDialog)} disabled={updateSession.isPending}>Cerrar sesión</Button>
          ) : (
            <Button onClick={() => setOpenDialog(true)}>{session.officialStartAt ? "Reabrir sesión" : "Abrir sesión"}</Button>
          )}
        </div>
      </div>

      <StatusStrip attendance={attendance} failed={attendanceQuery.isError} onRetry={() => attendanceQuery.refetch()} fase={fase} detalle={detalle} />

      <div className="space-y-12">
        <div className="grid grid-cols-1 gap-x-8 gap-y-12 lg:grid-cols-12">
          <div className="lg:col-span-8 lg:col-start-1">
            <Activity fase={fase} openTopics={openTopics} sessionId={id} attendance={attendance} agenda={agenda ?? []} live={liveConnected} />
          </div>
          <div className="lg:col-span-4 lg:col-start-9 lg:row-span-3 lg:row-start-1">
            <SpeakingSection session={session} agenda={agenda ?? []} members={members ?? []} highlightStart={fase === "reposo" || fase === "palabra"} />
          </div>
          <div className="lg:col-span-8 lg:col-start-1">
            <TopicsSection sessionId={id} topics={topics} agenda={agenda ?? []} activityShowsOpen={fase === "votacion"} />
          </div>
          <div className="lg:col-span-8 lg:col-start-1">
            <AgendaSection sessionId={id} points={agenda ?? []} />
          </div>
        </div>

        <AttendanceSection attendance={attendance} />
        <Administration session={session} attendance={attendance} topics={topics} />
      </div>

      <OpenSessionDialog session={session} open={openDialog} onOpenChange={setOpenDialog} />
      <CodeDialog onCloseAutoFocus={restoreFocus} open={codeDialog} onOpenChange={setCodeDialog} title={session.title} code={session.sessionCode} />
      <QuorumDialog onCloseAutoFocus={restoreFocus} open={quorumDialog} onOpenChange={setQuorumDialog} title={session.title} attendance={attendance} stale={attendanceQuery.isError} />
      <ConfirmDialog
        onCloseAutoFocus={restoreFocus}
        open={closeDialog}
        onOpenChange={setCloseDialog}
        title={`¿Cerrar la sesión «${session.title}»?`}
        description={
          topics === undefined || topicsStale
            ? "No se pudo comprobar qué mociones siguen abiertas. Al cerrar la sesión, el servidor cierra cualquiera que lo esté, con el resultado de ese momento."
            : openTopics.length > 0
            ? `Mociones aún abiertas (${openTopics.length}): ${openTopics.map((t) => t.title).join(", ")}. Al cerrar la sesión se cierran con el resultado de ese momento.`
            : "No quedan mociones abiertas. Podrás reabrir la sesión después si hace falta."
        }
        confirmLabel="Cerrar sesión"
        pending={updateSession.isPending}
        onConfirm={closeSession}
      />
    </AppLayout>
  );
}
