import type { Picks, Results } from './supabase';
import { bracket } from '@/data/bracket';

export type ScoreBreakdown = {
  regional: number;
  superRegional: number;
  finalist: number;
  champion: number;
  total: number;
  tiebreakerDelta: number | null; // |entry.championship_runs - results.championship_runs|
};

export function scoreEntry(picks: Picks, results: Results): ScoreBreakdown {
  const sc = bracket.scoring;

  let regional = 0;
  for (const [sid, team] of Object.entries(picks.regional_winners || {})) {
    if (results.regional_winners?.[sid] && results.regional_winners[sid] === team) {
      regional += sc.regional_winner;
    }
  }

  let superRegional = 0;
  for (const [sid, team] of Object.entries(picks.super_regional_winners || {})) {
    if (
      results.super_regional_winners?.[sid] &&
      results.super_regional_winners[sid] === team
    ) {
      superRegional += sc.super_regional_winner;
    }
  }

  let finalist = 0;
  const resultFinalists = new Set(results.wcws_finalists ?? []);
  for (const f of picks.wcws_finalists || []) {
    if (resultFinalists.has(f)) finalist += sc.wcws_finalist;
  }

  let champion = 0;
  if (results.champion && picks.champion === results.champion) {
    champion = sc.champion;
  }

  const total = regional + superRegional + finalist + champion;

  let tiebreakerDelta: number | null = null;
  if (typeof results.championship_runs === 'number' && Number.isFinite(results.championship_runs)) {
    tiebreakerDelta = Math.abs((picks.championship_runs ?? 0) - results.championship_runs);
  }

  return { regional, superRegional, finalist, champion, total, tiebreakerDelta };
}

export function sortLeaderboard<
  T extends { score: ScoreBreakdown; created_at: string; display_name: string }
>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    if (b.score.total !== a.score.total) return b.score.total - a.score.total;
    const at = a.score.tiebreakerDelta;
    const bt = b.score.tiebreakerDelta;
    if (at != null && bt != null && at !== bt) return at - bt;
    if (at != null && bt == null) return -1;
    if (bt != null && at == null) return 1;
    // stable fallback: earlier submitted first
    return a.created_at.localeCompare(b.created_at);
  });
}

// Has the pool locked yet, based on the verified first-pitch timestamp?
export function isLocked(now: Date = new Date()): boolean {
  const lock = new Date(bracket.lock_time.start_datetime_ct);
  return now.getTime() >= lock.getTime();
}

export function msUntilLock(now: Date = new Date()): number {
  const lock = new Date(bracket.lock_time.start_datetime_ct);
  return lock.getTime() - now.getTime();
}
