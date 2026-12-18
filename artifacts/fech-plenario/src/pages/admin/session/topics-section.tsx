import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useUpdateTopic, useDeleteTopic, getListTopicsQueryKey, type AgendaPoint, type Topic } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EditTopicTitleDialog } from "@/components/edit-topic-title-dialog";
import { TopicResultsView } from "@/components/topic-results-view";
import { useToast } from "@/hooks/use-toast";
import { BallotsDetails } from "./ballots-details";
import { NewTopicForm } from "./new-topic-form";

export function TopicsSection({ sessionId, topics, agenda, activityShowsOpen }: {
  /** La actividad central ya muestra las mociones abiertas, con sus resultados y su botón de cierre. */
  activityShowsOpen: boolean;
  sessionId: number;
  topics: Topic[] | undefined;
  agenda: AgendaPoint[];
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const updateTopic = useUpdateTopic();
  const deleteTopic = useDeleteTopic();
  const [toDelete, setToDelete] = useState<Topic | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: getListTopicsQueryKey(sessionId) });
  const fail = (title: string) => () => toast({ title, description: "Intenta de nuevo.", variant: "destructive" });
  const patch = (topicId: number, data: { status?: "abierto" | "cerrado"; agendaPointId?: number | null }, failTitle: string) =>
    updateTopic.mutate({ topicId, data }, { onSuccess: refresh, onError: fail(failTitle) });

  return (
    <section aria-labelledby="mociones-titulo">
      <h2 id="mociones-titulo" className="mb-3 text-xl font-bold">Mociones</h2>

      {topics === undefined ? (
        <p role="status" className="text-muted-foreground">Cargando mociones…</p>
      ) : topics.length === 0 ? (
        <p className="border border-dashed p-4 text-muted-foreground">Esta sesión no tiene mociones. Crea la primera con el formulario de abajo.</p>
      ) : (
        <ul className="divide-y border-y">
          {topics.map((topic) => {
            const inActivity = topic.status === "abierto" && activityShowsOpen;
            return (
            <li key={topic.id} className="space-y-3 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <h3 className="text-lg font-bold">{topic.title}</h3>
                    <EditTopicTitleDialog sessionId={sessionId} topic={topic} />
                  </div>
                  {topic.detail && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{topic.detail}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Badge variant={topic.status === "abierto" ? "default" : "outline"}>
                      {topic.status === "abierto" ? "Moción abierta" : "Cerrada, resultados finales"}
                    </Badge>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {inActivity ? null : topic.status === "abierto" ? (
                    <Button size="sm" variant="outline" disabled={updateTopic.isPending} onClick={() => patch(topic.id, { status: "cerrado" }, "No se pudo cerrar la moción")}>
                      Cerrar votación<span className="sr-only">: {topic.title}</span>
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" disabled={updateTopic.isPending} onClick={() => patch(topic.id, { status: "abierto" }, "No se pudo reabrir la moción")}>
                      Reabrir<span className="sr-only"> {topic.title}</span>
                    </Button>
                  )}
                  <Button size="sm" variant="destructive" onClick={() => setToDelete(topic)}>
                    Eliminar<span className="sr-only"> {topic.title}</span>
                  </Button>
                </div>
              </div>

              {agenda.length > 0 && (
                <div className="max-w-sm space-y-1">
                  <Label htmlFor={`topic-point-${topic.id}`}>Punto de la tabla</Label>
                  <Select
                    value={topic.agendaPointId ? String(topic.agendaPointId) : "none"}
                    onValueChange={(v) => patch(topic.id, { agendaPointId: v === "none" ? null : Number(v) }, "No se pudo cambiar el punto de la tabla")}
                  >
                    <SelectTrigger id={`topic-point-${topic.id}`}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Sin punto de la tabla</SelectItem>
                      {agenda.map((p, i) => (
                        <SelectItem key={p.id} value={String(p.id)}>{i + 1}. {p.title}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {inActivity ? (
                <p className="text-sm text-muted-foreground">Se conduce arriba, en la actividad de la sesión.</p>
              ) : (
                <>
                  <TopicResultsView topicId={topic.id} />
                  <BallotsDetails topicId={topic.id} sessionId={sessionId} />
                </>
              )}
            </li>
            );
          })}
        </ul>
      )}

      <NewTopicForm sessionId={sessionId} agenda={agenda} />

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => { if (!o) setToDelete(null); }}
        title={`¿Eliminar la moción «${toDelete?.title ?? ""}»?`}
        description="Se borran también los votos emitidos en ella. No se puede deshacer."
        confirmLabel="Eliminar moción"
        pending={deleteTopic.isPending}
        onConfirm={() => toDelete && deleteTopic.mutate({ topicId: toDelete.id }, {
          onSuccess: () => { refresh(); setToDelete(null); },
          onError: () => { setToDelete(null); toast({ title: "No se pudo eliminar la moción", description: "Sigue en la lista. Intenta de nuevo.", variant: "destructive" }); },
        })}
      />
    </section>
  );
}
