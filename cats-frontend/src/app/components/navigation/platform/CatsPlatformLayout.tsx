import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from 'react-oidc-context';
import {
  PlatformLayout,
  UserMenu,
  type RenderLink,
  type ResolvedPlatformNav,
} from '@bcgov/srs-platform-nav';
import '@bcgov/srs-platform-nav/style.css';
import logo from '@cats/images/logos/logo-banner.png';

/** CATS links go through React Router; it renders a real `<a href>`. */
const renderLink: RenderLink = (item, { href: _href, ...props }) => (
  <Link to={item.href} {...props} />
);

interface CatsPlatformLayoutProps {
  nav: ResolvedPlatformNav;
  children: ReactNode;
}

/**
 * CATS page frame with the shared platform navigation (SRS-1828): top bar, the SRS apps with
 * their links, the account menu, the program rail, and the page in `<main>`. Replaces the CATS
 * header and side bar while `VITE_PLATFORM_NAV` is on.
 */
const CatsPlatformLayout = ({ nav, children }: CatsPlatformLayoutProps) => {
  const auth = useAuth();
  const location = useLocation();
  const profile = auth.user?.profile;
  const name = [profile?.given_name, profile?.family_name]
    .filter(Boolean)
    .join(' ');

  // The same steps as the CATS account menu (UserAccount): remove the local user, clear stale
  // sign-in state, then end the Keycloak session. The redirect happens even if a local step fails.
  const signOut = () => {
    const idTokenHint = auth.user?.id_token;
    Promise.allSettled([auth.removeUser(), auth.clearStaleState()])
      .then(() => auth.signoutRedirect({ id_token_hint: idTokenHint }))
      .catch((error: unknown) => console.error('Sign-out failed', error));
  };

  return (
    <PlatformLayout
      currentApp={nav.currentApp}
      apps={nav.apps}
      sections={nav.sections}
      userRoles={nav.userRoles}
      programs={nav.programs}
      currentProgram={nav.currentProgram}
      activePath={location.pathname}
      renderLink={renderLink}
      logoSrc={logo}
      account={
        <UserMenu
          user={
            auth.user
              ? {
                  name: name || profile?.preferred_username || '',
                  email: profile?.email,
                }
              : null
          }
          onLogin={() =>
            auth.signinRedirect({ extraQueryParams: { kc_idp_hint: 'idir' } })
          }
          onLogout={signOut}
        />
      }
    >
      {children}
    </PlatformLayout>
  );
};

export default CatsPlatformLayout;
