import { useMemo } from 'react';
import { useAuth } from 'react-oidc-context';
import type { ResolvedPlatformNav } from '@bcgov/srs-platform-nav';
import {
  isPlatformNavEnabled,
  resolveCatsPlatformNav,
} from './platformNavConfig';

/**
 * The platform navigation for the signed-in user, or `null` when CATS should keep its own
 * header and side bar: the flag is off, or the user is not CATS staff (`showPlatformNav`).
 */
export const usePlatformNav = (): ResolvedPlatformNav | null => {
  const auth = useAuth();
  const profile = auth.user?.profile;
  const tokenRoles = profile?.role;
  const identityProvider = profile?.identity_provider as string | undefined;

  return useMemo(() => {
    if (!isPlatformNavEnabled()) return null;
    const nav = resolveCatsPlatformNav({ tokenRoles, identityProvider });
    return nav.showPlatformNav ? nav : null;
  }, [tokenRoles, identityProvider]);
};
