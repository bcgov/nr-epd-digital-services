import {
  CatsRole,
  resolvePlatformNav,
  type NavItem,
  type ResolvedPlatformNav,
} from '@bcgov/srs-platform-nav';
import { getSiteRegistryBaseUrl } from '@cats/features/applications/application/ApplicationActionsConfig';
import { getCssaManagerRole, getInternalUserRole } from '@cats/helpers/utility';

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

/** Drops trailing slashes, so paths can be appended. */
const withoutTrailingSlash = (url: string) => {
  // A loop, not a regex: no backtracking.
  let end = url.length;
  while (end > 0 && url[end - 1] === '/') end -= 1;
  return url.slice(0, end);
};

const DASHBOARD_LINK: NavItem = {
  id: 'dashboard',
  label: 'Dashboard',
  href: '/dashboard',
  app: 'cats',
};

const STAFF_LINK: NavItem = {
  id: 'staff',
  label: 'Staff',
  href: '/staff',
  app: 'cats',
  requiredRoles: [CatsRole.MANAGER],
};

/**
 * Adds the CATS pages the package has no link for: Dashboard before the CATS links and Staff
 * after them. The package counts `/staff` as a Manage page; here it has its own link.
 */
const withCatsLinks = (sections: NavItem[]): NavItem[] => [
  ...sections.filter((item) => item.app !== 'cats'),
  DASHBOARD_LINK,
  ...sections
    .filter((item) => item.app === 'cats')
    .map((item) => ({
      ...item,
      activeFor: item.activeFor?.filter((path) => path !== STAFF_LINK.href),
    })),
  STAFF_LINK,
];

export interface CatsPlatformNavInput {
  /** The token's `profile.role` claim. */
  tokenRoles: unknown;
  /** The token's `profile.identity_provider`. */
  identityProvider?: string;
}

/**
 * Works out the platform navigation for the signed-in user: which SRS apps they can open,
 * and each app's links (CATS Dashboard, Manage and, for managers, Staff; Site Registry SR
 * Approvals for site registrars). The header filters the links by `requiredRoles`.
 */
export const resolveCatsPlatformNav = ({
  tokenRoles,
  identityProvider,
}: CatsPlatformNavInput): ResolvedPlatformNav => {
  const siteBase = getSiteRegistryBaseUrl();
  const site = siteBase ? withoutTrailingSlash(siteBase) : undefined;

  const nav = resolvePlatformNav({
    currentApp: 'cats',
    tokenRoles,
    identityProvider,
    urls: {
      // `/` is the People search in CATS, so link to the applications list itself.
      cats: `${window.location.origin}/applications`,
      // The Site Registry tab opens SITE's Search page, its home screen (ADR 0004).
      site: site ? `${site}/search` : '#',
    },
    appBaseUrls: site ? { site } : undefined,
    roleConfig: {
      // The same role names as the rest of CATS, so both agree on who is staff.
      catsInternal: getInternalUserRole(),
      catsManager: getCssaManagerRole(),
      siteSr: readEnv('VITE_SITE_REGISTRAR_USER_ROLE'),
    },
    // Without a Site Registry URL there is nowhere to link to.
    hidden: site ? undefined : ['site', 'sr-approvals'],
  });

  return { ...nav, sections: withCatsLinks(nav.sections) };
};
