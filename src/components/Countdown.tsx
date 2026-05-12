import { useEffect, useState } from 'react';
import { bracket } from '@/data/bracket';
import { isLocked } from '@/lib/scoring';

function fmt(ms: number) {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return { d, h, m, s };
}

export function Countdown() {
  const target = new Date(bracket.lock_time.start_datetime_ct).getTime();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);

  const locked = isLocked(new Date(now));
  const { d, h, m, s } = fmt(target - now);

  if (locked) {
    return (
      <div className="scorebug px-4 py-3 inline-flex items-center gap-3">
        <span className="inline-block w-2 h-2 rounded-full bg-crimson" />
        <span className="eyebrow">Picks Locked</span>
        <span className="font-mono text-sm text-ink-700">first pitch · {bracket.lock_time.display_datetime_ct}</span>
      </div>
    );
  }

  return (
    <div className="scorebug px-4 py-3 inline-flex items-center gap-4">
      <span className="eyebrow text-crimson">Lock in</span>
      <div className="flex items-baseline gap-2 font-mono tnum">
        <Unit label="d" value={d} />
        <span className="text-ink-400">:</span>
        <Unit label="h" value={h} />
        <span className="text-ink-400">:</span>
        <Unit label="m" value={m} />
        <span className="text-ink-400">:</span>
        <Unit label="s" value={s} />
      </div>
      <span className="hidden sm:inline font-sans text-[11px] tracking-wider2 uppercase text-ink-700">
        {bracket.lock_time.display_datetime_ct}
      </span>
    </div>
  );
}

function Unit({ value, label }: { value: number; label: string }) {
  return (
    <span className="inline-flex items-baseline">
      <span className="text-2xl font-bold tabular-nums">{String(value).padStart(2, '0')}</span>
      <span className="ml-0.5 text-[10px] text-ink-500 uppercase">{label}</span>
    </span>
  );
}
