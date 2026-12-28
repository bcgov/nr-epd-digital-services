import { expect, afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import * as matchers from '@testing-library/jest-dom/matchers';

expect.extend(matchers);

// Newer Node versions define their own global localStorage, which is undefined
// unless Node is started with --localstorage-file. Vitest keeps it instead of
// jsdom's, so put jsdom's storage back.
const { jsdom } = globalThis as any;
if (jsdom) {
  for (const key of ['localStorage', 'sessionStorage'] as const) {
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value: jsdom.window[key],
    });
  }
}

afterEach(() => {
  cleanup();
});

vi.mock('react-oidc-context', () => ({
  useAuth: () => ({
    user: {
      profile: {
        given_name: 'John',
        family_name: 'Doe',
        preferred_username: 'johndoe',
      },
      id_token: 'mock-id-token',
    },
    signinRedirect: vi.fn(),
  }),
  hasAuthParams: vi.fn(),
}));

vi.mock('./useAu');
