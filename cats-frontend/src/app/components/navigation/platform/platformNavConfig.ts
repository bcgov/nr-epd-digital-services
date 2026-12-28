import {
  resolvePlatformNav,
  type ResolvedPlatformNav,
} from '@bcgov/srs-platform-nav';
import { getSiteRegistryBaseUrl } from '@cats/features/applications/application/ApplicationActionsConfig';

type RuntimeKey = keyof Window['_env_'];

/**
 * Reads a setting from the build-time env (local development), falling back to
 * `window._env_` (OpenShift `config.js`), as elsewhere in CATS.
 */
const readEnv = (key: RuntimeKey): string | undefined => {
  const value =
    (import.meta.env as unknown as Record<string, string | undefined>)[key] ||
    window?._env_?.[key];
  return typeof value === 'string' ? value.trim() : undefined;
};

/**
 * SRS-1828 feature flag: `VITE_PLATFORM_NAV=true` replaces the CATS header and side bar
 * with the shared platform navigation. Off unless set.
 */
export const isPlatformNavEnabled = (): boolean =>
  readEnv('VITE_PLATFORM_NAV')?.toLowerCase() === 'true';

/** Keeps one trailing slash off, so paths can be appended. */
const withoutTrailingSlash = (url: string) => url.replace(/\/+$/, '');

export interface CatsPlatformNavInput {
  /** The token's `profile.role` claim. */
  tokenRoles: unknown;
  /** The token's `profile.identity_provider`. */
  identityProvider?: string;
}

/**
 * Works out the platform navigation for the signed-in user: which SRS apps they can open,
 * and each app's links (CATS Manage; Site Registry SR Approvals for site registrars).
 */
export const resolveCatsPlatformNav = ({
  tokenRoles,
  identityProvider,
}: CatsPlatformNavInput): ResolvedPlatformNav => {
  const siteBase = getSiteRegistryBaseUrl();
  const site = siteBase ? withoutTrailingSlash(siteBase) : undefined;

  return resolvePlatformNav({
    currentApp: 'cats',
    tokenRoles,
    identityProvider,
    urls: {
      cats: `${window.location.origin}/`,
      // The Site Registry tab opens SITE's Search page, its home screen (ADR 0004).
      site: site ? `${site}/search` : '#',
    },
    appBaseUrls: site ? { site } : undefined,
    roleConfig: {
      catsInternal: readEnv('VITE_INTERNAL_USER_ROLE'),
      catsManager: readEnv('VITE_CATS_CSSA_MANAGER_ROLE'),
      siteSr: readEnv('VITE_SITE_REGISTRAR_USER_ROLE'),
    },
    // Without a Site Registry URL there is nowhere to link to.
    hidden: site ? undefined : ['site', 'sr-approvals'],
  });
};
