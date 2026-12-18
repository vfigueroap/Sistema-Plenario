import { expect, it } from "vitest";
import { buildGroupStats, estamentoOf } from "./groups";

it("reúne los alias de cada estamento y separa presentes de totales", () => {
  expect(["Mesa Directiva FECh", "COSEFECH", "Consejeros FECh", "CEE", "CED", "Delegade CEO", "Externo", null].map(estamentoOf))
    .toEqual(["mesa", "cosefech", "consejero", "cee", "cee", "cee", "otro", "otro"]);
  expect(buildGroupStats([{ group: "CEE", votingWeight: 3 }], [{ group: "CED", votingWeight: 2 }, { group: "Mesa Directiva FECh", votingWeight: 1 }]))
    .toEqual([
      { key: "mesa", presentCount: 0, totalCount: 1, presentWeight: 0, totalWeight: 1 },
      { key: "cee", presentCount: 1, totalCount: 2, presentWeight: 3, totalWeight: 5 },
    ]);
});
