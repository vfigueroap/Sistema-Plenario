import { liveQueryInterval } from "@/lib/realtime";
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetTopicBallots,
  getGetTopicBallotsQueryKey,
  useAdminCheckoutMember,
  useAdminReactivateMember,
  getListAttendanceQueryKey,
  type BallotMember,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ShapeMark } from "@/components/shape-mark";
import { useToast } from "@/hooks/use-toast";
import { useRealtimeStatus } from "@/hooks/use-realtime-status";
import { ESTAMENTOS, ESTAMENTO_ORDER, estamentoOf } from "@/lib/groups";
import { Check, Minus } from "lucide-react";

// Presentes primero, luego retirades y al final ausentes, sea cual sea el orden elegido.
const STATUS_RANK: Record<BallotMember["status"], number> = {
  present: 0,
  checkedOut: 1,
  absent: 2,
};

const SORT_LABEL = { grupo: "Estamento", nombre: "Nombre", voto: "Voto" } as const;
type SortMode = keyof typeof SORT_LABEL;

function sortBallots(members: BallotMember[], mode: SortMode): BallotMember[] {
  return [...members].sort((a, b) => {
    const sr = STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (sr !== 0) return sr;
    if (mode === "voto") {
      const vr = Number(b.voted) - Number(a.voted);
      if (vr !== 0) return vr;
    }
    if (mode === "grupo") {
      const gr = ESTAMENTO_ORDER.indexOf(estamentoOf(a.group)) - ESTAMENTO_ORDER.indexOf(estamentoOf(b.group));
      if (gr !== 0) return gr;
    }
    return a.displayName.localeCompare(b.displayName);
  });
}

function VoteState({ m }: { m: BallotMember }) {
  if (m.status === "absent") return <Badge variant="outline">Ausente</Badge>;
  if (m.status === "checkedOut") return <Badge variant="outline">Retirade</Badge>;
  return m.voted ? (
    <span className="inline-flex items-center gap-1 text-sm font-medium"><Check className="h-4 w-4" aria-hidden="true" /> Votó</span>
  ) : (
    <span className="inline-flex items-center gap-1 text-sm text-muted-foreground"><Minus className="h-4 w-4" aria-hidden="true" /> No votó</span>
  );
}

