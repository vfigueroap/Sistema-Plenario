import { useQueryClient } from "@tanstack/react-query";
import { useUpdateTopic, getListTopicsQueryKey, type AgendaPoint, type AttendanceList, type Topic } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { CurrentSpeaker } from "@/components/current-speaker";
import { QuorumMeter } from "@/components/quorum-meter";
import { SessionAgenda } from "@/components/session-agenda";
import { TopicResultsView } from "@/components/topic-results-view";
import { useToast } from "@/hooks/use-toast";
import { BallotsDetails } from "./ballots-details";
import { QUORUM_MINIMO, type Fase } from "./shared";

function OpenMotion({ topic, sessionId }: { topic: Topic; sessionId: number }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const updateTopic = useUpdateTopic();

  const close = () =>
    updateTopic.mutate({ topicId: topic.id, data: { status: "cerrado" } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListTopicsQueryKey(sessionId) });
        toast({ title: "Votación cerrada", description: topic.title });
      },
      onError: () => toast({ title: "No se pudo cerrar la votación", description: "Sigue abierta. Intenta de nuevo.", variant: "destructive" }),
    });

  return (
    <article className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-display text-2xl font-bold leading-tight">{topic.title}</h3>
          {topic.detail && <p className="mt-1 whitespace-pre-line text-muted-foreground">{topic.detail}</p>}
        </div>
        <Button size="lg" onClick={close} disabled={updateTopic.isPending}>
          {updateTopic.isPending ? "Cerrando…" : "Cerrar votación"}
        </Button>
      </div>
      <TopicResultsView topicId={topic.id} />
      <BallotsDetails topicId={topic.id} sessionId={sessionId} />
    </article>
  );
}

/** La actividad que ocupa el centro: la moción abierta, quien habla, o el quórum con la tabla. */
export function Activity({ fase, openTopics, sessionId, attendance, agenda, live }: {
  fase: Fase;
  openTopics: Topic[];
  sessionId: number;
  attendance: AttendanceList | undefined;
  agenda: AgendaPoint[];
  live: boolean;
}) {
  if (fase === "votacion") {
    return (
      <section aria-labelledby="actividad" className="space-y-8">
        <h2 id="actividad" className="text-xl font-bold">{openTopics.length === 1 ? "Votación abierta" : `Votaciones abiertas (${openTopics.length})`}</h2>
        {openTopics.map((t) => <OpenMotion key={t.id} topic={t} sessionId={sessionId} />)}
      </section>
    );
  }

  if (fase === "palabra") {
    return (
      <section aria-labelledby="actividad" className="space-y-3">
        <h2 id="actividad" className="text-xl font-bold">En el uso de la palabra</h2>
        <CurrentSpeaker sessionId={sessionId} live={live} />
        <p className="text-sm text-muted-foreground">Los controles del reloj están en la cola de oradores.</p>
      </section>
    );
  }

  return (
    <section aria-labelledby="actividad" className="space-y-8">
      <div>
        <h2 id="actividad" className="mb-3 text-xl font-bold">Quórum</h2>
        {!attendance ? (
          <p role="status" className="text-muted-foreground">Quórum no disponible: la asistencia aún no se carga. Reintenta con Actualizar.</p>
        ) : (
        <QuorumMeter
          presente={attendance?.presentWeight ?? 0}
          total={attendance?.totalWeight ?? 0}
          minimo={QUORUM_MINIMO}
          personas={{ presentes: attendance.present.length, retirades: attendance.checkedOut.length, ausentes: attendance.absent.length }}
        />
        )}
      </div>
      <div>
        <h2 className="mb-3 text-xl font-bold">Tabla de la sesión</h2>
        <SessionAgenda points={agenda} />
      </div>
    </section>
  );
}
