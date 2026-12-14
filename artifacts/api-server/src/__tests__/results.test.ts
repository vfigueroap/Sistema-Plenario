import { describe, expect, it } from "vitest";
import { applyMotionCorrection, computeTopicResult, computeCandidateResult, firstVoteTime, presenceWhenOpened } from "../lib/results";

interface VoteLike {
  userId: number;
  option: string;
  weightAtVote: string;
}

interface MemberLike {
  id: number;
  votingWeight: string;
}

const members: MemberLike[] = [
  { id: 1, votingWeight: "2" },
  { id: 2, votingWeight: "3" },
  { id: 3, votingWeight: "1" },
  { id: 4, votingWeight: "5" },
];

describe("computeTopicResult", () => {
  it("rectifies only the closed document-submission motion without changing the underlying tally", () => {
    const result = computeTopicResult(
      "cerrado", [{ userId: 1, option: "favor", weightAtVote: "5" }], members, new Set([1, 2]),
    );
    const topic = { id: 10121, sessionId: 10043, status: "cerrado" };
    expect(result.approved).toBe(true);
    expect(applyMotionCorrection(topic, result)).toEqual({
      ...result, approved: false,
      percentages: { ...result.percentages, favorPresentesRectificado: 40.69 },
    });
    expect(applyMotionCorrection({ ...topic, id: 10120 }, result)).toBe(result);
    expect(applyMotionCorrection({ ...topic, sessionId: 10042 }, result)).toBe(result);
    expect(applyMotionCorrection({ ...topic, status: "abierto" }, result)).toBe(result);
  });

  it("tallies favor/contra/abstención by frozen weight_at_vote", () => {
    const votes: VoteLike[] = [
      { userId: 1, option: "favor", weightAtVote: "2" },
      { userId: 2, option: "contra", weightAtVote: "3" },
      { userId: 3, option: "abstención", weightAtVote: "1" },
    ];
    const attendeeIds = new Set([1, 2, 3, 4]);

    const result = computeTopicResult("abierto", votes, members, attendeeIds);

    expect(result.weights.favor).toBe(2);
    expect(result.weights.contra).toBe(3);
    expect(result.weights.abstención).toBe(1);
    expect(result.weights.sinVoto).toBe(5); // member 4 attended but did not vote
    expect(result.weights.ausente).toBe(0);
    expect(result.weights.total).toBe(11);
    expect(result.voteCount).toBe(3);
  });

  it("uses the frozen weight_at_vote, not the member's current weight", () => {
    // Member 1 currently weighs 2, but voted while their weight was 10.
    const votes: VoteLike[] = [
      { userId: 1, option: "favor", weightAtVote: "10" },
    ];
    const attendeeIds = new Set([1]);

    const result = computeTopicResult(
      "abierto",
      votes,
      [{ id: 1, votingWeight: "2" }],
      attendeeIds,
    );

    expect(result.weights.favor).toBe(10);
    expect(result.weights.total).toBe(10);
  });

  it("counts non-voters as sinVoto (attended) or ausente (absent) using current weight", () => {
    const votes: VoteLike[] = [
      { userId: 1, option: "favor", weightAtVote: "2" },
    ];
    // Member 2 attended but did not vote -> sinVoto (weight 3)
    // Members 3 and 4 were absent -> ausente (weights 1 + 5 = 6)
    const attendeeIds = new Set([1, 2]);

    const result = computeTopicResult("abierto", votes, members, attendeeIds);

    expect(result.weights.favor).toBe(2);
    expect(result.weights.sinVoto).toBe(3);
    expect(result.weights.ausente).toBe(6);
    expect(result.weights.total).toBe(11);
  });

  it("computes percentages relative to the total weight", () => {
    const votes: VoteLike[] = [
      { userId: 1, option: "favor", weightAtVote: "2" },
      { userId: 2, option: "contra", weightAtVote: "2" },
    ];
    const attendeeIds = new Set([1, 2]);

    const result = computeTopicResult(
      "abierto",
      votes,
      [
        { id: 1, votingWeight: "2" },
        { id: 2, votingWeight: "2" },
      ],
      attendeeIds,
    );

    expect(result.percentages.favor).toBe(50);
    expect(result.percentages.contra).toBe(50);
    expect(result.percentages.total).toBe(100);
  });

  it("calculates historical approval from the recorded ballots and non-voters", () => {
    const votes: VoteLike[] = [
      { userId: 1, option: "favor", weightAtVote: "5" },
      { userId: 2, option: "contra", weightAtVote: "3" },
    ];
    const attendeeIds = new Set([1, 2, 4]);

    const result = computeTopicResult("cerrado", votes, members, attendeeIds);

    expect(result.approved).toBe(false);
    expect(result.weights.favor).toBe(5);
    expect(result.weights.contra).toBe(3);
    expect(result.weights.sinVoto).toBe(5);
    expect(result.weights.ausente).toBe(1);
  });

  it("counts attendees rather than their weights in an unweighted motion", () => {
    const votes = [{ userId: 1, option: "favor", weightAtVote: "70" }];
    const result = computeTopicResult("cerrado", votes, members, new Set([1, 2]), new Set(), false);
    expect(result.approved).toBe(false);
  });

  it("leaves approved=null while the topic is still open", () => {
    const votes: VoteLike[] = [
      { userId: 1, option: "favor", weightAtVote: "5" },
      { userId: 2, option: "contra", weightAtVote: "1" },
    ];
    const attendeeIds = new Set([1, 2]);

    const result = computeTopicResult("abierto", votes, members, attendeeIds);

    expect(result.approved).toBeNull();
  });

  it("handles no votes at all (everyone absent)", () => {
    const result = computeTopicResult("abierto", [], members, new Set());

    expect(result.weights.favor).toBe(0);
    expect(result.weights.contra).toBe(0);
    expect(result.weights.abstención).toBe(0);
    expect(result.weights.sinVoto).toBe(0);
    expect(result.weights.ausente).toBe(11); // all four members absent
    expect(result.weights.total).toBe(11);
    expect(result.voteCount).toBe(0);
    expect(result.percentages.ausente).toBe(100);
  });

  it("returns 0% across the board when total weight is zero", () => {
    const result = computeTopicResult("abierto", [], [], new Set());

    expect(result.weights.total).toBe(0);
    expect(result.percentages.favor).toBe(0);
    expect(result.percentages.ausente).toBe(0);
    expect(result.voteCount).toBe(0);
  });

  it("does not approve a closed motion with a record of zero eligible attendees", () => {
    const result = computeTopicResult("cerrado", [], members, new Set(), new Set(), true, {
      capturedAt: "2026-12-10T21:00:00Z", members: [], attendeeIds: [], checkedOutIds: [], votes: [],
    });

    expect(result.approved).toBe(false);
  });

  it("still counts an already-cast vote from a member no longer on the roster", () => {
    // Member 99 has since retired/left and is gone from the members list, but
    // their finalized vote row persists and must keep counting at its frozen weight.
    const votes: VoteLike[] = [
      { userId: 1, option: "favor", weightAtVote: "2" },
      { userId: 99, option: "favor", weightAtVote: "4" },
    ];
    const attendeeIds = new Set([1]);

    const result = computeTopicResult(
      "abierto",
      votes,
      [{ id: 1, votingWeight: "2" }],
      attendeeIds,
    );

    // The retired member's favor vote still adds its frozen weight (2 + 4).
    expect(result.weights.favor).toBe(6);
    expect(result.voteCount).toBe(2);
    // They are not re-counted as sinVoto/ausente since they are off the roster.
    expect(result.weights.sinVoto).toBe(0);
    expect(result.weights.ausente).toBe(0);
    expect(result.weights.total).toBe(6);
  });

  it("keeps votes emitted before retirement without counting their voters twice", () => {
    const votes: VoteLike[] = [
      { userId: 1, option: "favor", weightAtVote: "2" },
      { userId: 2, option: "contra", weightAtVote: "3" }, // member 2 retired
    ];
    const attendeeIds = new Set([1, 2, 3]);
    const checkedOutIds = new Set([2]);

    const result = computeTopicResult(
      "abierto",
      votes,
      members,
      attendeeIds,
      checkedOutIds,
    );

    // Retirement blocks future votes, not the vote already emitted.
    expect(result.weights.contra).toBe(3);
    expect(result.weights.favor).toBe(2);
    // Member 3 attended, did not vote -> sinVoto (weight 1).
    expect(result.weights.sinVoto).toBe(1);
    // Member 4 absent -> ausente (weight 5). Member 2 excluded from both.
    expect(result.weights.ausente).toBe(5);
    expect(result.weights.total).toBe(11);
    expect(result.voteCount).toBe(2);
  });

  it("does not flip a closed motion's approval when its voter retires", () => {
    const roster = members.slice(0, 2);
    const electorate = {
      capturedAt: "2026-12-10T21:00:00Z",
      members: roster.map((member) => ({
        ...member, displayName: "", username: "", group: null, faculty: null,
        votingWeightAlt: member.votingWeight,
      })),
      attendeeIds: [1, 2],
      checkedOutIds: [],
      votes: [
        { userId: 1, candidateId: null, option: "favor", weightAtVote: "5" },
        { userId: 2, candidateId: null, option: "contra", weightAtVote: "3" },
      ],
    };
    const before = computeTopicResult("cerrado", [], roster, new Set([1, 2]), new Set(), true, electorate);
    const after = computeTopicResult("cerrado", [], roster, new Set([2]), new Set([1]), true, electorate);
    expect(after).toEqual(before);
    expect(after.approved).toBe(true);
  });

  it("excludes a retired non-voter from later voting opportunities", () => {
    const result = computeTopicResult("abierto", [], members.slice(0, 2), new Set([1]), new Set([2]));
    expect(result.weights.total).toBe(2);
    expect(result.weights.sinVoto).toBe(2);
  });

  it.each([
    { title: "exactly half with an abstention", favor: "0.3", other: ["0.1", "0.2"], attendance: [1, 2, 3], approved: false },
    { title: "less than half with a non-voter", favor: "4", other: ["3", "3"], attendance: [1, 2, 3, 4], approved: false },
    { title: "over half with an absent non-voter", favor: "4", other: ["3", "3"], attendance: [1, 2], approved: true },
    { title: "ballots still count without attendance rows", favor: "4", other: ["3", "3"], attendance: [], approved: true },
  ])("applies the majority to recorded votes and present non-voters: $title", ({ favor, other, attendance, approved }) => {
    const electorate = {
      capturedAt: "2026-12-10T21:00:00Z",
      members: [favor, ...other, "3"].map((weight, index) => ({
        id: index + 1, displayName: "", username: "", group: null, faculty: null,
        votingWeight: weight, votingWeightAlt: weight,
      })),
      attendeeIds: attendance,
      checkedOutIds: [],
      votes: [
        { userId: 1, candidateId: null, option: "favor", weightAtVote: favor },
        { userId: 2, candidateId: null, option: "contra", weightAtVote: other[0]! },
        ...(attendance.includes(3) ? [{ userId: 3, candidateId: null, option: "abstención", weightAtVote: other[1]! }] : []),
      ],
    };
    expect(computeTopicResult("cerrado", [], [], new Set(), new Set(), true, electorate).approved).toBe(approved);
  });

  it("counts a ballot cast before retirement toward the majority", () => {
    const electorate = {
      capturedAt: "2026-12-10T21:00:00Z",
      members: members.map((member) => ({
        ...member, displayName: "", username: "", group: null, faculty: null,
        votingWeightAlt: member.votingWeight,
      })),
      attendeeIds: [2],
      checkedOutIds: [1],
      votes: [
        { userId: 1, candidateId: null, option: "favor", weightAtVote: "5" },
        { userId: 2, candidateId: null, option: "contra", weightAtVote: "3" },
      ],
    };
    const result = computeTopicResult("cerrado", [], [], new Set(), new Set(), true, electorate);
    expect(result.approved).toBe(true);
    expect(result.weights.favor).toBe(5);
  });
});

