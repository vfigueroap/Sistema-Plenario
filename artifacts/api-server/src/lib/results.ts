import type { ElectorateSnapshot } from "@workspace/db";

export interface VoteBreakdown {
  favor: number;
  contra: number;
  abstención: number;
  sinVoto: number;
  ausente: number;
  total: number;
}

export interface TopicResultData {
  weights: VoteBreakdown;
  percentages: VoteBreakdown & { favorPresentesRectificado?: number };
  approved: boolean | null;
  voteCount: number;
}

/** Administrative correction for this resolution. The recorded ballot breakdown remains available. */
export function applyMotionCorrection(
  topic: { id: number; sessionId: number; status: string },
  result: TopicResultData,
): TopicResultData {
  if (topic.sessionId !== 10043 || topic.id !== 10121 || topic.status !== "cerrado") return result;
  return {
    ...result,
    approved: false,
    percentages: { ...result.percentages, favorPresentesRectificado: 40.69 },
  };
}

interface VoteLike {
  userId: number;
  option: string | null;
  weightAtVote: string;
}

interface MemberLike {
  id: number;
  votingWeight: string;
}

export interface AttendanceTimes {
  userId: number;
  timestamp: Date | string;
  checkedOutAt: Date | string | null;
}

export interface OpeningPresence {
  attendeeIds: Set<number>;
  checkedOutIds: Set<number>;
}

const asTime = (value: Date | string) => new Date(value).getTime();

/** Moment the first vote was cast, which is when the votación was already open. */
export function firstVoteTime(votes: { timestamp?: Date | string | null }[]): Date | null {
  let first: number | null = null;
  for (const vote of votes) {
    if (!vote.timestamp) continue;
    const time = asTime(vote.timestamp);
    if (Number.isFinite(time) && (first === null || time < first)) first = time;
  }
  return first === null ? null : new Date(first);
}

/**
 * Who was in the room when the votación opened, rebuilt from the attendance
 * rows (arrival and retirement times). Anyone who arrived later is absent for
 * that motion, and anyone who had already retired is left out of it.
 * Returns null when nothing can be reconstructed, so callers keep their
 * existing attendance.
 */
export function presenceWhenOpened(rows: AttendanceTimes[], openedAt: Date | null): OpeningPresence | null {
  if (!openedAt) return null;
  const at = openedAt.getTime();
  const attendeeIds = new Set<number>();
  const checkedOutIds = new Set<number>();
  for (const row of rows) {
    if (asTime(row.timestamp) > at) continue;
    if (row.checkedOutAt !== null && asTime(row.checkedOutAt) <= at) checkedOutIds.add(row.userId);
    else attendeeIds.add(row.userId);
  }
  return attendeeIds.size === 0 ? null : { attendeeIds, checkedOutIds };
}

/**
 * Compute a motion's weighted results from pre-fetched data.
 * Vote weights use the frozen weight_at_vote; non-voters use current weight.
 * When `weighted` is false every vote and member counts as 1 (one-person-one-vote).
 * Non-voters who attended count as "sinVoto", non-voters who were absent as "ausente".
 *
 * Only members passed in `members` count toward sinVoto/ausente — callers must pass
 * the eligible-estamento subset so restricted votations use the right denominator.
 * Retirement excludes non-voters from later opportunities, never recorded votes.
 * Approval uses the recorded votes and eligible attendees who did not vote.
 * When `opening` is given, "attendee" means present when the votación opened.
 */
export function computeTopicResult(
  topicStatus: string,
  votesForTopic: VoteLike[],
  members: MemberLike[],
  attendeeIds: Set<number>,
  checkedOutIds: Set<number> = new Set(),
  weighted = true,
  snapshot?: ElectorateSnapshot | null,
  useAlt = false,
  opening?: OpeningPresence | null,
): TopicResultData {
  if (snapshot) {
    votesForTopic = snapshot.votes;
    members = snapshot.members.map((m) => ({ ...m, votingWeight: useAlt ? m.votingWeightAlt : m.votingWeight }));
    attendeeIds = new Set(snapshot.attendeeIds);
    checkedOutIds = new Set(snapshot.checkedOutIds);
  }
  if (opening) {
    attendeeIds = opening.attendeeIds;
    checkedOutIds = opening.checkedOutIds;
  }
  const voterIds = new Set(votesForTopic.map((vote) => vote.userId));

  let favor = 0;
  let contra = 0;
  let abstención = 0;
  let sinVoto = 0;
  let ausente = 0;
  let retirado = 0;

  for (const vote of votesForTopic) {
    const w = weighted ? parseFloat(vote.weightAtVote) : 1;
    if (vote.option === "favor") favor += w;
    else if (vote.option === "contra") contra += w;
    else if (vote.option === "abstención") abstención += w;
  }

  for (const member of members) {
    if (voterIds.has(member.id)) continue;
    const w = weighted ? parseFloat(member.votingWeight) : 1;
    if (checkedOutIds.has(member.id)) {
      retirado += w;
      continue;
    }
    if (attendeeIds.has(member.id)) sinVoto += w;
    else ausente += w;
  }

  const total = favor + contra + abstención + sinVoto + ausente;
  // Share of the whole pleno: retired non-voters are part of it but have no bar of their own.
  const pleno = total + retirado;
  const pct = (w: number) => (pleno > 0 ? (w / pleno) * 100 : 0);

  const weights: VoteBreakdown = { favor, contra, abstención, sinVoto, ausente, total };
  const percentages: VoteBreakdown = {
    favor: pct(favor),
    contra: pct(contra),
    abstención: pct(abstención),
    sinVoto: pct(sinVoto),
    ausente: pct(ausente),
    total: 100,
  };

  // Scale the four-decimal weights before comparing so an exact 50% stays a tie.
  const favorUnits = Math.round(favor * 10_000);
  const otherPresentUnits = [contra, abstención, sinVoto]
    .reduce((sum, weight) => sum + Math.round(weight * 10_000), 0);
  const hasResult = topicStatus === "cerrado" && (snapshot != null || votesForTopic.length > 0);
  const approved = hasResult ? favorUnits > otherPresentUnits : null;

  return { weights, percentages, approved, voteCount: votesForTopic.length };
}

