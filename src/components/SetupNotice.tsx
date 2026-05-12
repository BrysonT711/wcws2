import { supabaseReady } from '@/lib/supabase';

export function SetupNotice() {
  if (supabaseReady) return null;
  return (
    <div className="scorebug-soft border border-signal/60 bg-amber-50/60 px-4 py-3 mb-6">
      <div className="eyebrow text-signal" style={{ color: '#8a6b1f' }}>Setup Required</div>
      <p className="font-sans text-sm text-ink-700 mt-1">
        Supabase env vars are missing. The bracket and rules will render, but
        submissions and results need <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
        <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in your deploy environment.
        See the README for Cloudflare Pages + Supabase setup.
      </p>
    </div>
  );
}
