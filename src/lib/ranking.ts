import "server-only";
import { getSql, mapContestant, mapSettings } from "./db";
import type { RankedContestant, ResultsSnapshot } from "./types";

export async function getResultsSnapshot(): Promise<ResultsSnapshot> {
  const sql = getSql();

  const [settingsRows, contestantRows, voterRows, voteRows] = await Promise.all([
    sql`select * from app_settings where id = 1` as Promise<Record<string, unknown>[]>,
    sql`select * from contestants where is_active = true order by number asc` as Promise<
      Record<string, unknown>[]
    >,
    sql`select id, role, vote_weight from voters` as Promise<Record<string, unknown>[]>,
    sql`select voter_id, contestant_id, updated_at from votes` as Promise<
      Record<string, unknown>[]
    >,
  ]);

  if (!settingsRows[0]) throw new Error("app_settings row missing");

  const settings = mapSettings(settingsRows[0]);
  const contestants = contestantRows.map(mapContestant);
  const voters = voterRows.map((r) => ({
    id: Number(r.id),
    role: String(r.role),
    vote_weight: Number(r.vote_weight),
  }));
  const votes = voteRows.map((r) => ({
    voter_id: Number(r.voter_id),
    contestant_id: Number(r.contestant_id),
    updated_at: String(r.updated_at),
  }));

  const voterMap = new Map(voters.map((v) => [v.id, v]));
  const tally = new Map<
    number,
    { total_score: number; exec_score: number; vote_count: number; last_vote_at: string | null }
  >();

  for (const vote of votes) {
    const voter = voterMap.get(vote.voter_id);
    if (!voter) continue;
    const cur = tally.get(vote.contestant_id) ?? {
      total_score: 0,
      exec_score: 0,
      vote_count: 0,
      last_vote_at: null,
    };
    cur.total_score += voter.vote_weight;
    if (voter.role === "executive") cur.exec_score += voter.vote_weight;
    cur.vote_count += 1;
    if (!cur.last_vote_at || vote.updated_at > cur.last_vote_at) {
      cur.last_vote_at = vote.updated_at;
    }
    tally.set(vote.contestant_id, cur);
  }

  const eligible = contestants.filter((c) => c.photo_url !== null);
  const scored: Omit<RankedContestant, "rank" | "is_tied">[] = eligible.map((c) => {
    const t = tally.get(c.id);
    return {
      id: c.id,
      number: c.number,
      nickname: c.nickname,
      prefix: c.prefix,
      full_name: c.full_name,
      costume_name: c.costume_name,
      photo_url: c.photo_url,
      video_url: c.video_url,
      tie_break_priority: c.tie_break_priority,
      total_score: t?.total_score ?? 0,
      exec_score: t?.exec_score ?? 0,
      vote_count: t?.vote_count ?? 0,
      last_vote_at: t?.last_vote_at ?? null,
    };
  });

  scored.sort((a, b) => {
    if (b.total_score !== a.total_score) return b.total_score - a.total_score;
    if (b.tie_break_priority !== a.tie_break_priority) {
      return b.tie_break_priority - a.tie_break_priority;
    }
    if (b.exec_score !== a.exec_score) return b.exec_score - a.exec_score;
    if (a.last_vote_at && b.last_vote_at && a.last_vote_at !== b.last_vote_at) {
      return a.last_vote_at < b.last_vote_at ? -1 : 1;
    }
    if (a.last_vote_at && !b.last_vote_at) return -1;
    if (!a.last_vote_at && b.last_vote_at) return 1;
    return a.number - b.number;
  });

  const scoreFreq = new Map<number, number>();
  for (const item of scored) {
    if (item.total_score > 0) {
      scoreFreq.set(item.total_score, (scoreFreq.get(item.total_score) ?? 0) + 1);
    }
  }

  const rankings: RankedContestant[] = scored.map((item, idx) => ({
    ...item,
    rank: idx + 1,
    is_tied: item.total_score > 0 && (scoreFreq.get(item.total_score) ?? 0) > 1,
  }));

  return {
    settings,
    rankings,
    top10: rankings.slice(0, 10),
    stats: {
      total_voters: voters.length,
      voted_voters: votes.length,
      total_contestants: contestants.length,
      photographed_contestants: eligible.length,
    },
  };
}
