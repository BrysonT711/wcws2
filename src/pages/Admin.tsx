import { useEffect, useMemo, useState } from 'react';
import { bracket, teamsForRegional } from '@/data/bracket';
import { supabase, supabaseReady, adminPin, type Results } from '@/lib/supabase';
import { SetupNotice } from '@/components/SetupNotice';

type AdminState = {
  regional_winners: Record<string, string>;
  super_regional_winners: Record<string, string>;
  wcws_finalists: { 301: string; 302: string };
  champion: string;
  championship_runs: string;
};

function tk(t: ReturnType<typeof teamsForRegional>[number]) {
  return (t.seo_name || t.name_short).toLowerCase().trim();
}

export function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinErr, setPinErr] = useState<string | null>(null);
  const [state, setState] = useState<AdminState>({
    regional_winners: {},
    super_regional_winners: {},
    wcws_finalists: { 301: '', 302: '' },
    champion: '',
    championship_runs: '',
  });
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  // Load current results.
  useEffect(() => {
    if (!supabaseReady || !authed) return;
    const sb = supabase();
    sb.from('results').select('*').eq('id', 1).maybeSingle().then(({ data, error }) => {
      if (error) { setSaveErr(error.message); return; }
      if (data) {
        const r = data as unknown as Results;
        setState({
          regional_winners: r.regional_winners || {},
          super_regional_winners: r.super_regional_winners || {},
          wcws_finalists: {
            301: r.wcws_finalists?.[0] || '',
            302: r.wcws_finalists?.[1] || '',
          },
          champion: r.champion || '',
          championship_runs: r.championship_runs == null ? '' : String(r.championship_runs),
        });
        setSavedAt(r.updated_at);
      }
    });
  }, [authed]);

  function tryPin() {
    setPinErr(null);
    if (!adminPin) {
      // Allow access without a PIN if VITE_ADMIN_PIN was not set.
      setAuthed(true);
      return;
    }
    if (pinInput.trim() === adminPin.trim()) setAuthed(true);
    else setPinErr('Incorrect PIN.');
  }

  function srOptions(srid: number) {
    const sr = bracket.super_regionals.find(s => s.section_id === srid)!;
    const out: { key: string; name: string; seed: number | null; from: string }[] = [];
    for (const rid of sr.source_regional_section_ids) {
      const pickedKey = state.regional_winners[rid];
      if (!pickedKey) continue;
      const r = bracket.regionals.find(x => x.section_id === rid)!;
      const t = teamsForRegional(r).find(x => tk(x) === pickedKey);
      if (t) out.push({ key: tk(t), name: t.name_short, seed: t.seed, from: r.site_name.replace(' Regional', '') });
    }
    return out;
  }

  function wcwsOptions(wid: 301 | 302) {
    const srIds = wid === 301 ? [201, 202, 203, 204] : [205, 206, 207, 208];
    const out: { key: string; name: string; seed: number | null }[] = [];
    for (const srid of srIds) {
      const k = state.super_regional_winners[srid];
      if (!k) continue;
      const sr = bracket.super_regionals.find(s => s.section_id === srid)!;
      for (const rid of sr.source_regional_section_ids) {
        const r = bracket.regionals.find(x => x.section_id === rid)!;
        const t = teamsForRegional(r).find(x => tk(x) === k);
        if (t) { out.push({ key: tk(t), name: t.name_short, seed: t.seed }); break; }
      }
    }
    return out;
  }

  const finalists = useMemo(() => {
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

  async function save() {
    setSaveErr(null);
    if (!supabaseReady) { setSaveErr('Supabase not configured.'); return; }
    setSaving(true);
    try {
      const payload = {
        id: 1,
        regional_winners: state.regional_winners,
        super_regional_winners: state.super_regional_winners,
        wcws_finalists: [state.wcws_finalists[301], state.wcws_finalists[302]].filter(Boolean),
        champion: state.champion || null,
        championship_runs: state.championship_runs === '' ? null : Number(state.championship_runs),
        updated_at: new Date().toISOString(),
      };
      const sb = supabase();
      // Upsert into singleton row id=1
      const { error } = await sb.from('results').upsert(payload, { onConflict: 'id' });
      if (error) { setSaveErr(error.message); return; }
      setSavedAt(new Date().toISOString());
    } finally {
      setSaving(false);
    }
  }

  if (!authed) {
    return (
      <div className="max-w-md">
        <SetupNotice />
        <div className="eyebrow text-crimson">Admin</div>
        <h1 className="font-display text-4xl font-black mt-1">Pool Results</h1>
        <p className="font-sans text-ink-700 mt-2">
          {adminPin
            ? 'Enter the admin PIN to post official results.'
            : 'No admin PIN configured — anyone with this URL can post results. Set VITE_ADMIN_PIN to lock this page down.'}
        </p>
        <div className="scorebug mt-5 p-5">
          <label className="eyebrow">Admin PIN</label>
          <input
            className="input mt-2"
            type="password"
            placeholder={adminPin ? '••••' : 'No PIN required'}
            value={pinInput}
            onChange={e => setPinInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') tryPin(); }}
          />
          <div className="mt-3 flex items-center gap-3">
            <button className="btn" onClick={tryPin}>Continue</button>
            {pinErr && <span className="font-sans text-sm text-crimson">{pinErr}</span>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <SetupNotice />
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <div className="eyebrow text-crimson">Admin · Official Results</div>
          <h1 className="font-display text-4xl sm:text-5xl font-black mt-1">Post the outcome</h1>
          <p className="font-sans text-ink-700 mt-2 max-w-prose">
            Set the official winners of every regional, super regional, both
            WCWS sides, the champion, and the championship-series total runs.
            The leaderboard re-scores in real time as you save.
          </p>
        </div>
        <div className="font-sans text-[11px] tracking-wider2 uppercase text-ink-500">
          {savedAt ? `Last saved · ${new Date(savedAt).toLocaleString('en-US', { timeZone: 'America/Chicago' })} CT` : 'Not yet saved'}
        </div>
      </div>

      {/* Regionals */}
      <Section title="Regional Winners" eyebrow="Round of 16">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {bracket.regionals.map(r => {
            const teams = teamsForRegional(r);
            return (
              <div key={r.section_id} className="scorebug-soft p-3">
                <div className="eyebrow text-ink-700">{r.site_name.replace(' Regional', '')}</div>
                <select
                  className="input mt-2"
                  value={state.regional_winners[r.section_id] || ''}
                  onChange={e => setState(s => ({
                    ...s,
                    regional_winners: { ...s.regional_winners, [r.section_id]: e.target.value },
                  }))}
                >
                  <option value="">— pick winner —</option>
                  {teams.map(t => (
                    <option key={tk(t)} value={tk(t)}>
                      {t.seed != null ? `(${t.seed}) ` : ''}{t.name_short}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      </Section>

      {/* Super regionals */}
      <Section title="Super Regional Winners" eyebrow="Best-of-Three">
        <div className="grid sm:grid-cols-2 gap-3">
          {bracket.super_regionals.map((sr, i) => {
            const opts = srOptions(sr.section_id);
            return (
              <div key={sr.section_id} className="scorebug-soft p-3">
                <div className="eyebrow text-ink-700">SR {i + 1}</div>
                <select
                  className="input mt-2"
                  value={state.super_regional_winners[sr.section_id] || ''}
                  onChange={e => setState(s => ({
                    ...s,
                    super_regional_winners: { ...s.super_regional_winners, [sr.section_id]: e.target.value },
                  }))}
                >
                  <option value="">{opts.length === 0 ? 'Set regional winners first' : '— pick winner —'}</option>
                  {opts.map(o => (
                    <option key={o.key} value={o.key}>
                      {o.seed != null ? `(${o.seed}) ` : ''}{o.name} — from {o.from}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      </Section>

      {/* WCWS finalists + champion + tiebreaker */}
      <Section title="WCWS Finalists & Champion" eyebrow="Oklahoma City">
        <div className="grid md:grid-cols-3 gap-3">
          {[301, 302].map(widN => {
            const wid = widN as 301 | 302;
            const opts = wcwsOptions(wid);
            return (
              <div key={wid} className="scorebug-soft p-3">
                <div className="eyebrow text-ink-700">Finalist · Bracket {wid - 300}</div>
                <select
                  className="input mt-2"
                  value={state.wcws_finalists[wid]}
                  onChange={e => setState(s => ({ ...s, wcws_finalists: { ...s.wcws_finalists, [wid]: e.target.value }, champion: '' }))}
                >
                  <option value="">{opts.length === 0 ? 'Set SR winners first' : '— pick finalist —'}</option>
                  {opts.map(o => (
                    <option key={o.key} value={o.key}>
                      {o.seed != null ? `(${o.seed}) ` : ''}{o.name}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
          <div className="scorebug-soft p-3">
            <div className="eyebrow text-ink-700">Champion</div>
            <select
              className="input mt-2"
              value={state.champion}
              onChange={e => setState(s => ({ ...s, champion: e.target.value }))}
            >
              <option value="">{finalists.length < 2 ? 'Set both finalists first' : '— pick champion —'}</option>
              {finalists.map(f => (
                <option key={f.key} value={f.key}>{f.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="scorebug-soft mt-4 p-3 max-w-md">
          <div className="eyebrow text-ink-700">Championship Series · Total Runs (tiebreaker)</div>
          <input
            className="input mt-2 font-mono tnum"
            inputMode="numeric"
            placeholder="e.g. 14"
            value={state.championship_runs}
            onChange={e => setState(s => ({ ...s, championship_runs: e.target.value.replace(/[^0-9]/g, '') }))}
          />
        </div>
      </Section>

      <div className="sticky bottom-0 mt-10 -mx-4 sm:-mx-6 bg-paper-100/95 backdrop-blur border-t border-ink">
        <div className="px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="font-sans text-sm text-ink-700">
            Saving writes the singleton <code className="font-mono">results</code> row and triggers a realtime update.
          </div>
          <button className="btn btn-crimson" onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save Official Results'}
          </button>
        </div>
        {saveErr && <div className="px-4 sm:px-6 pb-3 text-sm font-sans text-crimson">{saveErr}</div>}
      </div>
    </div>
  );
}

function Section({ title, eyebrow, children }: { title: string; eyebrow: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <div className="rule mb-3" />
      <div className="eyebrow text-crimson">{eyebrow}</div>
      <h2 className="font-display text-3xl font-bold mt-1 mb-3">{title}</h2>
      {children}
    </section>
  );
}
