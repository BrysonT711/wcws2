import { useEffect, useState, useCallback } from 'react';

// Tiny hash-based router so the app works inside any static host (Cloudflare
// Pages, S3, file://). Routes look like `#/picks`, `#/leaderboard`, `#/admin`.

export type Route =
  | { name: 'landing' }
  | { name: 'picks' }
  | { name: 'leaderboard' }
  | { name: 'admin' };

function parseHash(hash: string): Route {
  const h = hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  if (h === 'picks') return { name: 'picks' };
  if (h === 'leaderboard') return { name: 'leaderboard' };
  if (h === 'admin') return { name: 'admin' };
  return { name: 'landing' };
}

export function useRoute(): [Route, (path: string) => void] {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onHash = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((path: string) => {
    const target = path.startsWith('#') ? path : `#${path.startsWith('/') ? '' : '/'}${path}`;
    if (window.location.hash !== target) {
      window.location.hash = target;
    } else {
      // force re-render even if same
      setRoute(parseHash(target));
    }
  }, []);

  return [route, navigate];
}

export function Link({
  to,
  children,
  className,
  onClick,
  ...rest
}: React.PropsWithChildren<{ to: string; className?: string; onClick?: () => void } & React.HTMLAttributes<HTMLAnchorElement>>) {
  const href = to.startsWith('#') ? to : `#${to.startsWith('/') ? '' : '/'}${to}`;
  return (
    <a
      href={href}
      className={className}
      onClick={() => onClick?.()}
      {...rest}
    >
      {children}
    </a>
  );
}
