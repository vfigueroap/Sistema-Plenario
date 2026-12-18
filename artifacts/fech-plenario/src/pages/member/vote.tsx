import { liveQueryInterval } from "@/lib/realtime";
import { useEffect, useState } from "react";
import { Link, useParams } from "wouter";
import { useGetMe, useGetTopicResults, useCastVote, useListAttendance, getGetTopicResultsQueryKey, getListAttendanceQueryKey, type VoteAllocation } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout";
import { Button, buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/hooks/use-toast";
import { useSessionLive } from "@/hooks/use-session-live";
import { TopicBallotsPanel } from "@/components/topic-ballots-panel";
import { ArrowLeft } from "lucide-react";

type MotionOption = "favor" | "contra" | "abstención";

const MOTION_OPTIONS: { value: MotionOption; label: string }[] = [
  { value: "favor", label: "A favor" },
  { value: "contra", label: "En contra" },
  { value: "abstención", label: "Abstención" },
];
const OPTION_LABEL = Object.fromEntries(MOTION_OPTIONS.map((o) => [o.value, o.label])) as Record<string, string>;
const ABSTENTION = "null";

/** Todas las opciones se ven igual. La elegida se marca en tinta, nunca con un color de voto. */
function Option({ type, name, value, checked, disabled, onChange, children }: {
  type: "radio" | "checkbox";
  name: string;
  value: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex min-h-14 items-center gap-3 border-2 border-input bg-card px-4 py-3 text-lg has-[:checked]:border-foreground has-[:checked]:bg-muted has-[:disabled]:opacity-50">
      <input type={type} name={name} value={value} checked={checked} disabled={disabled} onChange={onChange} className="h-5 w-5 shrink-0 accent-foreground" />
      <span className="font-medium">{children}</span>
    </label>
  );
}

const RECEIPT_GRACE_MS = 15_000;

export default function MemberVote() {
  const params = useParams();
  const topicId = parseInt(params.topicId || "0", 10);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: topic, dataUpdatedAt, isLoading, refetch } = useGetTopicResults(topicId, {
    query: {
      enabled: !!topicId,
      queryKey: getGetTopicResultsQueryKey(topicId),
      // La actualización en vivo entrega los cambios al instante; el sondeo solo respalda un socket caído.
      refetchInterval: liveQueryInterval,
    },
  });
  const castVote = useCastVote();

  // La habilitación del resultado no sabe si te retiraron: la asistencia vigente decide.
  const { data: me } = useGetMe();
  const sessionId = topic?.sessionId ?? 0;
  const { data: attendance } = useListAttendance(sessionId, {
    query: { enabled: !!sessionId, refetchInterval: liveQueryInterval, queryKey: getListAttendanceQueryKey(sessionId) },
  });
  const attendanceKnown = !!attendance && !!me;
  const isPresent = !!attendance?.present.some((p) => p.userId === me?.id);

  // Al entrar a la sala de la sesión, el estado de la moción y la habilitación se actualizan solos.
  useSessionLive(topic?.sessionId);

  // Moción y candidatura única: una sola elección ("favor", id de candidatura o "null" para abstención).
  const [choice, setChoice] = useState<string | null>(null);
  // Candidatura múltiple: ids elegidos, una vez cada uno.
  const [multi, setMulti] = useState<Set<number>>(new Set());
  // Comprobante local: se guarda al recibir el éxito, sin esperar la consulta posterior.
  const [receipt, setReceipt] = useState<{ topicId: number; label: string; at: Date } | null>(null);
  // Respuesta perdida: el voto pudo haberse registrado. No se permite reenviar hasta comprobarlo.
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [discarded, setDiscarded] = useState(false);

  const isCandidate = topic?.type === "candidato";
  const isMultiVote = isCandidate && topic?.candidateMode === "multiple";
  const votesPerVoter = topic?.votesPerVoter ?? 1;
  const remaining = votesPerVoter - multi.size;

  const alreadyVoted = isCandidate ? (topic?.myAllocations?.length ?? 0) > 0 : !!topic?.myVote;
  const notEligible = topic?.eligible === false;
  // Cubre la demora de la consulta y la caché del servidor. Después manda el servidor: si la Mesa borró el voto, se puede votar de nuevo.
  const myReceipt = receipt?.topicId === topicId && (alreadyVoted || dataUpdatedAt < receipt.at.getTime() + RECEIPT_GRACE_MS) ? receipt : null;
  const retired = attendanceKnown && !isPresent;
  const canVote = !!topic && topic.status === "abierto" && !notEligible && !alreadyVoted && !retired && !myReceipt && !unconfirmed;
  const hasSelection = choice !== null || multi.size > 0;

  // Si la moción se cierra o la persona deja de ser elegible, la selección no se puede emitir.
  // Con un envío en curso no se afirma nada: falta saber si el servidor alcanzó a registrarlo.
  useEffect(() => {
    if (topic && !canVote && hasSelection && !castVote.isPending) {
      setChoice(null);
      setMulti(new Set());
      if (!alreadyVoted && !myReceipt && !unconfirmed) setDiscarded(true);
    }
  }, [topic, canVote, hasSelection, alreadyVoted, myReceipt, unconfirmed, castVote.isPending]);

  const toggleCandidate = (id: number) => {
    setMulti((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < votesPerVoter) next.add(id);
      return next;
    });
  };

  const candidateName = (id: number) => topic?.candidates?.find((c) => c.candidateId === id)?.name ?? "";
  const selectedLabel = isMultiVote
    ? [...multi].map(candidateName).join(", ")
    : choice === null ? "" : isCandidate ? (choice === ABSTENTION ? "Abstención" : candidateName(Number(choice))) : OPTION_LABEL[choice];

  const handleVote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canVote || !attendanceKnown || castVote.isPending) return;
    const label = selectedLabel || "Ninguna opción, todo como abstención";
    const onSuccess = () => {
      setReceipt({ topicId, label, at: new Date() });
      setChoice(null);
      setMulti(new Set());
      toast({ title: "Voto registrado" });
      queryClient.invalidateQueries({ queryKey: getGetTopicResultsQueryKey(topicId) });
    };
    const onError = (err: unknown) => {
      const status = (err as { status?: number } | null)?.status;
      if (typeof status !== "number") {
        // Sin respuesta del servidor: el voto pudo registrarse o no.
        setUnconfirmed(true);
        return;
      }
      toast({
        title: "No se pudo registrar tu voto",
        description: err instanceof Error ? err.message : "Intenta de nuevo.",
        variant: "destructive",
      });
      refetch();
    };

    if (isMultiVote) {
      const allocations: VoteAllocation[] = [...multi].map((id) => ({ candidateId: id, count: 1 }));
      castVote.mutate({ topicId, data: { allocations } }, { onSuccess, onError });
    } else if (isCandidate) {
      if (choice === null) return;
      const allocations: VoteAllocation[] = [{ candidateId: choice === ABSTENTION ? null : Number(choice), count: 1 }];
      castVote.mutate({ topicId, data: { allocations } }, { onSuccess, onError });
    } else {
      if (choice === null) return;
      castVote.mutate({ topicId, data: { option: choice as MotionOption } }, { onSuccess, onError });
    }
  };

  const checkVote = async () => {
    setChecking(true);
    try {
      const result = await refetch();
      const d = result.data;
      if (result.isSuccess && d && !(d.type === "candidato" ? (d.myAllocations?.length ?? 0) > 0 : !!d.myVote)) setUnconfirmed(false);
    } finally {
      setChecking(false);
    }
  };

  const back = (
    <Link href="/member" className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-3" })}>
      <ArrowLeft aria-hidden="true" /> Volver al panel
    </Link>
  );

  if (isLoading) {
    return (
      <AppLayout>
        <div className="mx-auto max-w-[680px]" role="status">
          <Spinner aria-label="Cargando la boleta" className="mb-2" />
          <p className="text-muted-foreground">Cargando la boleta…</p>
        </div>
      </AppLayout>
    );
  }

  if (!topic) {
    return (
      <AppLayout>
        <div className="mx-auto max-w-[680px] space-y-4" role="alert">
          {back}
          <h1 className="border-b-2 border-foreground pb-3 text-3xl font-bold">No se pudo cargar la boleta</h1>
          <p className="text-muted-foreground">Puede ser un corte de conexión o que la moción ya no exista. Si ya votaste, tu voto sigue registrado.</p>
          <Button onClick={() => refetch()}>Reintentar</Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-[680px] space-y-8">
        <div>
          {back}
          <h1 className="mt-2 border-b-2 border-foreground pb-3 text-3xl font-bold">{topic.title}</h1>
          {topic.detail && <p className="mt-3 whitespace-pre-line text-muted-foreground">{topic.detail}</p>}
        </div>

        {discarded && !alreadyVoted && !myReceipt && (
          <p role="alert" className="border border-abstencion px-4 py-3 text-abstencion">
            {topic.status === "cerrado"
              ? "La moción se cerró mientras elegías. Tu selección se descartó y no se emitió ningún voto."
              : "Ya no puedes votar aquí: te retiraron o ya no estás habilitade. Tu selección se descartó y no se emitió ningún voto."}
          </p>
        )}

        {unconfirmed && !alreadyVoted ? (
          <section role="alert" className="border-2 border-foreground bg-card p-5">
            <h2 className="text-xl font-bold">Falta comprobar tu voto</h2>
            <p className="mt-1 text-muted-foreground">No recibimos la respuesta del servidor. Tu voto pudo haberse registrado o no. Compruébalo antes de volver a votar.</p>
            <Button className="mt-3" onClick={checkVote} disabled={checking}>{checking ? "Comprobando…" : "Comprobar mi voto"}</Button>
          </section>
        ) : alreadyVoted || myReceipt ? (
          <section aria-labelledby="comprobante" className="border-2 border-foreground bg-card p-5">
            <h2 id="comprobante" className="text-xl font-bold">Tu voto quedó registrado</h2>
            <dl className="mt-3 space-y-1">
              <div className="flex gap-2"><dt className="text-muted-foreground">Moción:</dt><dd>{topic.title}</dd></div>
              <div className="flex gap-2">
                <dt className="text-muted-foreground">Tu voto:</dt>
                <dd className="font-bold">
                  {myReceipt && !alreadyVoted
                    ? myReceipt.label
                    : isCandidate
                    ? topic.myAllocations?.map((a) => (a.candidateId === null ? "Abstención" : candidateName(a.candidateId) || "Opción retirada") + (a.count > 1 ? ` ×${a.count}` : "")).join(", ")
                    : OPTION_LABEL[topic.myVote ?? ""] ?? topic.myVote}
                </dd>
              </div>
              {myReceipt && (
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">Emitido a las:</dt>
                  <dd className="tabular-nums">{myReceipt.at.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}</dd>
                </div>
              )}
            </dl>
            <p className="mt-3 text-sm text-muted-foreground">Un voto emitido no se puede cambiar.</p>
          </section>
        ) : topic.status === "cerrado" ? (
          <section>
            <h2 className="text-xl font-bold">Moción cerrada</h2>
            <p className="mt-1 text-muted-foreground">Ya no acepta votos. Puedes revisar el recuento más abajo.</p>
          </section>
        ) : notEligible || (retired && !alreadyVoted) ? (
          <section>
            <h2 className="text-xl font-bold">{notEligible ? "No estás habilitade" : "No estás presente en la sesión"}</h2>
            <p className="mt-1 text-muted-foreground">
              {notEligible ? "Tu estamento no participa en esta votación." : "Te retiraste o te marcaron ausente: reingresa desde el panel para votar."} Puedes seguir el recuento más abajo.
            </p>
          </section>
        ) : (
          <form onSubmit={handleVote} className="space-y-6">
            <fieldset className="space-y-3">
              <legend className="mb-3 text-xl font-bold">
                {isMultiVote ? `Elige hasta ${votesPerVoter} ${votesPerVoter === 1 ? "opción" : "opciones"}` : isCandidate ? "Elige une candidate" : "Elige una opción"}
              </legend>
              {isMultiVote ? (
                <>
                  <p className="text-sm text-muted-foreground" aria-live="polite">
                    Te quedan {remaining} de {votesPerVoter} votos. Cada opción se puede elegir una sola vez. Los votos que no uses cuentan como abstención.
                  </p>
                  {topic.candidates?.map((c) => (
                    <Option key={c.candidateId} type="checkbox" name="candidatura" value={String(c.candidateId)} checked={multi.has(c.candidateId)} disabled={!multi.has(c.candidateId) && remaining <= 0} onChange={() => toggleCandidate(c.candidateId)}>
                      {c.name}
                    </Option>
                  ))}
                </>
              ) : isCandidate ? (
                <>
                  {topic.candidates?.map((c) => (
                    <Option key={c.candidateId} type="radio" name="candidatura" value={String(c.candidateId)} checked={choice === String(c.candidateId)} onChange={() => setChoice(String(c.candidateId))}>
                      {c.name}
                    </Option>
                  ))}
                  <Option type="radio" name="candidatura" value={ABSTENTION} checked={choice === ABSTENTION} onChange={() => setChoice(ABSTENTION)}>
                    Abstención
                  </Option>
                </>
              ) : (
                MOTION_OPTIONS.map((o) => (
                  <Option key={o.value} type="radio" name="opcion" value={o.value} checked={choice === o.value} onChange={() => setChoice(o.value)}>
                    {o.label}
                  </Option>
                ))
              )}
            </fieldset>

            <div className="border-t-2 border-foreground pt-4" aria-live="polite">
              {hasSelection || isMultiVote ? (
                <p className="text-lg">
                  Vas a votar: <strong>{selectedLabel || "ninguna opción"}</strong>.
                  {isMultiVote && remaining > 0 && ` ${remaining === 1 ? "El voto sin usar cuenta" : `Los ${remaining} votos sin usar cuentan`} como abstención.`} No podrás cambiarlo.
                </p>
              ) : (
                <p className="text-muted-foreground">Elige una opción para ver el resumen de tu voto.</p>
              )}
              <Button type="submit" size="lg" className="mt-4 w-full" disabled={castVote.isPending || !attendanceKnown || (!isMultiVote && choice === null)}>
                {castVote.isPending ? "Emitiendo…" : "Emitir voto"}
              </Button>
              {!attendanceKnown && <p className="mt-2 text-sm text-muted-foreground">Comprobando tu asistencia para habilitar el voto…</p>}
            </div>
          </form>
        )}

        <section aria-labelledby="detalle-votos">
          <h2 id="detalle-votos" className="mb-3 text-xl font-bold">Votos por integrante</h2>
          <TopicBallotsPanel topicId={topicId} live />
        </section>
      </div>
    </AppLayout>
  );
}
