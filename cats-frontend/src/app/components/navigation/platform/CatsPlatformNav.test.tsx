import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { Provider } from 'react-redux';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import App from '../../../../App';
import { store } from '../../../Store';

const CATS_INTERNAL = 'cats-internal-user';
const CATS_MANAGER = 'cats-cssa-manager';
const SITE_REGISTRAR = 'site-registrar';

const auth = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));

vi.mock('react-oidc-context', () => ({
  useAuth: () => auth.current,
  hasAuthParams: () => false,
}));

function signIn(roles: string[]) {
  auth.current = {
    isAuthenticated: true,
    isLoading: false,
    activeNavigator: undefined,
    error: undefined,
    user: {
      profile: {
        given_name: 'Jane',
        family_name: 'Doe',
        email: 'jane.doe@example.com',
        identity_provider: 'idir',
        role: roles,
      },
      id_token: 'id-token',
    },
    signinRedirect: vi.fn(),
    signoutRedirect: vi.fn(),
    removeUser: vi.fn(),
    clearStaleState: vi.fn(),
  };
}

function renderApp(path = '/people') {
  const router = createMemoryRouter(
    [{ element: <App />, children: [{ path: '*', element: <h2>Page</h2> }] }],
    { initialEntries: [path] },
  );
  return render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>,
  );
}

const appsNav = () => screen.getByRole('navigation', { name: 'Applications' });
const linkLabels = () =>
  within(appsNav())
    .getAllByRole('link')
    .map((link) => link.textContent);

