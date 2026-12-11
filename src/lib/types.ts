export type VotingStatus = "preparing" | "open" | "closed";
export type StageMode = "standby" | "reveal" | "summary";
export type VoterRole = "voter" | "executive";

export interface AppSettings {
  id: number;
  event_title: string;
  voting_status: VotingStatus;
  stage_mode: StageMode;
  stage_revealed_count: number;
  updated_at: string;
}

export interface Contestant {
  id: number;
  number: number;
  employee_code: string | null;
  nickname: string | null;
  prefix: string | null;
  full_name: string;
  costume_name: string | null;
  photo_url: string | null;
  photo_path: string | null;
  video_url: string | null;
  video_path: string | null;
  tie_break_priority: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PublicContestant {
  id: number;
  number: number;
  nickname: string | null;
  prefix: string | null;
  full_name: string;
  costume_name: string | null;
  photo_url: string;
  video_url: string | null;
}

export interface Voter {
  id: number;
  code: string;
  label: string;
  role: VoterRole;
  vote_weight: number;
  created_at: string;
  has_voted?: boolean;
}

export interface VoterSession {
  id: number;
  code: string;
  label: string;
  role: VoterRole;
  vote_weight: number;
  voted_contestant_id: number | null;
}

export interface RankedContestant {
  id: number;
  number: number;
  nickname: string | null;
  prefix: string | null;
  full_name: string;
  costume_name: string | null;
  photo_url: string | null;
  video_url: string | null;
  tie_break_priority: number;
  total_score: number;
  exec_score: number;
  vote_count: number;
  last_vote_at: string | null;
  rank: number;
  is_tied: boolean;
}

export interface ResultsSnapshot {
  settings: AppSettings;
  rankings: RankedContestant[];
  top10: RankedContestant[];
  stats: {
    total_voters: number;
    voted_voters: number;
    total_contestants: number;
    photographed_contestants: number;
  };
}

export function displayName(c: { nickname?: string | null; full_name: string }): string {
  return c.nickname?.trim() || c.full_name;
}

export function formatNumber(n: number): string {
  return String(n).padStart(2, "0");
}
