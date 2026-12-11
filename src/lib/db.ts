import "server-only";
import { neon } from "@neondatabase/serverless";
import type { AppSettings, Contestant, Voter } from "./types";

type SqlClient = ReturnType<typeof neon>;
let cachedSql: SqlClient | null = null;

export function getSql(): SqlClient {
  if (cachedSql) return cachedSql;
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) {
    throw new Error("Missing DATABASE_URL or POSTGRES_URL");
  }
  cachedSql = neon(url);
  return cachedSql;
}

export function mapSettings(row: Record<string, unknown>): AppSettings {
  return {
    id: Number(row.id),
    event_title: String(row.event_title),
    voting_status: row.voting_status as AppSettings["voting_status"],
    stage_mode: row.stage_mode as AppSettings["stage_mode"],
    stage_revealed_count: Number(row.stage_revealed_count),
    updated_at: String(row.updated_at),
  };
}

export function mapContestant(row: Record<string, unknown>): Contestant {
  return {
    id: Number(row.id),
    number: Number(row.number),
    employee_code: row.employee_code == null ? null : String(row.employee_code),
    nickname: row.nickname == null ? null : String(row.nickname),
    prefix: row.prefix == null ? null : String(row.prefix),
    full_name: String(row.full_name),
    costume_name: row.costume_name == null ? null : String(row.costume_name),
    photo_url: row.photo_url == null ? null : String(row.photo_url),
    photo_path: row.photo_path == null ? null : String(row.photo_path),
    video_url: row.video_url == null ? null : String(row.video_url),
    video_path: row.video_path == null ? null : String(row.video_path),
    tie_break_priority: Number(row.tie_break_priority ?? 0),
    is_active: Boolean(row.is_active),
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
  };
}

export function mapVoter(row: Record<string, unknown>): Voter {
  return {
    id: Number(row.id),
    code: String(row.code),
    label: String(row.label),
    role: row.role as Voter["role"],
    vote_weight: Number(row.vote_weight),
    created_at: String(row.created_at ?? ""),
    has_voted: row.has_voted === undefined ? undefined : Boolean(row.has_voted),
  };
}
