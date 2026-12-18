import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { Route, Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { beforeEach, expect, it, vi } from "vitest";

// La boleta lee todo de este hook: se maneja directo para fijar el estado de la moción en cada prueba.
let results: Record<string, unknown>;
let presentIds: number[];
let pending = false;
let dataUpdatedAt = 0;
const cast = vi.fn();
const refetch = vi.fn();
vi.mock("@workspace/api-client-react", () => ({
  useGetTopicResults: () => ({ data: results, dataUpdatedAt, isLoading: false, isError: false, refetch }),
  useGetMe: () => ({ data: { id: 7 } }),
  useListAttendance: () => ({ data: { present: presentIds.map((userId) => ({ userId })), absent: [], checkedOut: [] } }),
  getListAttendanceQueryKey: (id: number) => ["attendance", id],
  useCastVote: () => ({ mutate: cast, isPending: pending }),
  getGetTopicResultsQueryKey: (id: number) => ["topicResults", id],
}));
vi.mock("@/lib/realtime", () => ({ liveQueryInterval: false }));
vi.mock("@/hooks/use-session-live", () => ({ useSessionLive: () => ({ connected: true }) }));
vi.mock("@/components/layout", () => ({ AppLayout: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/components/topic-ballots-panel", () => ({ TopicBallotsPanel: () => null }));

const { default: MemberVote } = await import("./vote");

const base = { topicId: 5, sessionId: 1, title: "Aprobar el presupuesto", detail: null, status: "abierto", type: "mocion", candidateMode: null, eligible: true, myVote: null, myAllocations: [], votesPerVoter: 1, candidates: [] };

function page() {
  const { hook } = memoryLocation({ path: "/member/vote/5" });
  return (
    <QueryClientProvider client={new QueryClient()}>
      <Router hook={hook}>
        <Route path="/member/vote/:topicId"><MemberVote /></Route>
      </Router>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  cast.mockReset();
  refetch.mockReset();
  presentIds = [7];
  pending = false;
  dataUpdatedAt = 0;
  results = { ...base };
});

it("moción: radios nativos, resumen antes de emitir y voto sin color de voto", () => {
  render(page());
  const radios = screen.getAllByRole("radio");
  expect(radios.map((r) => (r as HTMLInputElement).value)).toEqual(["favor", "contra", "abstención"]);
  expect(screen.getByRole("button", { name: "Emitir voto" })).toBeDisabled();

  fireEvent.click(screen.getByRole("radio", { name: "En contra" }));
  expect(screen.getByText(/Vas a votar:/).textContent).toBe("Vas a votar: En contra. No podrás cambiarlo.");

  fireEvent.click(screen.getByRole("button", { name: "Emitir voto" }));
  expect(cast).toHaveBeenCalledTimes(1);
  expect(cast.mock.calls[0][0]).toEqual({ topicId: 5, data: { option: "contra" } });
});

it("candidatura múltiple: casillas con límite de votos y abstenciones implícitas", () => {
  results = {
    ...base,
    type: "candidato",
    candidateMode: "multiple",
    votesPerVoter: 2,
    candidates: [{ candidateId: 1, name: "Ana" }, { candidateId: 2, name: "Beto" }, { candidateId: 3, name: "Carla" }],
  };
  render(page());
  const boxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
  expect(boxes).toHaveLength(3);

  fireEvent.click(screen.getByRole("checkbox", { name: "Ana" }));
  expect(screen.getByText(/Vas a votar:/).textContent).toContain("El voto sin usar cuenta como abstención");

  fireEvent.click(screen.getByRole("checkbox", { name: "Beto" }));
  expect(screen.getByRole("checkbox", { name: "Carla" })).toBeDisabled();
  expect(screen.getByText(/Vas a votar:/).textContent).toBe("Vas a votar: Ana, Beto. No podrás cambiarlo.");

  fireEvent.click(screen.getByRole("button", { name: "Emitir voto" }));
  expect(cast.mock.calls[0][0]).toEqual({
    topicId: 5,
    data: { allocations: [{ candidateId: 1, count: 1 }, { candidateId: 2, count: 1 }] },
  });
});

it("si la moción se cierra mientras se elige, descarta la selección y no emite", () => {
  const view = render(page());
  fireEvent.click(screen.getByRole("radio", { name: "A favor" }));
  expect(screen.getByRole("button", { name: "Emitir voto" })).toBeEnabled();

  results = { ...base, status: "cerrado" };
  view.rerender(page());

  expect(screen.queryByRole("radio")).toBeNull();
  expect(screen.queryByRole("button", { name: "Emitir voto" })).toBeNull();
  expect(screen.getByRole("alert").textContent).toContain("La moción se cerró mientras elegías");
  expect(cast).not.toHaveBeenCalled();
});

it("si te retiran mientras eliges, descarta la selección aunque el resultado diga que eres elegible", () => {
  const view = render(page());
  fireEvent.click(screen.getByRole("radio", { name: "A favor" }));
  presentIds = [];
  view.rerender(page());
  expect(screen.queryByRole("radio")).toBeNull();
  expect(screen.getByRole("alert").textContent).toContain("te retiraron");
  expect(cast).not.toHaveBeenCalled();
});

it("muestra el comprobante al recibir el éxito aunque la consulta posterior no traiga el voto", () => {
  cast.mockImplementation((_vars: unknown, opts: { onSuccess: () => void }) => opts.onSuccess());
  const view = render(page());
  fireEvent.click(screen.getByRole("radio", { name: "A favor" }));
  fireEvent.click(screen.getByRole("button", { name: "Emitir voto" }));
  view.rerender(page());
  expect(screen.getByText("Tu voto quedó registrado")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Emitir voto" })).toBeNull();
});

it("ante una respuesta perdida no afirma que no se votó y pide comprobar", () => {
  cast.mockImplementation((_vars: unknown, opts: { onError: (e: unknown) => void }) => opts.onError(new Error("Failed to fetch")));
  render(page());
  fireEvent.click(screen.getByRole("radio", { name: "A favor" }));
  fireEvent.click(screen.getByRole("button", { name: "Emitir voto" }));
  expect(screen.getByRole("button", { name: "Comprobar mi voto" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Emitir voto" })).toBeNull();
  expect(document.body.textContent).not.toContain("No se emitió ningún voto");
});

it("si la moción se cierra con el envío en curso, no afirma que no se votó", () => {
  const view = render(page());
  fireEvent.click(screen.getByRole("radio", { name: "A favor" }));
  fireEvent.click(screen.getByRole("button", { name: "Emitir voto" }));
  pending = true;
  results = { ...base, status: "cerrado" };
  view.rerender(page());
  expect(document.body.textContent).not.toContain("no se emitió ningún voto");
});

it("si la Mesa borra el voto, aunque nunca se haya visto confirmado, retira el comprobante y permite votar de nuevo", () => {
  cast.mockImplementation((_vars: unknown, opts: { onSuccess: () => void }) => opts.onSuccess());
  const view = render(page());
  fireEvent.click(screen.getByRole("radio", { name: "A favor" }));
  fireEvent.click(screen.getByRole("button", { name: "Emitir voto" }));
  dataUpdatedAt = Date.now() + 1_000;
  view.rerender(page());
  expect(screen.getByText("Tu voto quedó registrado")).toBeInTheDocument();
  dataUpdatedAt = Date.now() + 20_000;
  view.rerender(page());
  expect(screen.queryByText("Tu voto quedó registrado")).toBeNull();
  expect(screen.getAllByRole("radio")).toHaveLength(3);
});
