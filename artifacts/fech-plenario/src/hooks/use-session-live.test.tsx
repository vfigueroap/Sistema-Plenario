import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const handlers: Record<string, (payload?: unknown) => void> = {};
const socket = {
  connected: false,
  emit: vi.fn(),
  on: (event: string, fn: (payload?: unknown) => void) => { handlers[event] = fn; },
  off: vi.fn(),
};
vi.mock("@/lib/realtime", () => ({ getSocket: () => socket, usesRealtimePolling: false, subscribeRealtimePolling: vi.fn() }));

const predicates: ((q: { queryKey: readonly unknown[] }) => boolean)[] = [];
vi.mock("@/lib/live-invalidate", () => ({
  scheduleInvalidate: vi.fn(),
  scheduleInvalidateAll: vi.fn(),
  scheduleInvalidatePredicate: (_c: unknown, _id: string, predicate: (q: { queryKey: readonly unknown[] }) => boolean) => { predicates.push(predicate); },
}));

const { useSessionLive } = await import("./use-session-live");

it("el evento de cierre de moción o sesión invalida resultados y detalle de la boleta", () => {
  const client = new QueryClient();
  renderHook(() => useSessionLive(1), { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
  handlers["session:changed"]();
  expect(predicates).toHaveLength(1);
  expect(predicates[0]({ queryKey: ["/api/topics/5/results"] })).toBe(true);
  expect(predicates[0]({ queryKey: ["/api/topics/5/ballots"] })).toBe(true);
  expect(predicates[0]({ queryKey: ["/api/sessions/1"] })).toBe(false);
});