describe('platform navigation (SRS-1828)', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_PLATFORM_NAV', 'true');
    vi.stubEnv('VITE_INTERNAL_USER_ROLE', CATS_INTERNAL);
    vi.stubEnv('VITE_CATS_CSSA_MANAGER_ROLE', CATS_MANAGER);
    vi.stubEnv('VITE_SITE_REGISTRAR_USER_ROLE', SITE_REGISTRAR);
    vi.stubEnv('VITE_SITE_REGISTRY_URL', 'https://site.example/');
    signIn([CATS_INTERNAL]);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('replaces the CATS header and side bar for CATS staff', () => {
    const { container } = renderApp();
    expect(
      screen.getByRole('link', { name: /Environmental Protection Platform/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'CATS' })).toBeNull();
    expect(container.querySelector('.sidebar-container')).toBeNull();
    expect(screen.getByRole('main')).toHaveTextContent('Page');
  });

  it('shows the program rail: SRS current, the other programs muted', () => {
    renderApp();
    const rail = screen.getByRole('navigation', { name: 'Programs' });
    const srs = within(rail).getByRole('link', {
      name: 'Site Remediation Services',
    });
    expect(srs).toHaveAttribute(
      'href',
      `${window.location.origin}/applications`,
    );
    expect(srs).toHaveAttribute('aria-current', 'true');
    expect(within(rail).getAllByRole('link')).toHaveLength(1);
    ['IPM', 'ORI', 'HAZ'].forEach((program) =>
      expect(
        within(rail).getByText(`${program} (not available yet)`),
      ).toBeInTheDocument(),
    );
  });

  it('shows Applications with Manage, current on the people and person pages', () => {
    const { unmount } = renderApp('/people');
    expect(linkLabels()).toEqual([
      'Applications',
      'Dashboard',
      'Manage',
      'Billing',
      'My Work',
    ]);
    const manage = within(appsNav()).getByRole('link', { name: 'Manage' });
    expect(manage).toHaveAttribute('href', '/people');
    expect(manage).toHaveAttribute('aria-current', 'page');
    unmount();

    renderApp('/person/42');
    expect(
      within(appsNav()).getByRole('link', { name: 'Manage' }),
    ).toHaveAttribute('aria-current', 'page');
  });

  it('opens the applications list from the Applications tab', () => {
    renderApp();
    expect(
      within(appsNav()).getByRole('link', { name: 'Applications' }),
    ).toHaveAttribute('href', `${window.location.origin}/applications`);
  });

  it('links to the Dashboard and marks it current there', () => {
    renderApp('/dashboard');
    const dashboard = within(appsNav()).getByRole('link', {
      name: 'Dashboard',
    });
    expect(dashboard).toHaveAttribute('href', '/dashboard');
    expect(dashboard).toHaveAttribute('aria-current', 'page');
  });

  it('links managers to Staff, current instead of Manage on the staff page', () => {
    signIn([CATS_INTERNAL, CATS_MANAGER]);
    renderApp('/staff');
    const staff = within(appsNav()).getByRole('link', { name: 'Staff' });
    expect(staff).toHaveAttribute('href', '/staff');
    expect(staff).toHaveAttribute('aria-current', 'page');
    expect(
      within(appsNav()).getByRole('link', { name: 'Manage' }),
    ).not.toHaveAttribute('aria-current');
  });

  it('uses the same staff role as the rest of CATS, not the runtime config', () => {
    vi.stubEnv('VITE_INTERNAL_USER_ROLE', '');
    vi.stubGlobal('_env_', { VITE_INTERNAL_USER_ROLE: 'site-internal-user' });
    signIn(['cats-internal-user']);
    renderApp();
    expect(appsNav()).toBeInTheDocument();
  });

  it('links site registrars to Site Registry and SR Approvals in SITE', () => {
    signIn([CATS_INTERNAL, SITE_REGISTRAR]);
    renderApp();
    expect(linkLabels()).toEqual([
      'Site Registry',
      'SR Approvals',
      'Applications',
      'Dashboard',
      'Manage',
      'Billing',
      'My Work',
    ]);
    expect(
      within(appsNav()).getByRole('link', { name: 'Site Registry' }),
    ).toHaveAttribute('href', 'https://site.example/search');
    expect(
      within(appsNav()).getByRole('link', { name: 'SR Approvals' }),
    ).toHaveAttribute('href', 'https://site.example/review');
  });

  it('leaves out Site Registry when its URL is not configured', () => {
    vi.stubEnv('VITE_SITE_REGISTRY_URL', '');
    signIn([CATS_INTERNAL, SITE_REGISTRAR]);
    renderApp();
    expect(linkLabels()).toEqual([
      'Applications',
      'Dashboard',
      'Manage',
      'Billing',
      'My Work',
    ]);
  });

  it('shows the signed-in user in the account menu', () => {
    renderApp();
    expect(
      screen.getByRole('button', { name: 'Account: Jane Doe' }),
    ).toBeInTheDocument();
  });

  const logOut = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Account: Jane Doe' }));
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
  };

  it('logs out: removes the user, clears stale state, then ends the Keycloak session', async () => {
    renderApp();
    logOut();
    expect(auth.current.removeUser).toHaveBeenCalledTimes(1);
    expect(auth.current.clearStaleState).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(auth.current.signoutRedirect).toHaveBeenCalledWith({
        id_token_hint: 'id-token',
      }),
    );
  });

  it('still ends the Keycloak session when the local user cannot be removed', async () => {
    renderApp();
    (auth.current.removeUser as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Error('storage unavailable'),
    );
    logOut();
    await waitFor(() =>
      expect(auth.current.signoutRedirect).toHaveBeenCalledTimes(1),
    );
  });

  it('keeps the CATS header and side bar when the flag is off', () => {
    vi.stubEnv('VITE_PLATFORM_NAV', 'false');
    const { container } = renderApp();
    expect(
      screen.queryByRole('navigation', { name: 'Applications' }),
    ).toBeNull();
    expect(screen.getByRole('heading', { name: 'CATS' })).toBeInTheDocument();
    expect(container.querySelector('.sidebar-container')).not.toBeNull();
  });

  it('keeps the CATS header for users without the CATS role', () => {
    signIn([]);
    renderApp();
    expect(
      screen.queryByRole('navigation', { name: 'Applications' }),
    ).toBeNull();
    expect(screen.getByRole('heading', { name: 'CATS' })).toBeInTheDocument();
  });
});
