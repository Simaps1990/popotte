import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';

const { navigateMock, currentPath } = vi.hoisted(() => ({
  navigateMock: vi.fn(),
  currentPath: { value: '/' },
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => navigateMock,
  useLocation: () => ({ pathname: currentPath.value }),
}));

vi.mock('../lib/supabaseClient', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: {} } }) } },
}));

import { useForceReload } from './useForceReload';

// Capture the hook's forceReload without @testing-library/react (not installed):
// render a probe component to a string, hooks run, no DOM needed.
const getForceReload = (pathname: string) => {
  currentPath.value = pathname;
  let captured!: (path?: string) => Promise<void>;
  const Probe = () => {
    captured = useForceReload().forceReload;
    return null;
  };
  renderToString(createElement(Probe));
  return captured;
};

describe('useForceReload', () => {
  beforeEach(() => {
    navigateMock.mockClear();
    vi.stubGlobal('sessionStorage', { setItem: vi.fn(), getItem: vi.fn(), removeItem: vi.fn() });
  });

  it('does not navigate when already on the target path (preserves local state, e.g. the cart)', async () => {
    await getForceReload('/commande')('/commande');
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it('still navigates normally to a different tab', async () => {
    await getForceReload('/commande')('/dettes');
    expect(navigateMock).toHaveBeenCalledTimes(1);
    expect(navigateMock).toHaveBeenCalledWith('/dettes', { replace: true });
  });

  it('treats a missing path argument as the current path and stays put', async () => {
    await getForceReload('/dettes')();
    expect(navigateMock).not.toHaveBeenCalled();
  });
});
