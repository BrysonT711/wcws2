import { bracket } from '@/data/bracket';
import { Countdown } from '@/components/Countdown';
import { Link } from '@/lib/router';
import { SetupNotice } from '@/components/SetupNotice';

export function Landing() {
  return (
    <div>
      <SetupNotice />

      {/* Hero / front page lead */}
      <section className="grid md:grid-cols-12 gap-6 md:gap-10 items-start">
        <div className="md:col-span-8">
          <div className="eyebrow text-crimson">The 2026 Pool</div>
          <h1 className="font-display font-black leading-[0.95] tracking-tight text-5xl sm:text-6xl md:text-7xl mt-2">
            Pick your <span className="italic">bracket.</span>
            <br />
            Defend it through <span className="text-crimson">Oklahoma City</span>.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-ink-700 leading-relaxed">
            A friends-and-family pool for the 2026 NCAA Division I Softball
            Championship. Sixty-four teams, sixteen regionals, eight super
            regionals, and one Women's College World Series — built entirely on
            the verified official NCAA bracket data.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link to="/picks" className="btn btn-crimson">Enter Your Bracket</Link>
            <Link to="/leaderboard" className="btn btn-ghost">Leaderboard</Link>
            <Countdown />
          </div>
        </div>

        <aside className="md:col-span-4">
          <div className="scorebug p-5">
            <div className="eyebrow">Scoring</div>
            <div className="stitch my-3" />
            <ul className="font-sans text-sm space-y-2">
              <ScoreRow label="Regional winner" value={`+${bracket.scoring.regional_winner} pt`} />
              <ScoreRow label="Super regional winner" value={`+${bracket.scoring.super_regional_winner} pts`} />
              <ScoreRow label="WCWS finalist" value={`+${bracket.scoring.wcws_finalist} pts`} />
              <ScoreRow label="Champion" value={`+${bracket.scoring.champion} pts`} />
            </ul>
            <div className="stitch my-3" />
            <div className="text-[12px] font-sans text-ink-700">
              <span className="eyebrow block mb-1">Tiebreaker</span>
              {bracket.scoring.tiebreaker}.
            </div>
          </div>

          <div className="scorebug-soft mt-4 p-5">
            <div className="eyebrow">Lock</div>
            <p className="font-sans text-sm mt-1">
              Picks lock at the verified first pitch:
            </p>
            <p className="font-display text-xl mt-1">{bracket.lock_time.display_datetime_ct}</p>
            <p className="font-sans text-xs text-ink-700 mt-1">
              {bracket.lock_time.game} · {bracket.lock_time.site_name}
            </p>
          </div>
        </aside>
      </section>

      {/* How it works */}
      <section className="mt-14">
        <div className="rule mb-4" />
        <div className="eyebrow text-crimson">How the Pool Works</div>
        <div className="grid md:grid-cols-3 gap-6 mt-3">
          <Step n={1} title="Make your picks">
            Choose a winner for each of the 16 regionals, then advance them
            through the 8 super regionals, both WCWS brackets, and crown a
            champion. Add a guess at total runs scored in the championship
            series for the tiebreaker.
          </Step>
          <Step n={2} title="Submit before first pitch">
            One entry per display name. You can fill in the form in any order;
            picks are revealed publicly after first pitch, when the pool locks.
          </Step>
          <Step n={3} title="Watch the leaderboard">
            As the admin posts official results, the leaderboard scores every
            entry automatically and updates in real time. Ties break on the
            championship-series runs total.
          </Step>
        </div>
      </section>

      {/* Bracket map / regional snapshot */}
      <section className="mt-14">
        <div className="rule mb-4" />
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <h2 className="font-display text-3xl font-bold">The Field</h2>
          <div className="font-sans text-[12px] tracking-wider2 uppercase text-ink-700">
            16 regionals · 64 teams · Central Time
          </div>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          {bracket.regionals.map(r => (
            <div key={r.section_id} className="scorebug-soft p-4">
              <div className="eyebrow text-ink-700">{r.site_name.replace(' Regional', '')}</div>
              <div className="font-sans text-[12px] text-ink-500 mt-0.5">{r.venue} · {r.city}, {r.state}</div>
              <ul className="mt-3 space-y-1.5 font-sans text-sm">
                {topTeams(r).map(t => (
                  <li key={t.key} className="flex items-center gap-2">
                    <span className={`seed-pill ${t.seed == null ? 'seed-pill--blank' : ''}`}>
                      {t.seed ?? '–'}
                    </span>
                    <span className="truncate">{t.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Verification notes */}
      <section className="mt-14">
        <div className="rule mb-4" />
        <div className="eyebrow text-crimson">Source &amp; Verification</div>
        <div className="grid md:grid-cols-12 gap-6 mt-3">
          <div className="md:col-span-7">
            <ul className="space-y-2 font-sans text-sm text-ink-700">
              {bracket.verification_notes.map((n, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-crimson">§</span>
                  <span>{n}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="md:col-span-5">
            <div className="scorebug-soft p-4">
              <div className="eyebrow">Official NCAA sources</div>
              <ul className="mt-2 space-y-1 font-sans text-sm">
                {Object.entries(bracket.sources).map(([k, v]) => (
                  <li key={k} className="truncate">
                    <a className="underline underline-offset-2 hover:text-crimson" href={v} target="_blank" rel="noreferrer">
                      {labelize(k)}
                    </a>
                  </li>
                ))}
              </ul>
              <div className="stitch my-3" />
              <div className="text-[11px] font-mono text-ink-500">
                Bracket data generated {new Date(bracket.generated_at).toLocaleString('en-US', { timeZone: 'America/Chicago' })} CT
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function ScoreRow({ label, value }: { label: string; value: string }) {
  return (
    <li className="flex items-center justify-between">
      <span>{label}</span>
      <span className="font-mono font-bold tnum">{value}</span>
    </li>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="scorebug-soft p-5">
      <div className="flex items-center gap-3">
        <span className="font-mono font-bold text-crimson text-2xl">{String(n).padStart(2, '0')}</span>
        <h3 className="font-display text-xl font-bold">{title}</h3>
      </div>
      <p className="mt-2 font-sans text-sm text-ink-700 leading-relaxed">{children}</p>
    </div>
  );
}

function topTeams(r: typeof bracket.regionals[number]) {
  const seen = new Map<string, { name: string; seed: number | null; key: string }>();
  for (const g of r.games) {
    for (const t of g.teams) {
      const key = t.seo_name || t.name_short;
      if (!seen.has(key)) seen.set(key, { name: t.name_short, seed: t.seed, key });
    }
  }
  return Array.from(seen.values()).sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99));
}

function labelize(k: string) {
  return k.replace(/^official_/, '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}
