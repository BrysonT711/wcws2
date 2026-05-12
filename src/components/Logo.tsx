type Props = { size?: number; mono?: boolean };

export function Logo({ size = 36, mono = false }: Props) {
  const accent = mono ? 'currentColor' : '#a4192d';
  const ball = mono ? 'currentColor' : '#f4efe6';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="WCWS Bracket Pool"
      fill="none"
    >
      <rect x="1" y="1" width="62" height="62" rx="4" stroke="currentColor" strokeWidth="2" />
      <circle cx="32" cy="32" r="18" fill={ball} stroke="currentColor" strokeWidth="2" />
      <path d="M16 24 Q32 32 48 24" stroke={accent} strokeWidth="2" strokeLinecap="round" />
      <path d="M16 40 Q32 32 48 40" stroke={accent} strokeWidth="2" strokeLinecap="round" />
      <g stroke={accent} strokeWidth="1.2" strokeLinecap="round">
        <path d="M18 26 l2 2 M22 24 l2 2 M26 23 l2 2 M30 22.5 l2 2 M34 22.5 l2 2 M38 23 l2 2 M42 24 l2 2 M46 26 l2 2" />
        <path d="M18 38 l2 -2 M22 40 l2 -2 M26 41 l2 -2 M30 41.5 l2 -2 M34 41.5 l2 -2 M38 41 l2 -2 M42 40 l2 -2 M46 38 l2 -2" />
      </g>
    </svg>
  );
}

export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span
      className={`font-display font-black tracking-tight leading-none ${className}`}
      aria-label="WCWS Bracket Pool"
    >
      <span className="italic">WCWS</span>
      <span className="text-crimson"> · </span>
      <span>BRACKET POOL</span>
    </span>
  );
}
