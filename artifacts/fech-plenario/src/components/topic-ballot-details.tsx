import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { TopicBallotsPanel } from "@/components/topic-ballots-panel";

export function TopicBallotDetails({ topic, sessionId }: {
  topic: { id: number; title: string; status: string };
  sessionId: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details className="border bg-card" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer select-none items-center justify-between gap-3 px-3 py-2 text-sm hover:bg-muted">
        <span className="min-w-0 truncate font-medium">{topic.title}</span>
        <Badge variant={topic.status === "abierto" ? "default" : "outline"} className="shrink-0">
          {topic.status === "abierto" ? "En votación" : "Cerrada"}
        </Badge>
      </summary>
      {open && (
        <div className="border-t p-3">
          {topic.status === "abierto" && (
            <p className="mb-3 border border-abstencion px-3 py-2 text-sm text-abstencion">
              Esta votación sigue abierta. El recuento no es definitivo y puede cambiar hasta que la Mesa la cierre.
            </p>
          )}
          <TopicBallotsPanel topicId={topic.id} sessionId={sessionId} live />
        </div>
      )}
    </details>
  );
}
