import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetTopicBallots,
  getGetTopicBallotsQueryKey,
  getGetTopicResultsQueryKey,
  useSetMemberVote,
  type BallotMember,
  type Topic,
  type AdminBallotInput,
} from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ShapeMark } from "@/components/shape-mark";
import { useToast } from "@/hooks/use-toast";
import { ESTAMENTOS, ESTAMENTO_ORDER, estamentoOf } from "@/lib/groups";

type VoteOption = "favor" | "contra" | "abstención";

const OPTIONS: { value: VoteOption; label: string }[] = [
  { value: "favor", label: "A favor" },
  { value: "contra", label: "En contra" },
  { value: "abstención", label: "Abstención" },
];

// Aquí se corrige un voto, no se emite uno: la opción vigente se marca en tinta.
const ON = "border-foreground bg-foreground text-background not-disabled:hover:bg-foreground";

const STATUS_RANK: Record<BallotMember["status"], number> = {
  present: 0,
  checkedOut: 1,
  absent: 2,
};

function sortMembers(members: BallotMember[]): BallotMember[] {
  return [...members].sort((a, b) => {
    const sr = STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (sr !== 0) return sr;
    const gr = ESTAMENTO_ORDER.indexOf(estamentoOf(a.group)) - ESTAMENTO_ORDER.indexOf(estamentoOf(b.group));
    if (gr !== 0) return gr;
    return a.displayName.localeCompare(b.displayName);
  });
}

