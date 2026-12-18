import { render, screen } from "@testing-library/react";
import type { AttendanceList } from "@workspace/api-client-react";
import { expect, it } from "vitest";
import { CodeDialog } from "./code-dialog";
import { QuorumDialog } from "./quorum-dialog";

const CODE = "XK7Q2";
const attendance = {
  present: [{ userId: 1, displayName: "Ana", group: "COSEFECH", faculty: null, votingWeight: 1, timestamp: "2026-01-01T10:00:00Z", modality: "presencial" }],
  absent: [{ id: 2, username: "beto", displayName: "Beto", group: "COSEFECH", faculty: null, votingWeight: 1, votingWeightAlt: 1, active: true, rol: "miembro" }],
  checkedOut: [],
  totalWeight: 2,
  presentWeight: 1,
} as AttendanceList;

it("el diálogo de quórum proyectado nunca muestra el código de asistencia", () => {
  render(<QuorumDialog open onOpenChange={() => {}} title="Pleno de diciembre" attendance={attendance} />);
  expect(screen.getByText(/Quórum de la sesión: Pleno de diciembre/)).toBeInTheDocument();
  expect(screen.getByText("Sin quórum")).toBeInTheDocument();
  expect(document.body.textContent).not.toContain(CODE);
});

it("el código solo aparece en su propio diálogo, cuando la Mesa lo abre", () => {
  const view = render(<CodeDialog open={false} onOpenChange={() => {}} title="Pleno de diciembre" code={CODE} />);
  expect(document.body.textContent).not.toContain(CODE);
  view.rerender(<CodeDialog open onOpenChange={() => {}} title="Pleno de diciembre" code={CODE} />);
  expect(screen.getByText(CODE)).toBeInTheDocument();
});