export function TopicBallotsPanel({
  topicId,
  sessionId,
  allowCheckout = false,
  live = false,
  enabled = true,
}: {
  topicId: number;
  sessionId?: number;
  allowCheckout?: boolean;
  live?: boolean;
  enabled?: boolean;
}) {
  const [sortMode, setSortMode] = useState<SortMode>("grupo");
  const [toCheckout, setToCheckout] = useState<BallotMember | null>(null);
  const realtime = useRealtimeStatus();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const checkout = useAdminCheckoutMember();
  const reactivate = useAdminReactivateMember();

  const { data, isLoading, isError, refetch } = useGetTopicBallots(topicId, {
    query: {
      enabled: enabled && !!topicId,
      // Con el socket conectado, las actualizaciones llegan solas; el sondeo es el respaldo.
      refetchInterval: live && realtime === "connected" ? false : liveQueryInterval,
      queryKey: getGetTopicBallotsQueryKey(topicId),
    },
  });

  const sorted = useMemo(() => sortBallots(data?.members ?? [], sortMode), [data, sortMode]);
  const votedCount = useMemo(() => (data?.members ?? []).filter((m) => m.voted).length, [data]);
  const presentCount = useMemo(() => (data?.members ?? []).filter((m) => m.status === "present").length, [data]);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: getGetTopicBallotsQueryKey(topicId) });
    if (sessionId) queryClient.invalidateQueries({ queryKey: getListAttendanceQueryKey(sessionId) });
  };

  const handleCheckout = () => {
    if (!sessionId || !toCheckout) return;
    const { userId, displayName: name } = toCheckout;
    checkout.mutate(
      { id: sessionId, userId },
      {
        onSuccess: () => {
          toast({ title: `${name} fue retirade de la sesión` });
          refresh();
        },
        onError: () => toast({ title: "No se pudo retirar a la persona", description: "Intenta de nuevo.", variant: "destructive" }),
        onSettled: () => setToCheckout(null),
      },
    );
  };

  const handleReactivate = (userId: number, name: string) => {
    if (!sessionId) return;
    reactivate.mutate(
      { id: sessionId, userId },
      {
        onSuccess: () => {
          toast({ title: `${name} reingresó a la sesión` });
          refresh();
        },
        onError: () => toast({ title: "No se pudo reingresar a la persona", description: "Intenta de nuevo.", variant: "destructive" }),
      },
    );
  };

  if (isLoading) return <div className="flex justify-center py-6"><Spinner aria-label="Cargando el detalle de votos" /></div>;
  if (isError || !data) {
    return (
      <div role="alert" className="border p-4 text-sm">
        <p className="font-medium">No se pudo cargar el detalle de votos.</p>
        <p className="text-muted-foreground">Puede ser un corte de conexión. Tus datos no cambiaron.</p>
        <Button size="sm" variant="outline" className="mt-3" onClick={() => refetch()}>Reintentar</Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Votaron <span className="font-semibold tabular-nums text-foreground">{votedCount}</span> de{" "}
          <span className="font-semibold tabular-nums text-foreground">{presentCount}</span> personas presentes
        </p>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Orden de la lista">
          <span className="mr-1 text-sm text-muted-foreground">Ordenar:</span>
          {(Object.keys(SORT_LABEL) as SortMode[]).map((m) => (
            <Button
              key={m}
              size="sm"
              variant="outline"
              aria-pressed={sortMode === m}
              className={sortMode === m ? "border-foreground bg-muted font-bold" : undefined}
              onClick={() => setSortMode(m)}
            >
              {SORT_LABEL[m]}
            </Button>
          ))}
        </div>
      </div>

      <ul className="max-h-96 divide-y overflow-y-auto border-y">
        {sorted.map((m) => {
          const key = estamentoOf(m.group);
          const dimmed = m.status !== "present";
          return (
            <li key={m.userId} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
              <ShapeMark estamento={key} filled={!dimmed} />
              <div className="min-w-0 flex-1">
                <p className={`truncate font-medium ${dimmed ? "text-muted-foreground" : ""}`}>{m.displayName}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {m.faculty ? `${m.faculty} · ` : ""}{ESTAMENTOS[key].short} · peso {m.weight}
                </p>
              </div>
              {m.voteLabel && m.status === "present" && (
                <span className="max-w-32 truncate text-sm font-medium">{m.voteLabel}</span>
              )}
              <VoteState m={m} />
              {allowCheckout && sessionId && m.status === "present" && (
                <Button size="sm" variant="ghost" disabled={checkout.isPending} onClick={() => setToCheckout(m)}>
                  Retirar<span className="sr-only"> a {m.displayName}</span>
                </Button>
              )}
              {allowCheckout && sessionId && m.status === "checkedOut" && (
                <Button size="sm" variant="ghost" disabled={reactivate.isPending} onClick={() => handleReactivate(m.userId, m.displayName)}>
                  Reingresar<span className="sr-only"> a {m.displayName}</span>
                </Button>
              )}
            </li>
          );
        })}
        {sorted.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">No hay miembres en esta votación.</li>}
      </ul>

      <ConfirmDialog
        open={!!toCheckout}
        onOpenChange={(o) => { if (!o) setToCheckout(null); }}
        title={`¿Retirar a ${toCheckout?.displayName ?? ""} de la sesión?`}
        description="Dejará de contar para el quórum y no podrá votar. Puedes reingresarle después."
        confirmLabel="Retirar"
        pending={checkout.isPending}
        onConfirm={handleCheckout}
      />
    </div>
  );
}