export function EditVotesDialog({
  topics,
  open,
  onOpenChange,
}: {
  topics: Topic[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const setMemberVote = useSetMemberVote();
  const [search, setSearch] = useState("");
  const [pendingUserId, setPendingUserId] = useState<number | null>(null);

  // Se puede corregir cualquier votación: mociones (a favor, en contra, abstención)
  // y candidaturas, únicas o múltiples.
  const editableTopics = topics ?? [];
  const [topicId, setTopicId] = useState<number | null>(null);
  const selectedTopicId = topicId ?? editableTopics[0]?.id ?? null;
  const selectedTopic = useMemo(
    () => editableTopics.find((t) => t.id === selectedTopicId) ?? null,
    [editableTopics, selectedTopicId],
  );

  const isCandidato = selectedTopic?.type === "candidato";
  const isMultiple = selectedTopic?.candidateMode === "multiple";
  const candidates = selectedTopic?.candidates ?? [];
  const votesPerVoter = selectedTopic?.votesPerVoter ?? 1;

  const { data, isLoading, isError, refetch } = useGetTopicBallots(selectedTopicId ?? 0, {
    query: {
      enabled: open && !!selectedTopicId,
      queryKey: getGetTopicBallotsQueryKey(selectedTopicId ?? 0),
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const members = (data?.members ?? []).filter(
      (m) =>
        !q ||
        m.displayName.toLowerCase().includes(q) ||
        (m.group ?? "").toLowerCase().includes(q),
    );
    return sortMembers(members);
  }, [data, search]);

  const submit = (m: BallotMember, body: AdminBallotInput) => {
    if (!selectedTopicId) return;
    setPendingUserId(m.userId);
    setMemberVote.mutate(
      { topicId: selectedTopicId, userId: m.userId, data: body },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetTopicBallotsQueryKey(selectedTopicId) });
          queryClient.invalidateQueries({ queryKey: getGetTopicResultsQueryKey(selectedTopicId) });
        },
        onError: (err) => {
          const apiMessage = (err as { data?: { error?: string } } | null)?.data?.error;
          toast({ title: "No se pudo actualizar el voto", description: apiMessage ?? "El voto anterior se mantiene. Intenta de nuevo.", variant: "destructive" });
        },
        onSettled: () => setPendingUserId(null),
      },
    );
  };

  // Moción
  const currentOption = (m: BallotMember): VoteOption | null => {
    if (!m.voted || !m.voteLabel) return null;
    const v = m.voteLabel as VoteOption;
    return v === "favor" || v === "contra" || v === "abstención" ? v : null;
  };

  // Candidatura única: candidateId de la asignación (null es abstención, undefined es sin voto).
  const singleSelection = (m: BallotMember): number | null | undefined => {
    if (!m.voted) return undefined;
    const alloc = (m.allocations ?? [])[0];
    if (!alloc) return undefined;
    return alloc.candidateId;
  };
  // Candidatura múltiple: ids elegidos (las filas de abstención traen candidateId nulo).
  const multiSelected = (m: BallotMember): Set<number> => {
    const s = new Set<number>();
    for (const a of m.allocations ?? []) if (a.candidateId !== null) s.add(a.candidateId);
    return s;
  };

  const setSingle = (m: BallotMember, candidateId: number | null) =>
    submit(m, { allocations: [{ candidateId, count: 1 }] });

  const toggleMulti = (m: BallotMember, candidateId: number) => {
    const next = multiSelected(m);
    if (next.has(candidateId)) {
      next.delete(candidateId);
    } else {
      if (next.size >= votesPerVoter) {
        toast({ title: `Se puede elegir hasta ${votesPerVoter} opción(es)`, variant: "destructive" });
        return;
      }
      next.add(candidateId);
    }
    submit(m, { allocations: [...next].map((id) => ({ candidateId: id, count: 1 })) });
  };

  const clearVote = (m: BallotMember) =>
    submit(m, isCandidato ? { allocations: null } : { option: null });

  const choice = (label: string, on: boolean, busy: boolean, onClick: () => void, key: string | number) => (
    <Button
      key={key}
      size="sm"
      variant="outline"
      aria-pressed={on}
      className={on ? ON : undefined}
      disabled={busy}
      onClick={onClick}
    >
      {label}
    </Button>
  );

  const renderControls = (m: BallotMember, busy: boolean) => {
    const clear = (
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => clearVote(m)}>
        Borrar voto<span className="sr-only"> de {m.displayName}</span>
      </Button>
    );
    const none = <Badge variant="outline">Sin voto</Badge>;

    if (!isCandidato) {
      const cur = currentOption(m);
      return (
        <>
          {OPTIONS.map((o) => choice(o.label, cur === o.value, busy, () => submit(m, { option: o.value }), o.value))}
          {cur !== null ? clear : none}
        </>
      );
    }

    if (isMultiple) {
      const sel = multiSelected(m);
      return (
        <>
          {candidates.map((c) => choice(c.name, sel.has(c.id), busy, () => toggleMulti(m, c.id), c.id))}
          {m.voted ? (
            <>
              <Badge variant="outline">{sel.size} de {votesPerVoter} · {votesPerVoter - sel.size} como abstención</Badge>
              {clear}
            </>
          ) : none}
        </>
      );
    }

    const cur = singleSelection(m);
    return (
      <>
        {candidates.map((c) => choice(c.name, cur === c.id, busy, () => setSingle(m, c.id), c.id))}
        {choice("Abstención", cur === null, busy, () => setSingle(m, null), "abst")}
        {cur !== undefined ? clear : none}
      </>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-4xl">
        <DialogHeader>
          <DialogTitle>Editar votaciones</DialogTitle>
          <DialogDescription>
            {isCandidato && isMultiple
              ? `Marca hasta ${votesPerVoter} opción(es) por miembre; el resto cuenta como abstención. El peso se toma del valor actual de la persona.`
              : "Cambia o borra el voto de cada miembre. El peso se toma del valor actual de la persona."}
          </DialogDescription>
        </DialogHeader>

        {editableTopics.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Esta sesión todavía no tiene votaciones que corregir.</p>
        ) : (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_14rem]">
              <div className="space-y-1">
                <Label htmlFor="ev-topic">Votación</Label>
                <Select
                  value={selectedTopicId ? String(selectedTopicId) : ""}
                  onValueChange={(v) => setTopicId(parseInt(v, 10))}
                >
                  <SelectTrigger id="ev-topic"><SelectValue placeholder="Elegir votación" /></SelectTrigger>
                  <SelectContent>
                    {editableTopics.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        {t.title}
                        {t.type === "candidato" ? (t.candidateMode === "multiple" ? " · candidatura múltiple" : " · candidatura") : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="ev-search">Buscar por nombre o estamento</Label>
                <Input id="ev-search" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
            </div>

            {isLoading ? (
              <div className="flex justify-center py-6"><Spinner aria-label="Cargando votos" /></div>
            ) : isError ? (
              <div role="alert" className="border p-4 text-sm">
                <p className="font-medium">No se pudieron cargar los votos de esta votación.</p>
                <Button size="sm" variant="outline" className="mt-3" onClick={() => refetch()}>Reintentar</Button>
              </div>
            ) : (
              <ul className="max-h-[55vh] divide-y overflow-y-auto border-y">
                {filtered.map((m) => {
                  const key = estamentoOf(m.group);
                  const busy = pendingUserId === m.userId && setMemberVote.isPending;
                  return (
                    <li key={m.userId} className="flex flex-col gap-2 py-3 text-sm sm:flex-row sm:items-start sm:gap-3">
                      <div className="flex min-w-0 items-start gap-2 sm:w-48 sm:shrink-0">
                        <ShapeMark estamento={key} filled={m.status === "present"} />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{m.displayName}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {ESTAMENTOS[key].short} · peso {m.weight}
                            {m.status === "checkedOut" && " · retirade"}
                            {m.status === "absent" && " · ausente"}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-1 flex-wrap items-center gap-1 sm:justify-end">
                        {renderControls(m, busy)}
                      </div>
                    </li>
                  );
                })}
                {filtered.length === 0 && (
                  <li className="py-6 text-center text-sm text-muted-foreground">
                    {search ? "Ningún miembre coincide con la búsqueda." : "No hay miembres en esta votación."}
                  </li>
                )}
              </ul>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
