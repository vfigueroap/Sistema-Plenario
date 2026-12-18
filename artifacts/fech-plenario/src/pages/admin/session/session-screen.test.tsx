import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { Route, Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { expect, it, vi } from "vitest";

const CODE = "XK7Q2";
let attendanceState: { data?: unknown; isError: boolean };
const empty = { data: [], isError: false };
vi.mock("@workspace/api-client-react", () => {
  const q = (data: unknown) => () => ({ data, isLoading: false, isError: false, refetch: vi.fn() });
  const key = () => ["k"];
  return {
    useGetSession: q({ id: 1, title: "Pleno de diciembre", status: "abierta", sessionCode: CODE, speakingRoundOpen: false, createdAt: "2026-01-01" }),
    useListAttendance: () => ({ ...attendanceState, refetch: vi.fn() }),
    useListTopics: () => empty,
    useListAgendaPoints: () => empty,
    useListMembers: () => empty,
    useListSpeakingTurns: () => empty,
    useUpdateSession: () => ({ mutate: vi.fn(), isPending: false }),
    getListMembersQueryKey: key, getGetSessionQueryKey: key, getListAttendanceQueryKey: key,
    getListTopicsQueryKey: key, getListAgendaPointsQueryKey: key, getListSpeakingTurnsQueryKey: key,
  };
});
vi.mock("@/lib/realtime", () => ({ liveQueryInterval: false }));
vi.mock("@/hooks/use-session-live", () => ({ useSessionLive: () => ({ connected: true }) }));
vi.mock("@/components/layout", () => ({ AppLayout: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/components/realtime-status-badge", () => ({ RealtimeStatusBadge: () => null }));
vi.mock("./activity", () => ({ Activity: () => null }));
vi.mock("./speaking-section", () => ({ SpeakingSection: () => null }));
vi.mock("./topics-section", () => ({ TopicsSection: () => null }));
vi.mock("./agenda-section", () => ({ AgendaSection: () => null }));
vi.mock("./attendance-section", () => ({ AttendanceSection: () => null }));
vi.mock("./administration", () => ({ Administration: () => null }));
vi.mock("./open-session-dialog", () => ({ OpenSessionDialog: () => null }));

const { default: AdminSessionDetail } = await import("../session-detail");

function page() {
  const { hook } = memoryLocation({ path: "/admin/sessions/1" });
  return (
    <QueryClientProvider client={new QueryClient()}>
      <Router hook={hook}><Route path="/admin/sessions/:id"><AdminSessionDetail /></Route></Router>
    </QueryClientProvider>
  );
}

it("proyectar el quórum desde la pantalla de sesión no muestra el código; mostrar código sí", () => {
  attendanceState = { data: { present: [], absent: [], checkedOut: [], totalWeight: 2, presentWeight: 1 }, isError: false };
  render(page());
  expect(document.body.textContent).not.toContain(CODE);
  fireEvent.click(screen.getByRole("button", { name: "Proyectar quórum" }));
  expect(screen.getByText(/Quórum de la sesión/)).toBeInTheDocument();
  expect(document.body.textContent).not.toContain(CODE);
});

it("si la asistencia falla, el quórum dice que no está disponible y no muestra ceros", () => {
  attendanceState = { data: undefined, isError: true };
  render(page());
  expect(screen.getByText(/No disponible: no se pudo cargar la asistencia/)).toBeInTheDocument();
  expect(document.body.textContent).not.toContain("0.00");
  expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
});

it("si falla una actualización con datos previos, avisa que el quórum no está al día", () => {
  attendanceState = { data: { present: [], absent: [], checkedOut: [], totalWeight: 2, presentWeight: 1 }, isError: true };
  render(page());
  expect(screen.getByText("Dato sin actualizar")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Proyectar quórum" }));
  expect(screen.getByText(/falló la última consulta de asistencia/)).toBeInTheDocument();
});