describe("candidate votes survive later retirement", () => {
  it.each([true, false])("preserves choices, abstention and participation (weighted=%s)", (weighted) => {
    const votes = [{ userId: 1, candidateId: 10, weightAtVote: "2" }, { userId: 1, candidateId: null, weightAtVote: "2" }];
    const candidates = [{ id: 10, name: "Candidate A" }];
    const before = computeCandidateResult(votes, candidates, members.slice(0, 1), new Set([1]), new Set(), new Set([1]), weighted);
    const after = computeCandidateResult(votes, candidates, members.slice(0, 1), new Set(), new Set([1]), new Set([1]), weighted);
    expect(after).toEqual(before);
    expect(after.eligibleCount).toBe(1);
    expect(after.votedCount).toBe(1);
  });

  it("keeps an already recorded voter eligible even if absent from the current roster", () => {
    const result = computeCandidateResult([{ userId: 99, candidateId: 10, weightAtVote: "2" }], [{ id: 10, name: "A" }], [], new Set(), new Set([99]), new Set([99]), true);
    expect(result.candidates[0].weight).toBe(2);
    expect(result.eligibleCount).toBe(1);
    expect(result.votedCount).toBe(1);
  });
});

describe("majority among those present when the votación opened", () => {
  const t = (iso: string) => new Date(iso);
  const attendance = [
    { userId: 1, timestamp: t("2026-11-09T21:00:00Z"), checkedOutAt: null },
    { userId: 2, timestamp: t("2026-11-09T21:00:00Z"), checkedOutAt: null },
    { userId: 3, timestamp: t("2026-11-09T21:00:00Z"), checkedOutAt: t("2026-11-09T22:30:00Z") },
    { userId: 4, timestamp: t("2026-11-09T21:00:00Z"), checkedOutAt: t("2026-11-09T21:30:00Z") },
    { userId: 5, timestamp: t("2026-11-09T22:10:00Z"), checkedOutAt: null },
  ];
  const opened = t("2026-11-09T22:00:00Z");
  const roster = [1, 2, 3, 4, 5, 6].map((id) => ({ id, votingWeight: "1" }));

  it("takes the first vote as the opening and splits present, retired and later arrivals", () => {
    expect(firstVoteTime([{ timestamp: "2026-11-09T22:05:00Z" }, { timestamp: opened }])).toEqual(opened);
    expect(firstVoteTime([])).toBeNull();
    const presence = presenceWhenOpened(attendance, opened)!;
    expect([...presence.attendeeIds].sort()).toEqual([1, 2, 3]);
    expect([...presence.checkedOutIds]).toEqual([4]);
    expect(presenceWhenOpened(attendance, null)).toBeNull();
  });

  it("counts a non-voter who was present at opening and left afterwards, but not a later arrival", () => {
    const votes = [{ userId: 1, option: "favor", weightAtVote: "1" }];
    const result = computeTopicResult("cerrado", votes, roster, new Set([1, 2, 5]), new Set([3, 4]), true, null, false, presenceWhenOpened(attendance, opened));
    expect(result.weights.sinVoto).toBe(2); // 2 stayed, 3 left after the vote opened
    expect(result.weights.ausente).toBe(2); // 5 arrived late and 6 never came; 4 had retired before
    expect(result.approved).toBe(false); // 1 in favor against 2 present without voting
  });

  it("approves only with more than half of those present: exactly half is rejected", () => {
    const half = [
      { userId: 1, option: "favor", weightAtVote: "1" },
      { userId: 2, option: "contra", weightAtVote: "1" },
    ];
    const present = presenceWhenOpened(attendance.filter((row) => row.userId <= 2), opened);
    expect(computeTopicResult("cerrado", half, roster, new Set([1, 2]), new Set(), true, null, false, present).approved).toBe(false);
    const more = [
      { userId: 1, option: "favor", weightAtVote: "1" },
      { userId: 2, option: "favor", weightAtVote: "1" },
      { userId: 3, option: "contra", weightAtVote: "1" },
    ];
    const three = presenceWhenOpened(attendance, opened);
    expect(computeTopicResult("cerrado", more, roster, new Set([1, 2]), new Set(), true, null, false, three).approved).toBe(true);
  });

  it("keeps the previous attendance when the opening cannot be rebuilt", () => {
    const votes = [{ userId: 1, option: "favor", weightAtVote: "1" }];
    const result = computeTopicResult("cerrado", votes, roster, new Set([1, 2]), new Set(), true, null, false, null);
    expect(result.weights.sinVoto).toBe(1);
  });
});

describe("share of the whole pleno", () => {
  it("keeps retired non-voters in the pleno percentage but outside the majority base", () => {
    const roster = [{ id: 1, votingWeight: "40" }, { id: 2, votingWeight: "10" }, { id: 3, votingWeight: "30" }, { id: 4, votingWeight: "20" }];
    const votes = [{ userId: 1, option: "favor", weightAtVote: "40" }, { userId: 2, option: "contra", weightAtVote: "10" }];
    const result = computeTopicResult("cerrado", votes, roster, new Set([1, 2]), new Set([4]), true);
    expect(result.percentages.favor).toBe(40);
    expect(result.percentages.contra).toBe(10);
    expect(result.percentages.ausente).toBe(30);
    expect(result.weights.favor / (result.weights.favor + result.weights.contra)).toBe(0.8);
    expect(result.approved).toBe(true);
  });
});
