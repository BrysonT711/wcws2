import { useEffect, useMemo, useState } from 'react';
import { bracket, teamsForRegional } from '@/data/bracket';
import { supabase, supabaseReady, type Entry, type Results } from '@/lib/supabase';
import { isLocked, scoreEntry, sortLeaderboard } from '@/lib/scoring';
import { Countdown } from '@/components/Countdown';
import { Link } from '@/lib/router';
import { SetupNotice } from '@/components/SetupNotice';

export function LeaderboardPage() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [results, setResults] = useState<Results | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(isLocked());

  // Keep `locked` in sync (in case the page is open across first pitch).
  useEffect(() => {
    const i = setInterval(() => setLocked(isLocked()), 5000);
    return () => clearInterval(i);
  }, []);

  // Initial fetch + realtime subscription
  useEffect(() => {
    if (!supabaseReady) { setLoading(false); return; }
    let isMounted = true;

    async function load() {
      try {
        const sb = supabase();
        const [e, r] = await Promise.all([
          sb.from('entries').select('*').order('created_at', { ascending: true }),
          sb.from('results').select('*').eq('id', 1).maybeSingle(),
        ]);
        if (!isMounted) return;
        if (e.error) setErr(e.error.message);
        if (r.error) setErr(r.error.message);
        if (e.data) setEntries(e.data as unknown as Entry[]);
        if (r.data) setResults(r.data as unknown as Results);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    load();

    const sb = supabase();
    const ch = sb
      .channel('pool-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'entries' }, (payload) => {
        setEntries(prev => {
          if (payload.eventType === 'INSERT') return [...prev, payload.new as Entry];
          if (payload.eventType === 'UPDATE') return prev.map(x => x.id === (payload.new as Entry).id ? (payload.new as Entry) : x);
          if (payload.eventType === 'DELETE') return prev.filter(x => x.id !== (payload.old as Entry).id);
          return prev;
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'results' }, (payload) => {
        if (payload.new) setResults(payload.new as Results);
      })
      .subscribe();

    return () => { isMounted = false; sb.removeChannel(ch); };
  }, []);

  const ranked = useMemo(() => {
    const rs: Results = results ?? {
      id: 1,
      regional_winners: {},
      super_regional_winners: {},
      wcws_finalists: [],
      champion: null,
      championship_runs: null,
      updated_at: new Date().toISOString(),
    };
    const rows = entries.map(e => ({
      ...e,
      score: scoreEntry(e.picks, rs),
    }));
    return sortLeaderboard(rows);
  }, [entries, results]);

  return (
    <div>
      <SetupNotice />

      <div className="flex items-end justify-between flex-wrap gap-4">
        <div>
          <div className="eyebrow text-crimson">Standings</div>
          <h1 className="font-display text-4xl sm:text-5xl font-black mt-1">Leaderboard</h1>
          <p className="font-sans text-ink-700 mt-2 max-w-prose">
            Live standings. {locked
              ? 'Brackets are revealed below — tap any row to see the picks.'
              : 'Submitted brackets are hidden until first pitch. Names appear as people enter.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Countdown />
          {!locked && <Link to="/picks" className="btn btn-crimson">Enter Bracket</Link>}
        </div>
      </div>

      {/* Pool stats */}
      <div className="grid sm:grid-cols-3 gap-3 mt-6">
        <Stat label="Entries" value={entries.length.toString()} />
        <Stat label="Status" value={locked ? 'Picks Locked' : 'Picks Open'} accent={locked ? 'crimson' : 'gold'} />
        <Stat label="Champion (Official)" value={results?.champion ? prettyTeam(results.champion) : '—'} />
      </div>

      {loading && <div className="mt-6 font-sans text-ink-500">Loading the pool…</div>}
      {err && <div className="mt-6 font-sans text-crimson">{err}</div>}
      {!loading && !err && entries.length === 0 && (
        <div className="scorebug-soft mt-6 p-6 text-center">
          <div className="eyebrow text-ink-500">No entries yet</div>
          <p className="font-sans text-ink-700 mt-2">Be the first to enter your bracket.</p>
          {!locked && <div className="mt-3"><Link to="/picks" className="btn btn-crimson">Make Picks</Link></div>}
        </div>
      )}

      {ranked.length > 0 && (
        <div className="scorebug mt-6 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="font-sans uppercase tracking-wider2 text-[11px] text-ink-700">
                <th className="text-left px-4 py-3">#</th>
                <th className="text-left px-4 py-3">Entry</th>
                <th className="text-right px-4 py-3">Reg</th>
                <th className="text-right px-4 py-3">SR</th>
                <th className="text-right px-4 py-3">Fin</th>
                <th className="text-right px-4 py-3">Champ</th>
                <th className="text-right px-4 py-3">Total</th>
                <th className="text-right px-4 py-3 hidden sm:table-cell">TB Δ</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((r, i) => (
                <Row key={r.id} rank={i + 1} row={r} locked={locked} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!locked && (
        <p className="font-sans text-xs text-ink-500 mt-4">
          Pre-lock scoring shows zeros; rankings come alive once first pitch is
          thrown and the admin posts official results.
        </p>
      )}
    </div>
  );
}

function Row({ rank, row, locked }: { rank: number; row: Entry & { score: ReturnType<typeof scoreEntry> }; locked: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <tr
        className="border-t border-ink/10 hover:bg-paper-50 cursor-pointer"
        onClick={() => locked && setOpen(o => !o)}
      >
        <td className="px-4 py-3 font-mono tnum text-ink-700">{String(rank).padStart(2, '0')}</td>
        <td className="px-4 py-3 font-display text-base font-bold">
          {row.display_name}
          {!locked && <span className="ml-2 text-[10px] font-sans tracking-wider2 uppercase text-ink-500">picks hidden</span>}
          {locked && <span className="ml-2 text-[10px] font-sans tracking-wider2 uppercase text-ink-500">{open ? 'hide' : 'view'}</span>}
        </td>
        <td className="px-4 py-3 text-right font-mono tnum">{row.score.regional}</td>
        <td className="px-4 py-3 text-right font-mono tnum">{row.score.superRegional}</td>
        <td className="px-4 py-3 text-right font-mono tnum">{row.score.finalist}</td>
        <td className="px-4 py-3 text-right font-mono tnum">{row.score.champion}</td>
        <td className="px-4 py-3 text-right font-mono tnum font-bold">{row.score.total}</td>
        <td className="px-4 py-3 text-right font-mono tnum hidden sm:table-cell text-ink-500">
          {row.score.tiebreakerDelta == null ? '—' : row.score.tiebreakerDelta}
        </td>
      </tr>
      {locked && open && (
        <tr>
          <td colSpan={8} className="bg-paper-50 px-4 py-4 border-t border-ink/10">
            <BracketDetail entry={row} />
          </td>
        </tr>
      )}
    </>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: 'crimson' | 'gold' }) {
  return (
    <div className="scorebug-soft p-4">
      <div className="eyebrow text-ink-700">{label}</div>
      <div className={`font-display text-2xl font-bold mt-1 ${accent === 'crimson' ? 'text-crimson' : accent === 'gold' ? 'text-[#8a6b1f]' : ''}`}>
        {value}
      </div>
    </div>
  );
}

function BracketDetail({ entry }: { entry: Entry }) {
  const reg = entry.picks.regional_winners || {};
  const sr = entry.picks.super_regional_winners || {};
  return (
    <div className="grid md:grid-cols-3 gap-6 font-sans text-sm">
      <div>
        <div className="eyebrow text-crimson">Regionals</div>
        <ul className="mt-2 space-y-1">
          {bracket.regionals.map(r => (
            <li key={r.section_id} className="flex justify-between gap-3">
              <span className="text-ink-500">{r.site_name.replace(' Regional', '')}</span>
              <span>{prettyTeam(reg[r.section_id])}</span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <div className="eyebrow text-crimson">Super Regionals</div>
        <ul className="mt-2 space-y-1">
          {bracket.super_regionals.map((s, i) => (
            <li key={s.section_id} className="flex justify-between gap-3">
              <span className="text-ink-500">SR {i + 1}</span>
              <span>{prettyTeam(sr[s.section_id])}</span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <div className="eyebrow text-crimson">Oklahoma City</div>
        <ul className="mt-2 space-y-1">
          <li className="flex justify-between gap-3">
            <span className="text-ink-500">Finalist · Bracket 1</span>
            <span>{prettyTeam(entry.picks.wcws_finalists?.[0])}</span>
          </li>
          <li className="flex justify-between gap-3">
            <span className="text-ink-500">Finalist · Bracket 2</span>
            <span>{prettyTeam(entry.picks.wcws_finalists?.[1])}</span>
          </li>
          <li className="flex justify-between gap-3">
            <span className="text-ink-500">Champion</span>
            <span className="font-bold">{prettyTeam(entry.picks.champion)}</span>
          </li>
          <li className="flex justify-between gap-3">
            <span className="text-ink-500">Tiebreaker · runs</span>
            <span className="font-mono">{entry.championship_runs ?? '—'}</span>
          </li>
        </ul>
      </div>
    </div>
  );
}

// Look up the human-friendly team name from a saved team key.
const KEY_TO_NAME: Record<string, string> = (() => {
  const out: Record<string, string> = {};
  for (const r of bracket.regionals) {
    for (const t of teamsForRegional(r)) {
      const key = (t.seo_name || t.name_short).toLowerCase().trim();
      out[key] = t.name_short;
    }
  }
  return out;
})();

function prettyTeam(key?: string | null): string {
  if (!key) return '—';
  return KEY_TO_NAME[key] || key;
}
