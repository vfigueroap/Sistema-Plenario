import { useState } from "react";
import { TopicBallotsPanel } from "@/components/topic-ballots-panel";

/** Detalle nominal plegado: no consulta nada hasta que se abre. */
export function BallotsDetails({ topicId, sessionId }: { topicId: number; sessionId: number }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="border-t pt-2" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">Detalle por miembre</summary>
      {open && <div className="mt-2"><TopicBallotsPanel topicId={topicId} sessionId={sessionId} allowCheckout live /></div>}
    </details>
  );
}
