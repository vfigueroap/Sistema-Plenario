
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetPublicHistory, getGetPublicHistoryQueryKey,
  useGetPublicMembers, getGetPublicMembersQueryKey,
} from "@workspace/api-client-react";
import { subscribePublicRefresh } from "@/lib/realtime";
import { Button } from "@/components/ui/button";
import { RefreshButton } from "@/components/refresh-button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Inicio } from "./public/inicio";
import { PlenoFacil } from "./public/pleno-facil";
import { Composicion } from "./public/composicion";
import { Asistencias } from "./public/asistencias";
import { Palabra } from "./public/palabra";
import { Sesiones } from "./public/sesiones";
import { buildAttendance, buildSpeakers } from "./public/data";

export default function PublicHome() {
  const [tab, setTab] = useState("inicio");
  const [openedTabs, setOpenedTabs] = useState<string[]>(["inicio"]);
  const queryClient = useQueryClient();
  useEffect(() => subscribePublicRefresh(queryClient), [queryClient]);

  const history = useGetPublicHistory({ query: { queryKey: getGetPublicHistoryQueryKey() } });
  const members = useGetPublicMembers({
    query: { queryKey: getGetPublicMembersQueryKey(), staleTime: 5 * 60 * 1000 },
  });
  const sessions = useMemo(() => [...(history.data ?? [])].sort((a, b) =>
    (b.scheduledAt ?? b.createdAt).localeCompare(a.scheduledAt ?? a.createdAt) || b.sessionId - a.sessionId), [history.data]);
  const past = sessions.filter((s) => s.phase === "pasado");
  const attendance = useMemo(() => buildAttendance(sessions), [sessions]);
  const speakers = useMemo(() => buildSpeakers(sessions, attendance), [sessions, attendance]);
  const panels = [
    { id: "inicio", label: "Inicio", title: "Sistema Plenario", content: <Inicio sessions={sessions} memberCount={members.data?.length ?? (members.isError ? "No disponible" : "Cargando")} openArchive={() => {
      setTab("sesiones");
      requestAnimationFrame(() => document.getElementById("public-sesiones-title")?.focus());
    }} /> },
    { id: "facil", label: "Pleno fácil", title: "Pleno fácil", content: <PlenoFacil past={past} /> },
    { id: "composicion", label: "Composición", title: "Composición del Pleno", content: <Composicion members={members.data ?? []} /> },
    { id: "asistencias", label: "Asistencia y votos", title: "Asistencia y votos por integrante", content: <Asistencias attendance={attendance} /> },
    { id: "palabra", label: "Uso de la palabra", title: "Uso de la palabra", content: <Palabra speakers={speakers} past={past} /> },
    { id: "sesiones", label: "Sesiones", title: "Actas y resultados", content: <Sesiones past={past} /> },
  ];

  return (
    <Tabs value={tab} onValueChange={(id) => {
      setTab(id);
      if (!openedTabs.includes(id)) setOpenedTabs((ids) => [...ids, id]);
    }} className="min-h-screen text-foreground">
      <header className="border-b border-foreground bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <img src={import.meta.env.BASE_URL + "logo-fech.png"} alt="FECh 1906" width={22} height={44} className="h-11 w-auto shrink-0" />
            <div><p className="font-display text-lg font-bold">Pleno FECh</p><p className="text-xs text-muted-foreground">Portal de Transparencia</p></div>
          </div>
          <div className="flex items-center gap-2">
            <RefreshButton variant="outline" iconOnly />
            <Button asChild><Link href="/login">Ingresar</Link></Button>
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-4">
          <TabsList aria-label="Portal de Transparencia" className="border-b-0">
            {panels.map(({ id, label }) => <TabsTrigger key={id} value={id}>{label}</TabsTrigger>)}
          </TabsList>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {panels.map(({ id, title, content }) => {
          const query = id === "composicion" ? members : history;
          const keepFilters = (id === "asistencias" || id === "palabra") && openedTabs.includes(id);
          return (
            <TabsContent key={id} value={id} forceMount={keepFilters || undefined} className="mt-0 space-y-8 data-[state=inactive]:hidden">
              <h1 id={"public-" + id + "-title"} tabIndex={-1} className={id === "inicio" ? "sr-only" : "border-b-2 border-foreground pb-3 text-3xl font-bold"}>{title}</h1>
              {query.isLoading ? <p role="status">Cargando datos del portal…</p> : query.isError && !query.data ? (
                <div role="alert" className="space-y-3">
                  <p>No se pudieron cargar los datos. Vuelve a solicitar la información al portal.</p>
                  <Button variant="outline" onClick={() => void query.refetch()}>Reintentar</Button>
                </div>
              ) : content}
            </TabsContent>
          );
        })}
      </main>

      <footer className="mt-16 border-t-2 border-foreground bg-card">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8 sm:flex-row sm:items-start sm:gap-8">
          <img src={import.meta.env.BASE_URL + "logo-fech.png"} alt="FECh 1906" width={41} height={80} className="h-20 w-auto shrink-0 self-center sm:self-start" />
          <div className="space-y-2 text-center text-sm leading-relaxed text-muted-foreground sm:text-left">
            <p className="font-bold text-foreground">Federación de Estudiantes de la Universidad de Chile</p>
            <p className="font-medium italic text-primary">
              «La transparencia es parte de la democracia: lo que se decide en común, se ve en común.»
            </p>
            <p>
              Esta plataforma es una iniciativa creada y mantenida por la Federación de Estudiantes de la
              Universidad de Chile, 2026 – 2027, y no asume ningún costo para la federación.
            </p>
            <p>Contacto: <a href="mailto:mesa@fech.cl" className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline">mesa@fech.cl</a></p>
          </div>
        </div>
        <div className="border-t border-border py-3 text-center text-xs text-muted-foreground">
          Portal de Transparencia del Pleno · FECh 2026 – 2027
        </div>
      </footer>
    </Tabs>
  );
}
