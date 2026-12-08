import { useEffect, useState } from 'react';

export type AppRoute =
  | { page: 'projects' }
  | { page: 'project'; projectId: string; speciesFilter?: string }
  | { page: 'monster-new'; projectId: string; initialName?: string }
  | { page: 'monster-detail'; projectId: string; monsterId: string }
  | { page: 'monster-edit'; projectId: string; monsterId: string };

export function parseHashRoute(hash: string): AppRoute {
  const cleaned = hash.replace(/^#/, '');
  const [rawPath, rawQuery] = cleaned.split('?');
  const path = rawPath || '/';
  const params = new URLSearchParams(rawQuery ?? '');

  const segments = path.split('/').filter(Boolean).map(decodeURIComponent);

  if (segments.length === 0) {
    return { page: 'projects' };
  }

  if (segments[0] === 'project' && segments[1]) {
    const projectId = segments[1];
    if (segments.length === 2) {
      const speciesFilter = params.get('species') ?? undefined;
      return { page: 'project', projectId, speciesFilter };
    }
    if (segments[2] === 'monster') {
      if (segments[3] === 'new') {
        const initialName = params.get('name') ?? undefined;
        return { page: 'monster-new', projectId, initialName };
      }
      if (segments[3] && segments[4] === 'edit') {
        return { page: 'monster-edit', projectId, monsterId: segments[3] };
      }
      if (segments[3]) {
        return { page: 'monster-detail', projectId, monsterId: segments[3] };
      }
    }
  }

  return { page: 'projects' };
}

export function navigate(path: string): void {
  const target = path.startsWith('#') ? path : `#${path}`;
  if (window.location.hash === target) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    return;
  }
  window.location.hash = target;
}

export function buildProjectPath(projectId: string, species?: string): string {
  const base = `/project/${encodeURIComponent(projectId)}`;
  if (species && species.trim() !== '') {
    return `${base}?species=${encodeURIComponent(species.trim())}`;
  }
  return base;
}

export function buildMonsterNewPath(projectId: string, initialName?: string): string {
  const base = `/project/${encodeURIComponent(projectId)}/monster/new`;
  if (initialName && initialName.trim() !== '') {
    return `${base}?name=${encodeURIComponent(initialName.trim())}`;
  }
  return base;
}

export function buildMonsterDetailPath(projectId: string, monsterId: string): string {
  return `/project/${encodeURIComponent(projectId)}/monster/${encodeURIComponent(monsterId)}`;
}

export function buildMonsterEditPath(projectId: string, monsterId: string): string {
  return `/project/${encodeURIComponent(projectId)}/monster/${encodeURIComponent(monsterId)}/edit`;
}

export function useHashRoute(): AppRoute {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseHashRoute(window.location.hash)
  );

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return route;
}
