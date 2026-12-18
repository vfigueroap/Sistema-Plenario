import { useState } from "react";
import { Link } from "wouter";
import { useListSessions, useCreateSession, getListSessionsQueryKey, type Session } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useLobbyLive } from "@/hooks/use-lobby-live";
import { ActasEnLoteDialog } from "@/components/actas-en-lote-dialog";
import { liveQueryInterval } from "@/lib/realtime";

function SessionDate({ session }: { session: Session }) {
  return <p className="text-sm text-muted-foreground">
    {session.scheduledAt ? new Date(session.scheduledAt).toLocaleString("es-CL") : "Sin fecha programada"}
    {session.location && " · " + session.location}
    {session.meetingLink && " · Con enlace"}
    {session.actaObjectPath && " · Con acta"}
  </p>;
}

export default function AdminDashboard() {
  const { data: sessions, isLoading, isError, refetch } = useListSessions({
    query: { refetchInterval: liveQueryInterval, queryKey: getListSessionsQueryKey() },
  });
  const createSession = useCreateSession();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  useLobbyLive();

  const [formOpen, setFormOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newScheduledAt, setNewScheduledAt] = useState("");
  const [newMeetingLink, setNewMeetingLink] = useState("");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle) return;
    createSession.mutate({
      data: {
        title: newTitle,
        location: newLocation || undefined,
        scheduledAt: newScheduledAt ? new Date(newScheduledAt).toISOString() : undefined,
        meetingLink: newMeetingLink.trim() || undefined,
      },
    }, {
      onSuccess: () => {
        setNewTitle("");
        setNewLocation("");
        setNewScheduledAt("");
        setNewMeetingLink("");
        setFormOpen(false);
        queryClient.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        toast({ title: "Sesión creada exitosamente" });
      },
      onError: () => toast({ title: "Error al crear sesión", variant: "destructive" }),
    });
  };

  const timestamp = (s: Session) => s.scheduledAt ? new Date(s.scheduledAt).getTime() : 0;
  const ordered = [...(sessions ?? [])].sort((a, b) => timestamp(b) - timestamp(a));
  const now = Date.now();
  const active = ordered.filter((s) => s.status === "abierta");
  const future = ordered.filter((s) => s.status !== "abierta" && timestamp(s) > now).reverse();
  const closed = ordered.filter((s) => s.status !== "abierta" && !(timestamp(s) > now));

  return (
    <AppLayout>
      <div className="space-y-8">
        <h1 className="border-b-2 border-foreground pb-3 text-3xl font-bold">Sesiones del pleno</h1>
        {isLoading ? <p role="status">Cargando sesiones…</p> : isError && !sessions ? (
          <div role="alert" className="space-y-3">
            <p>No se pudieron cargar las sesiones.</p>
            <Button variant="outline" onClick={() => void refetch()}>Reintentar</Button>
          </div>
        ) : (
          active.length > 0 && <section>
            <h2 className="mb-3 text-xl font-bold">En curso</h2>
            <ul className="divide-y divide-border border-y border-border">
              {active.map((s) => <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0"><h3 className="break-words text-lg font-semibold">{s.title}</h3><SessionDate session={s} /></div>
                <Button asChild><Link href={"/admin/sessions/" + s.id} aria-label={"Conducir sesión " + s.title}>Conducir sesión</Link></Button>
              </li>)}
            </ul>
          </section>
        )}

        <div className="flex flex-wrap gap-3">
          <ActasEnLoteDialog sessions={sessions ?? []} />
          <Button variant={active.length ? "outline" : "default"} onClick={() => setFormOpen((open) => !open)} aria-expanded={formOpen}>
            {formOpen ? "Cancelar creación" : "Nueva sesión"}
          </Button>
        </div>
        {formOpen && (
          <section className="space-y-3 border-y border-border py-3">
            <h2 className="text-xl font-bold">Nueva sesión</h2>
            <p className="text-sm text-muted-foreground">Al crearla se congela la ponderación de cada integrante para esta sesión.</p>
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid gap-3 md:grid-cols-3">
                <div className="min-w-0 space-y-1"><Label htmlFor="title">Título</Label><Input id="title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} autoFocus /></div>
                <div className="min-w-0 space-y-1"><Label htmlFor="location">Lugar</Label><Input id="location" value={newLocation} onChange={(e) => setNewLocation(e.target.value)} /></div>
                <div className="min-w-0 space-y-1"><Label htmlFor="scheduledAt">Fecha y hora</Label><Input id="scheduledAt" type="datetime-local" value={newScheduledAt} onChange={(e) => setNewScheduledAt(e.target.value)} /></div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="meetingLink">Enlace de la sesión</Label>
                <Input id="meetingLink" type="url" value={newMeetingLink} onChange={(e) => setNewMeetingLink(e.target.value)} />
                <p className="text-xs text-muted-foreground">El enlace será visible para todo el pleno.</p>
              </div>
              <Button type="submit" disabled={createSession.isPending || !newTitle}>{createSession.isPending ? "Creando sesión…" : "Crear sesión"}</Button>
            </form>
          </section>
        )}

        {sessions && (
          ordered.length ? (
            ([["Próximas", future, "Preparar"], ["Cerradas", closed, "Ver sesión"]] as const).map(([title, items, action]) => (
              items.length > 0 && (
                <section key={title}>
                  <h2 className="mb-3 text-xl font-bold">{title}</h2>
                  <ul className="divide-y divide-border border-y border-border">
                    {items.map((s) => (
                      <li key={s.id}>
                        <Link href={"/admin/sessions/" + s.id} className="flex min-h-11 flex-wrap items-center justify-between gap-3 py-3 hover:bg-muted">
                          <div className="min-w-0"><h3 className="break-words font-semibold">{s.title}</h3><SessionDate session={s} /></div>
                          <span className="text-sm font-semibold text-primary">{action}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            ))
          ) : <p>Aún no hay sesiones. Crea la primera con el botón «Nueva sesión».</p>
        )}
      </div>
    </AppLayout>
  );
}
