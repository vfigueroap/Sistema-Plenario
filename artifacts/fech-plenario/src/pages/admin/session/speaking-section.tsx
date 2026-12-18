import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useToggleSpeakingRound,
  getGetSessionQueryKey,
  type AgendaPoint,
  type Member,
  type SessionDetail,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SpeakingPanel } from "@/components/speaking-panel";
import { useToast } from "@/hooks/use-toast";

/** Cola de oradores y control de la ronda de palabras. */
export function SpeakingSection({ session, agenda, members, highlightStart }: {
  highlightStart: boolean;
  session: SessionDetail;
  agenda: AgendaPoint[];
  members: Member[];
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const toggleRound = useToggleSpeakingRound();
  const [roundPoint, setRoundPoint] = useState("");

  const setRound = (data: { open: false } | { open: true; agendaPointId: number }, ok: string) =>
    toggleRound.mutate({ id: session.id, data }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(session.id) });
        toast({ title: ok });
      },
      onError: () => toast({ title: "No se pudo cambiar la ronda de palabras", description: "Intenta de nuevo.", variant: "destructive" }),
    });

  return (
    <section aria-labelledby="palabra-titulo">
      <h2 id="palabra-titulo" className="mb-3 text-xl font-bold">Palabra</h2>

      <div className="mb-6 space-y-3 border-b pb-6">
        {session.speakingRoundOpen ? (
          <>
            <p>
              Ronda abierta en el punto <strong>{agenda.find((p) => p.id === session.speakingRoundAgendaPointId)?.title ?? "sin nombre"}</strong>.
            </p>
            <Button variant="outline" disabled={toggleRound.isPending} onClick={() => setRound({ open: false }, "Ronda de palabras cerrada")}>
              Cerrar ronda
            </Button>
          </>
        ) : (
          <>
            <p>La ronda de palabras está cerrada. Los miembres no pueden pedir la palabra.</p>
            <div className="space-y-1">
              <Label htmlFor="round-point">Punto de la tabla para la ronda</Label>
              <Select value={roundPoint} onValueChange={setRoundPoint}>
                <SelectTrigger id="round-point"><SelectValue placeholder={agenda.length ? "Elegir punto" : "Agrega un punto a la tabla"} /></SelectTrigger>
                <SelectContent>
                  {agenda.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>{p.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button disabled={toggleRound.isPending || !roundPoint} onClick={() => setRound({ open: true, agendaPointId: Number(roundPoint) }, "Ronda de palabras abierta")}>
              Abrir ronda
            </Button>
          </>
        )}
      </div>

      <SpeakingPanel
        sessionId={session.id}
        agenda={agenda}
        isAdmin
        highlightStart={highlightStart}
        members={members}
        speakingRoundOpen={session.speakingRoundOpen}
        speakingRoundAgendaPointId={session.speakingRoundAgendaPointId ?? null}
      />
    </section>
  );
}
