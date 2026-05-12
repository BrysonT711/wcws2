import { useMemo, useState } from 'react';
import { bracket, teamsForRegional, superRegionalForRegional, type Team } from '@/data/bracket';
import { isLocked, msUntilLock } from '@/lib/scoring';
import { supabase, supabaseReady, type Picks } from '@/lib/supabase';
import { Countdown } from '@/components/Countdown';
import { Link } from '@/lib/router';
import { SetupNotice } from '@/components/SetupNotice';

type State = {
  display_name: string;
  regional_winners: Record<string, string>;        // section_id -> teamKey
  super_regional_winners: Record<string, string>;  // section_id -> teamKey
  wcws_finalists: { 301: string; 302: string };
  champion: string;
  championship_runs: string;                       // bound as string for input
};

function tk(t: Team) {
  return (t.seo_name || t.name_short).toLowerCase().trim();
}

export function PicksPage() {
  const locked = isLocked();
  const [state, setState] = useState<State>({
    display_name: '',
    regional_winners: {},
    super_regional_winners: {},
    wcws_finalists: { 301: '', 302: '' },
    champion: '',
    championship_runs: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const [submittedName, setSubmittedName] = useState<string | null>(null);

  // Team lookups
  const teamsByRegional = useMemo(() => {
    const m = new Map<number, Team[]>();
    for (const r of bracket.regionals) m.set(r.section_id, teamsForRegional(r));
    return m;
  }, []);

  // What pair of teams can a super-regional get? — winners of its 2 feeder regionals.
  function srOptions(srId: number): { key: string; name: string; seed: number | null; fromRegional: number }[] {
    const sr = bracket.super_regionals.find(s => s.section_id === srId);
    if (!sr) return [];
    const out: { key: string; name: string; seed: number | null; fromRegional: number }[] = [];
    for (const rid of sr.source_regional_section_ids) {
      const pickedKey = state.regional_winners[rid];
      if (!pickedKey) continue;
      const t = (teamsByRegional.get(rid) || []).find(x => tk(x) === pickedKey);
      if (t) out.push({ key: tk(t), name: t.name_short, seed: t.seed, fromRegional: rid });
    }
    return out;
  }

  // WCWS bracket options: winners of its 4 source SRs.
  // Bracket 1 (301) is fed by SRs 201..204; Bracket 2 (302) by 205..208.
  function wcwsOptions(wcwsId: 301 | 302): { key: string; name: string; seed: number | null }[] {
    const srIds = wcwsId === 301 ? [201, 202, 203, 204] : [205, 206, 207, 208];
    const out: { key: string; name: string; seed: number | null }[] = [];
    for (const srid of srIds) {
      const k = state.super_regional_winners[srid];
      if (!k) continue;
      // Find the team via its source regional
      const sr = bracket.super_regionals.find(s => s.section_id === srid)!;
      for (const rid of sr.source_regional_section_ids) {
        const t = (teamsByRegional.get(rid) || []).find(x => tk(x) === k);
        if (t) { out.push({ key: k, name: t.name_short, seed: t.seed }); break; }
      }
    }
    return out;
  }

  // Champion options: only the two WCWS finalists.
  const finalistsList = useMemo(() => {
    const out: { key: string; name: string }[] = [];
    for (const wid of [301, 302] as const) {
      const k = state.wcws_finalists[wid];
      if (!k) continue;
      const t = wcwsOptions(wid).find(x => x.key === k);
      if (t) out.push({ key: t.key, name: t.name });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.super_regional_winners, state.wcws_finalists]);

  // When a regional pick changes, drop any downstream picks that no longer make sense.
  function setRegional(sid: number, teamKey: string) {
    setState(prev => {
      const rw: Record<string, string> = { ...prev.regional_winners, [sid]: teamKey };
      // Reset SR that contained this regional if its pick is no longer valid.
      const sr = superRegionalForRegional(sid);
      const srw: Record<string, string> = { ...prev.super_regional_winners };
      const finalists = { ...prev.wcws_finalists };
      let champion = prev.champion;
      if (sr) {
        const currentSrPick = srw[sr.section_id];
        const validOptions = new Set([rw[String(sr.source_regional_section_ids[0])], rw[String(sr.source_regional_section_ids[1])]].filter(Boolean));
        if (currentSrPick && !validOptions.has(currentSrPick)) {
          delete srw[sr.section_id];
          // also clear downstream finalist for whichever wcws bracket
          const wid: 301 | 302 = sr.section_id <= 204 ? 301 : 302;
          if (finalists[wid] === currentSrPick) finalists[wid] = '';
          if (champion === currentSrPick) champion = '';
        }
      }
      return { ...prev, regional_winners: rw, super_regional_winners: srw, wcws_finalists: finalists, champion };
    });
  }

  function setSuper(srid: number, teamKey: string) {
    setState(prev => {
      const srw: Record<string, string> = { ...prev.super_regional_winners, [srid]: teamKey };
      const finalists = { ...prev.wcws_finalists };
      let champion = prev.champion;
      const wid: 301 | 302 = srid <= 204 ? 301 : 302;
      // If the finalist for this bracket is no longer fed by a valid SR winner, clear it.
      const newFinalist = finalists[wid];
      if (newFinalist) {
        const newOptions = [201, 202, 203, 204, 205, 206, 207, 208]
          .filter(s => (wid === 301 ? s <= 204 : s > 204))
          .map(s => srw[String(s)])
          .filter(Boolean);
        if (!newOptions.includes(newFinalist)) {
          finalists[wid] = '';
          if (champion === newFinalist) champion = '';
        }
      }
      return { ...prev, super_regional_winners: srw, wcws_finalists: finalists, champion };
    });
  }

  function setFinalist(wid: 301 | 302, teamKey: string) {
    setState(prev => {
      const finalists = { ...prev.wcws_finalists, [wid]: teamKey };
      let champion = prev.champion;
      if (champion && champion !== finalists[301] && champion !== finalists[302]) {
        champion = '';
      }
      return { ...prev, wcws_finalists: finalists, champion };
    });
  }

  // Completeness check
  const completion = useMemo(() => {
    const reg = Object.keys(state.regional_winners).length;
    const sr = Object.keys(state.super_regional_winners).length;
    const fin = (state.wcws_finalists[301] ? 1 : 0) + (state.wcws_finalists[302] ? 1 : 0);
    const champOk = Boolean(state.champion);
    const tieOk = state.championship_runs.trim() !== '' && Number.isFinite(Number(state.championship_runs));
    const nameOk = state.display_name.trim().length >= 2;
    return {
      reg, sr, fin, champOk, tieOk, nameOk,
      done: reg === 16 && sr === 8 && fin === 2 && champOk && tieOk && nameOk,
    };
  }, [state]);

  async function submit() {
    setSubmitErr(null);
    if (!supabaseReady) {
      setSubmitErr('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and redeploy.');
      return;
    }
    if (isLocked()) {
      setSubmitErr('Picks are locked. First pitch has occurred.');
      return;
    }
    if (!completion.done) {
      setSubmitErr('Finish every pick (regionals, super regionals, finalists, champion, tiebreaker).');
      return;
    }
    setSubmitting(true);
    try {
      const picks: Picks = {
        regional_winners: state.regional_winners,
        super_regional_winners: state.super_regional_winners,
        wcws_finalists: [state.wcws_finalists[301], state.wcws_finalists[302]],
        champion: state.champion,
        championship_runs: Number(state.championship_runs),
      };
      const row = {
        display_name: state.display_name.trim(),
        picks,
        championship_runs: Number(state.championship_runs),
      };
      const { error } = await supabase().from('entries').insert(row);
      if (error) {
        if (/duplicate key|unique/i.test(error.message)) {
          setSubmitErr('That name already submitted a bracket. Try a different display name.');
        } else {
          setSubmitErr(error.message);
        }
        return;
      }
      setSubmittedName(row.display_name);
    } finally {
      setSubmitting(false);
    }
  }

  if (locked) {
    return (
      <div>
        <div className="eyebrow text-crimson">Picks Locked</div>
        <h1 className="font-display text-4xl sm:text-5xl font-black mt-2">First pitch has been thrown.</h1>
        <p className="font-sans text-ink-700 mt-3 max-w-prose">
          Submissions are closed. Head to the leaderboard to see every entry and live scoring.
        </p>
        <div className="mt-5"><Link to="/leaderboard" className="btn btn-crimson">View Leaderboard</Link></div>
      </div>
    );
  }

  if (submittedName) {
    return (
      <div>
        <div className="eyebrow text-crimson">Submitted</div>
        <h1 className="font-display text-4xl sm:text-5xl font-black mt-2">
          You're in, <span className="italic">{submittedName}</span>.
        </h1>
        <p className="font-sans text-ink-700 mt-3 max-w-prose">
          Your bracket is locked into the pool. Entries are revealed after first
          pitch ({bracket.lock_time.display_datetime_ct}). Until then, your picks
          stay private.
        </p>
        <div className="mt-5 flex gap-3">
          <Link to="/leaderboard" className="btn">Leaderboard</Link>
          <Link to="/" className="btn btn-ghost">Back to front page</Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <SetupNotice />

      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <div className="eyebrow text-crimson">Bracket Entry</div>
          <h1 className="font-display text-4xl sm:text-5xl font-black mt-1">Make your picks</h1>
          <p className="font-sans text-ink-700 mt-2 max-w-prose">
            Pick your way through 16 regionals, 8 super regionals, both WCWS
            brackets, a champion, and a tiebreaker. Sub-step options unlock as
            you make each previous choice. All times Central.
          </p>
        </div>
        <Countdown />
      </div>

      {/* Name + tiebreaker bar */}
      <section className="scorebug mt-6 p-5 grid md:grid-cols-12 gap-4">
        <div className="md:col-span-7">
          <label className="eyebrow">Display Name</label>
          <input
            className="input mt-2"
            placeholder="e.g. Coach Patty"
            value={state.display_name}
            onChange={e => setState(s => ({ ...s, display_name: e.target.value }))}
            maxLength={40}
          />
          <p className="font-sans text-[12px] text-ink-500 mt-1">
            One bracket per name. Used to identify you on the leaderboard.
          </p>
        </div>
        <div className="md:col-span-5">
          <label className="eyebrow">Tiebreaker · Total Runs in Championship Series</label>
          <input
            className="input mt-2 font-mono tnum"
            placeholder="e.g. 14"
            inputMode="numeric"
            value={state.championship_runs}
            onChange={e => setState(s => ({ ...s, championship_runs: e.target.value.replace(/[^0-9]/g, '') }))}
          />
          <p className="font-sans text-[12px] text-ink-500 mt-1">
            Sum of both teams' runs across all championship-series games.
          </p>
        </div>
      </section>

      {/* Regionals */}
      <section className="mt-10">
        <SectionHeader eyebrow="Round of 64 · 32 · 16" title="Regional Winners" badge={`${completion.reg}/16`} />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          {bracket.regionals.map(r => (
            <RegionalCard
              key={r.section_id}
              regional={r}
              picked={state.regional_winners[r.section_id]}
              onPick={k => setRegional(r.section_id, k)}
            />
          ))}
        </div>
      </section>

      {/* Super regionals */}
      <section className="mt-12">
        <SectionHeader eyebrow="Best-of-Three · Verified Path" title="Super Regionals" badge={`${completion.sr}/8`} />
        <p className="font-sans text-sm text-ink-700 mt-2 max-w-prose">
          Hosts and game times are TBA in official NCAA data. The bracket
          <em> path</em> from each regional winner to a super regional is verified
          from the NCAA bracket API.
        </p>
        <div className="grid sm:grid-cols-2 gap-4 mt-4">
          {bracket.super_regionals.map(sr => {
            const opts = srOptions(sr.section_id);
            const regions = sr.source_regional_section_ids.map(id => bracket.regionals.find(r => r.section_id === id)!);
            return (
              <div key={sr.section_id} className="scorebug p-5">
                <div className="flex items-baseline justify-between">
                  <div className="eyebrow text-crimson">SR {sr.section_id - 200}</div>
                  <div className="font-sans text-[11px] tracking-wider2 uppercase text-ink-500">Host &amp; times TBA</div>
                </div>
                <div className="font-display text-lg font-bold mt-1">
                  {regions.map(r => r.site_name.replace(' Regional', '')).join(' vs ')}
                </div>
                {opts.length < 2 && (
                  <p className="font-sans text-sm text-ink-500 mt-3">
                    Pick winners of <strong>{regions.map(r => r.site_name.replace(' Regional', '')).join(' & ')}</strong> first.
                  </p>
                )}
                {opts.length > 0 && (
                  <div className="mt-3 grid grid-cols-1 gap-2">
                    {opts.map(o => (
                      <PickButton
                        key={o.key}
                        active={state.super_regional_winners[sr.section_id] === o.key}
                        onClick={() => setSuper(sr.section_id, o.key)}
                        seed={o.seed}
                        name={o.name}
                        sub={`from ${bracket.regionals.find(r => r.section_id === o.fromRegional)!.site_name.replace(' Regional', '')}`}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* WCWS finalists */}
      <section className="mt-12">
        <SectionHeader eyebrow="Oklahoma City · WCWS" title="Finalists" badge={`${completion.fin}/2`} />
        <p className="font-sans text-sm text-ink-700 mt-2 max-w-prose">
          Pick the team that emerges from each side of the Women's College
          World Series double-elimination bracket.
        </p>
        <div className="grid sm:grid-cols-2 gap-4 mt-4">
          {[301, 302].map(widN => {
            const wid = widN as 301 | 302;
            const opts = wcwsOptions(wid);
            return (
              <div key={wid} className="scorebug p-5">
                <div className="eyebrow text-crimson">WCWS · Bracket {wid - 300}</div>
                <div className="font-display text-lg font-bold mt-1">Pick the side winner</div>
                {opts.length === 0 && (
                  <p className="font-sans text-sm text-ink-500 mt-3">
                    Pick super regional winners first ({wid === 301 ? 'SR 1–4' : 'SR 5–8'}).
                  </p>
                )}
                {opts.length > 0 && (
                  <div className="mt-3 grid grid-cols-1 gap-2">
                    {opts.map(o => (
                      <PickButton
                        key={o.key}
                        active={state.wcws_finalists[wid] === o.key}
                        onClick={() => setFinalist(wid, o.key)}
                        seed={o.seed}
                        name={o.name}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Champion */}
      <section className="mt-12">
        <SectionHeader eyebrow="Championship Series" title="Champion" badge={completion.champOk ? '1/1' : '0/1'} />
        <div className="scorebug mt-4 p-5">
          {finalistsList.length < 2 && (
            <p className="font-sans text-sm text-ink-500">Pick both WCWS finalists first.</p>
          )}
          {finalistsList.length > 0 && (
            <div className="grid sm:grid-cols-2 gap-3">
              {finalistsList.map(f => (
                <PickButton
                  key={f.key}
                  active={state.champion === f.key}
                  onClick={() => setState(s => ({ ...s, champion: f.key }))}
                  name={f.name}
                  big
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Submit bar */}
      <div className="sticky bottom-0 mt-12 -mx-4 sm:-mx-6 bg-paper-100/95 backdrop-blur border-t border-ink">
        <div className="px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="font-sans text-sm text-ink-700">
            <span className={completion.nameOk ? '' : 'text-crimson'}>Name {completion.nameOk ? '✓' : '·'}</span>{' '}
            <span className="text-ink-500">|</span>{' '}
            <span className={completion.reg === 16 ? '' : 'text-crimson'}>Regionals {completion.reg}/16</span>{' '}
            <span className="text-ink-500">|</span>{' '}
            <span className={completion.sr === 8 ? '' : 'text-crimson'}>SR {completion.sr}/8</span>{' '}
            <span className="text-ink-500">|</span>{' '}
            <span className={completion.fin === 2 ? '' : 'text-crimson'}>Finalists {completion.fin}/2</span>{' '}
            <span className="text-ink-500">|</span>{' '}
            <span className={completion.champOk ? '' : 'text-crimson'}>Champion {completion.champOk ? '✓' : '·'}</span>{' '}
            <span className="text-ink-500">|</span>{' '}
            <span className={completion.tieOk ? '' : 'text-crimson'}>Tiebreaker {completion.tieOk ? '✓' : '·'}</span>
          </div>
          <button
            className="btn btn-crimson"
            onClick={submit}
            disabled={!completion.done || submitting || isLocked()}
          >
            {submitting ? 'Submitting…' : 'Submit Bracket'}
          </button>
        </div>
        {submitErr && (
          <div className="px-4 sm:px-6 pb-3 text-sm font-sans text-crimson">{submitErr}</div>
        )}
      </div>
    </div>
  );
}

function SectionHeader({ eyebrow, title, badge }: { eyebrow: string; title: string; badge?: string }) {
  return (
    <div className="flex items-end justify-between flex-wrap gap-2">
      <div>
        <div className="eyebrow text-crimson">{eyebrow}</div>
        <h2 className="font-display text-3xl font-bold mt-1">{title}</h2>
      </div>
      {badge && <div className="font-mono text-sm text-ink-700">{badge}</div>}
    </div>
  );
}

function RegionalCard({
  regional,
  picked,
  onPick,
}: {
  regional: ReturnType<typeof bracket.regionals[number] extends infer T ? () => T : never> | typeof bracket.regionals[number];
  picked: string | undefined;
  onPick: (k: string) => void;
}) {
  const r = regional as typeof bracket.regionals[number];
  const teams = teamsForRegional(r);
  const firstPitch = r.games[0]?.display_datetime_ct;
  return (
    <div className="scorebug p-4">
      <div className="eyebrow text-crimson">{r.site_name.replace(' Regional', '')}</div>
      <div className="font-sans text-[11px] text-ink-500 mt-0.5">{r.venue}</div>
      <div className="font-mono text-[10px] text-ink-500 mt-0.5">{firstPitch ?? ''}</div>
      <div className="mt-3 grid grid-cols-1 gap-1.5">
        {teams.map(t => {
          const key = tk(t);
          const active = picked === key;
          return (
            <button
              key={key}
              onClick={() => onPick(key)}
              className={`flex items-center gap-2 text-left px-2 py-1.5 border ${active ? 'bg-ink text-paper border-ink' : 'border-ink/20 hover:border-ink'} rounded-[2px] transition-colors`}
            >
              <span className={`seed-pill ${t.seed == null ? 'seed-pill--blank' : ''} ${active ? 'bg-paper text-ink' : ''}`}>
                {t.seed ?? '–'}
              </span>
              <span className="font-sans text-sm truncate">{t.name_short}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PickButton({
  active, onClick, seed, name, sub, big,
}: {
  active: boolean;
  onClick: () => void;
  seed?: number | null;
  name: string;
  sub?: string;
  big?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center justify-between text-left px-3 py-2 border ${active ? 'bg-crimson text-white border-crimson' : 'border-ink/20 hover:border-ink bg-white'} rounded-[2px] transition-colors`}
    >
      <span className="flex items-center gap-2">
        {seed !== undefined && (
          <span className={`seed-pill ${seed == null ? 'seed-pill--blank' : ''} ${active ? 'bg-white text-crimson' : ''}`}>
            {seed ?? '–'}
          </span>
        )}
        <span className={`font-sans ${big ? 'text-lg font-semibold' : 'text-sm'}`}>{name}</span>
      </span>
      {sub && <span className={`font-sans text-[10px] uppercase tracking-wider2 ${active ? 'text-white/80' : 'text-ink-500'}`}>{sub}</span>}
    </button>
  );
}
