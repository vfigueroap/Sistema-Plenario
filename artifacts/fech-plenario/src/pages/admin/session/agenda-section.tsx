import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useCreateAgendaPoint,
  useDeleteAgendaPoint,
  useReorderAgendaPoints,
  getListAgendaPointsQueryKey,
  getListTopicsQueryKey,
  type AgendaPoint,
} from "@workspace/api-client-react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { PointNumber, formatMinutes } from "@/components/session-agenda";
import { useToast } from "@/hooks/use-toast";

/** Tabla de la sesión editable: agregar, reordenar y quitar puntos. */
export function AgendaSection({ sessionId, points }: { sessionId: number; points: AgendaPoint[] }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const createPoint = useCreateAgendaPoint();
  const deletePoint = useDeleteAgendaPoint();
  const reorder = useReorderAgendaPoints();
  const [title, setTitle] = useState("");
  const [hours, setHours] = useState("");
  const [minutes, setMinutes] = useState("");
  const [toDelete, setToDelete] = useState<AgendaPoint | null>(null);

  const sorted = [...points].sort((a, b) => a.position - b.position || a.id - b.id);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: getListAgendaPointsQueryKey(sessionId) });

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title) return;
    const total = (parseInt(hours, 10) || 0) * 60 + (parseInt(minutes, 10) || 0);
    createPoint.mutate({ id: sessionId, data: { title, estimatedMinutes: total > 0 ? total : null } }, {
      onSuccess: () => {
        setTitle("");
        setHours("");
        setMinutes("");
        invalidate();
        toast({ title: "Punto agregado a la tabla" });
      },
      onError: () => toast({ title: "No se pudo agregar el punto", description: "Intenta de nuevo.", variant: "destructive" }),
    });
  };

  const move = (index: number, dir: -1 | 1) => {
    const arr = [...sorted];
    const target = index + dir;
    if (target < 0 || target >= arr.length) return;
    [arr[index], arr[target]] = [arr[target], arr[index]];
    reorder.mutate({ id: sessionId, data: { orderedIds: arr.map((p) => p.id) } }, {
      onSuccess: invalidate,
      onError: () => toast({ title: "No se pudo reordenar la tabla", description: "El orden anterior se mantiene.", variant: "destructive" }),
    });
  };

  return (
    <section aria-labelledby="tabla-titulo">
      <h2 id="tabla-titulo" className="mb-3 text-xl font-bold">Tabla de la sesión</h2>

      {sorted.length === 0 ? (
        <p className="border border-dashed p-4 text-muted-foreground">La tabla está vacía. Agrega el primer punto con el formulario de abajo.</p>
      ) : (
        <ol className="divide-y border-y">
          {sorted.map((p, i) => (
            <li key={p.id} className="flex flex-wrap items-center py-3">
              <PointNumber index={i} />
              <span className="min-w-0 flex-1 text-lg leading-tight">{p.title}</span>
              <span className="mx-3 whitespace-nowrap text-sm tabular-nums text-muted-foreground">{formatMinutes(p.estimatedMinutes) ?? "Sin duración"}</span>
              <div className="flex items-center">
                <Button variant="ghost" size="icon" aria-label={`Subir el punto ${i + 1}`} disabled={i === 0 || reorder.isPending} onClick={() => move(i, -1)}><ArrowUp aria-hidden="true" /></Button>
                <Button variant="ghost" size="icon" aria-label={`Bajar el punto ${i + 1}`} disabled={i === sorted.length - 1 || reorder.isPending} onClick={() => move(i, 1)}><ArrowDown aria-hidden="true" /></Button>
                <Button variant="ghost" size="icon" aria-label={`Quitar el punto ${i + 1}: ${p.title}`} onClick={() => setToDelete(p)}><Trash2 aria-hidden="true" /></Button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <form onSubmit={add} className="mt-4 grid items-end gap-3 sm:grid-cols-[1fr_5rem_5rem_auto]">
        <div className="space-y-1">
          <Label htmlFor="ap-title">Nuevo punto</Label>
          <Input id="ap-title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="ap-hours">Horas</Label>
          <Input id="ap-hours" type="number" min={0} value={hours} onChange={(e) => setHours(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="ap-minutes">Minutos</Label>
          <Input id="ap-minutes" type="number" min={0} max={59} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </div>
        <Button type="submit" disabled={createPoint.isPending || !title}>Agregar punto</Button>
      </form>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => { if (!o) setToDelete(null); }}
        title={`¿Quitar el punto «${toDelete?.title ?? ""}» de la tabla?`}
        description="Las mociones asignadas a este punto quedan sin punto de la tabla."
        confirmLabel="Quitar punto"
        pending={deletePoint.isPending}
        onConfirm={() => toDelete && deletePoint.mutate({ pointId: toDelete.id }, {
          onSuccess: () => {
            invalidate();
            queryClient.invalidateQueries({ queryKey: getListTopicsQueryKey(sessionId) });
            setToDelete(null);
          },
          onError: () => { setToDelete(null); toast({ title: "No se pudo quitar el punto", description: "Sigue en la tabla. Intenta de nuevo.", variant: "destructive" }); },
        })}
      />
    </section>
  );
}
