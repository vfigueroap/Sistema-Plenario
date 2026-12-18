import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useUpdateMemberAttendance, getListAttendanceQueryKey, type AttendanceList } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

/** Corrección de la asistencia ya registrada: presentes, retirades y ausentes. */
export function AttendanceEditDialog({ sessionId, attendance, open, onOpenChange }: {
  sessionId: number;
  attendance: AttendanceList | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const update = useUpdateMemberAttendance();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"nombre" | "grupo">("nombre");

  const setPresence = (userId: number, present: boolean, modality?: "online" | "presencial", justified?: boolean) =>
    update.mutate({ id: sessionId, userId, data: { present, modality, justified } }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListAttendanceQueryKey(sessionId) }),
      onError: () => toast({ title: "No se pudo cambiar la asistencia", description: "El registro anterior se mantiene.", variant: "destructive" }),
    });

  const filterSort = <T extends { displayName: string; group?: string | null }>(rows: T[]): T[] => {
    const q = search.trim().toLowerCase();
    const filtered = q ? rows.filter((r) => r.displayName.toLowerCase().includes(q) || (r.group ?? "").toLowerCase().includes(q)) : rows;
    return [...filtered].sort((a, b) => {
      if (sort === "grupo") {
        const g = (a.group ?? "").localeCompare(b.group ?? "");
        if (g !== 0) return g;
      }
      return a.displayName.localeCompare(b.displayName);
    });
  };

  const present = filterSort(attendance?.present ?? []);
  const checkedOut = filterSort(attendance?.checkedOut ?? []);
  const absent = filterSort(attendance?.absent ?? []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Editar asistencia</DialogTitle>
          <DialogDescription>Corrige el registro de asistencia de esta sesión. Cada cambio se guarda al instante.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
          <div className="space-y-1">
            <Label htmlFor="att-search">Buscar por nombre o estamento</Label>
            <Input id="att-search" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="att-sort">Ordenar por</Label>
            <Select value={sort} onValueChange={(v) => setSort(v as "nombre" | "grupo")}>
              <SelectTrigger id="att-sort"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="nombre">Nombre</SelectItem>
                <SelectItem value="grupo">Estamento</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="max-h-[55vh] space-y-6 overflow-y-auto">
          <section>
            <h3 className="mb-1 text-base font-bold">Presentes ({present.length})</h3>
            {present.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nadie presente{search ? " con esa búsqueda" : " todavía"}.</p>
            ) : (
              <ul className="divide-y border-y">
                {present.map((m) => (
                  <li key={m.userId} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                    <span className="min-w-0 flex-1 truncate">{m.displayName}</span>
                    <Select value={m.modality} onValueChange={(v) => setPresence(m.userId, true, v as "online" | "presencial")}>
                      <SelectTrigger className="w-36" aria-label={`Modalidad de ${m.displayName}`}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="presencial">Presencial</SelectItem>
                        <SelectItem value="online">Online</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button size="sm" variant="outline" onClick={() => setPresence(m.userId, false)}>
                      Marcar ausente<span className="sr-only">: {m.displayName}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {(attendance?.checkedOut.length ?? 0) > 0 && (
            <section>
              <h3 className="mb-1 text-base font-bold">Retirades ({checkedOut.length})</h3>
              <ul className="divide-y border-y">
                {checkedOut.map((m) => (
                  <li key={m.userId} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">{m.displayName}</span>
                    <Button size="sm" variant="outline" onClick={() => setPresence(m.userId, true, m.modality)}>
                      Reactivar<span className="sr-only">: {m.displayName}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h3 className="mb-1 text-base font-bold">Ausentes ({absent.length})</h3>
            {absent.length === 0 ? (
              <p className="text-sm text-muted-foreground">{search ? "Nadie ausente con esa búsqueda." : "Todas las personas asistieron."}</p>
            ) : (
              <ul className="divide-y border-y">
                {absent.map((m) => {
                  const justified = attendance?.justifiedIds?.includes(m.id) ?? false;
                  return (
                    <li key={m.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                      <span className="min-w-0 flex-1 truncate">
                        {m.displayName}
                        {justified && <Badge variant="outline" className="ml-2">Inasistencia justificada</Badge>}
                      </span>
                      <Button size="sm" variant="outline" onClick={() => setPresence(m.id, true, "presencial")}>
                        Presencial<span className="sr-only">: {m.displayName}</span>
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setPresence(m.id, true, "online")}>
                        Online<span className="sr-only">: {m.displayName}</span>
                      </Button>
                      <Button size="sm" variant="ghost" title="La ausencia justificada sigue sin contar para el quórum ni los votos" onClick={() => setPresence(m.id, false, undefined, !justified)}>
                        {justified ? "Quitar justificación" : "Justificar"}<span className="sr-only">: {m.displayName}</span>
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
