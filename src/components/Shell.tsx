import { PropsWithChildren } from 'react';
import { Link, useRoute } from '@/lib/router';
import { Logo, Wordmark } from './Logo';
import { bracket } from '@/data/bracket';
import { isLocked } from '@/lib/scoring';

const nav: { to: string; label: string; name: string }[] = [
  { to: '/', label: 'Front Page', name: 'landing' },
  { to: '/picks', label: 'Picks', name: 'picks' },
  { to: '/leaderboard', label: 'Leaderboard', name: 'leaderboard' },
  { to: '/admin', label: 'Admin', name: 'admin' },
];

export function Shell({ children }: PropsWithChildren) {
  const [route] = useRoute();
  const locked = isLocked();

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-paper-100 border-b border-ink">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-5 pb-3">
          {/* Top dateline */}
          <div className="flex items-center justify-between text-[11px] font-sans tracking-wider2 uppercase text-ink-700">
            <div>Vol. 1 · 2026 NCAA Div. I Softball</div>
            <div className="hidden sm:block">{bracket.lock_time.display_datetime_ct} · First Pitch</div>
            <div className="sm:hidden">First Pitch · {bracket.lock_time.display_time_ct}</div>
          </div>
          <div className="rule mt-2 mb-3" />
          {/* Masthead */}
          <Link to="/" className="block group" aria-label="WCWS Bracket Pool home">
            <div className="flex items-end justify-between gap-4">
              <div className="flex items-end gap-3">
                <div className="text-ink">
                  <Logo size={42} />
                </div>
                <Wordmark className="text-3xl sm:text-5xl" />
              </div>
              <div className="hidden md:flex items-center gap-2 text-[11px] font-sans tracking-wider2 uppercase text-ink-700">
                <span className={`inline-block w-2 h-2 rounded-full ${locked ? 'bg-crimson' : 'bg-signal'}`} />
                {locked ? 'Picks Locked' : 'Picks Open'}
              </div>
            </div>
          </Link>
          <div className="rule-thick mt-3" />
          {/* Nav */}
          <nav className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
            {nav.map(item => {
              const active = route.name === item.name;
              return (
                <Link
                  key={item.name}
                  to={item.to}
                  className={`eyebrow py-1 ${active ? 'underline underline-offset-8 decoration-2 decoration-crimson' : 'hover:underline underline-offset-8'}`}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="md:hidden ml-auto eyebrow text-ink-700">
              <span className={`inline-block w-2 h-2 mr-1 align-middle rounded-full ${locked ? 'bg-crimson' : 'bg-signal'}`} />
              {locked ? 'Locked' : 'Open'}
            </div>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8">
          {children}
        </div>
      </main>

      <footer className="border-t border-ink bg-paper-50">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 text-[11px] font-sans tracking-wider2 uppercase text-ink-700 flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between">
          <div>WCWS Bracket Pool · A friends-and-family pool</div>
          <div className="flex flex-wrap gap-x-4">
            <a className="hover:underline" href={bracket.sources.official_bracket_page} target="_blank" rel="noreferrer">NCAA Bracket</a>
            <a className="hover:underline" href={bracket.sources.official_wcws_daily_schedule} target="_blank" rel="noreferrer">Daily Schedule</a>
            <a className="hover:underline" href={bracket.sources.official_broadcast_info} target="_blank" rel="noreferrer">Broadcast Info</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