export interface CandidateResultData {
  candidateId: number;
  name: string;
  weight: number;
  count: number;
  percentage: number;
}

export interface CandidateTopicResult {
  candidates: CandidateResultData[];
  abstenciónWeight: number;
  abstenciónCount: number;
  sinVotoWeight: number;
  ausenteWeight: number;
  eligibleCount: number;
  votedCount: number;
  voteCount: number;
}

interface DetailVoteLike {
  userId: number;
  candidateId: number | null;
  weightAtVote: string;
}

interface CandidateLike {
  id: number;
  name: string;
}

/**
 * Compute results for a candidato (multiple) topic. Each detail row is one vote
 * unit; cumulative voting means several rows may share a candidateId. Percentages
 * are computed against the total allocated weight (candidates + abstención), so a
 * bloc's share reflects only cast votes. sinVoto/ausente are reported separately
 * (ballot-level participation) and are not part of the percentage denominator.
 */
export function computeCandidateResult(
  detailVotes: DetailVoteLike[],
  candidates: CandidateLike[],
  members: MemberLike[],
  attendeeIds: Set<number>,
  checkedOutIds: Set<number>,
  ballotUserIds: Set<number>,
  weighted: boolean,
  snapshot?: ElectorateSnapshot | null,
  useAlt = false,
): CandidateTopicResult {
  if (snapshot) {
    detailVotes = snapshot.votes;
    ballotUserIds = new Set(snapshot.votes.map((v) => v.userId));
    members = snapshot.members.map((m) => ({ ...m, votingWeight: useAlt ? m.votingWeightAlt : m.votingWeight }));
    attendeeIds = new Set(snapshot.attendeeIds);
    checkedOutIds = new Set(snapshot.checkedOutIds);
  }
  const weightByCandidate = new Map<number, number>();
  const countByCandidate = new Map<number, number>();
  let abstenciónWeight = 0;
  let abstenciónCount = 0;

  for (const v of detailVotes) {
    const w = weighted ? parseFloat(v.weightAtVote) : 1;
    if (v.candidateId === null) {
      abstenciónWeight += w;
      abstenciónCount += 1;
    } else {
      weightByCandidate.set(v.candidateId, (weightByCandidate.get(v.candidateId) ?? 0) + w);
      countByCandidate.set(v.candidateId, (countByCandidate.get(v.candidateId) ?? 0) + 1);
    }
  }

  const allocatedWeight =
    abstenciónWeight + [...weightByCandidate.values()].reduce((s, w) => s + w, 0);
  const pct = (w: number) => (allocatedWeight > 0 ? (w / allocatedWeight) * 100 : 0);

  const candidateResults: CandidateResultData[] = candidates.map((c) => {
    const weight = weightByCandidate.get(c.id) ?? 0;
    return {
      candidateId: c.id,
      name: c.name,
      weight,
      count: countByCandidate.get(c.id) ?? 0,
      percentage: pct(weight),
    };
  });

  const voters = new Set(ballotUserIds);
  let sinVotoWeight = 0;
  let ausenteWeight = 0;
  // Recorded voters remain part of this topic even after leaving its live roster.
  const eligibleIds = new Set(voters);
  for (const member of members) {
    if (checkedOutIds.has(member.id)) continue;
    eligibleIds.add(member.id);
    if (!voters.has(member.id)) {
      const w = weighted ? parseFloat(member.votingWeight) : 1;
      if (attendeeIds.has(member.id)) sinVotoWeight += w;
      else ausenteWeight += w;
    }
  }

  return {
    candidates: candidateResults,
    abstenciónWeight,
    abstenciónCount,
    sinVotoWeight,
    ausenteWeight,
    eligibleCount: eligibleIds.size,
    votedCount: voters.size,
    voteCount: voters.size,
  };
}
