import { useEffect, useState } from 'react';

export function navigate(to: string) {
  window.location.hash = to;
  window.scrollTo(0, 0);
}

export interface Route {
  path: string;
  query: URLSearchParams;
  segments: string[];
}

export function parseHash(hash: string): Route {
  // The recovery link arrives as "#/reset-password#access_token=…" — the route
  // path ends at the second "#" (or a "?"), and everything after it is token data.
  const clean = hash.replace(/^#/, '') || '/';
  const [beforeToken] = clean.split('#');
  const [path, queryString] = beforeToken.split('?');
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return {
    path: normalized,
    query: new URLSearchParams(queryString ?? ''),
    segments: normalized.split('/').filter(Boolean),
  };
}

export function useHashRoute() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return parseHash(hash);
}
