import { describe, expect, it } from "vitest";
import { distributeCouncilWeights } from "../lib/councilWeights";

const total = (weights: Map<number, string>) =>
  [...weights.values()].reduce((sum, weight) => sum + Math.round(Number(weight) * 10_000), 0) / 10_000;

const roster = (count: number, inactive: number[] = []) =>
  Array.from({ length: count }, (_, index) => ({ id: index + 1, active: !inactive.includes(index + 1) }));

describe("distributeCouncilWeights", () => {
  it("always adds up to 45 points, whatever the number of active councillors", () => {
    for (const count of [1, 2, 7, 76, 75, 77, 101]) {
      expect(total(distributeCouncilWeights(roster(count)))).toBe(45);
    }
  });

  it("gives every active councillor the same share, within one ten-thousandth", () => {
    const shares = [...distributeCouncilWeights(roster(76)).values()].map(Number);
    expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(0.0001 + 1e-9);
  });

  it("sets a disabled councillor to 0 and spreads the 45 among the rest", () => {
    const before = distributeCouncilWeights(roster(76));
    const after = distributeCouncilWeights(roster(76, [10]));
    expect(after.get(10)).toBe("0.0000");
    expect(total(after)).toBe(45);
    expect(Number(after.get(1))).toBeGreaterThan(Number(before.get(1)));
  });

  it("recalculates when a councillor is re-enabled or a new one joins", () => {
    const reenabled = distributeCouncilWeights(roster(76));
    expect(Number(reenabled.get(10))).toBeGreaterThan(0);
    expect(total(reenabled)).toBe(45);
    const joined = distributeCouncilWeights(roster(77));
    expect(total(joined)).toBe(45);
    expect(Number(joined.get(77))).toBeCloseTo(45 / 77, 3);
  });

  it("returns zero for everyone when nobody is active", () => {
    const weights = distributeCouncilWeights(roster(3, [1, 2, 3]));
    expect([...weights.values()]).toEqual(["0.0000", "0.0000", "0.0000"]);
  });
});
