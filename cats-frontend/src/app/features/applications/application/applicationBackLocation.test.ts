import { describe, expect, it } from 'vitest';
import { buildApplicationBackLocation } from './applicationBackLocation';

describe('buildApplicationBackLocation', () => {
  it('preserves list query parameters when returning to Applications', () => {
    const query =
      '?applicationType=5&page=1&search=harbour&sortBy=LastUpdated&sortByDir=Descending';

    expect(buildApplicationBackLocation('Applications', query)).toEqual({
      pathname: '/applications',
      search: query,
    });
  });

  it('normalizes a query string without a leading question mark', () => {
    expect(
      buildApplicationBackLocation('Applications', 'applicationType=5&page=1'),
    ).toEqual({
      pathname: '/applications',
      search: '?applicationType=5&page=1',
    });
  });

  it('returns an empty search when no query is present', () => {
    expect(buildApplicationBackLocation('Applications', '')).toEqual({
      pathname: '/applications',
      search: '',
    });
    expect(buildApplicationBackLocation('Applications', '?')).toEqual({
      pathname: '/applications',
      search: '',
    });
    expect(buildApplicationBackLocation('Applications', undefined)).toEqual({
      pathname: '/applications',
      search: '',
    });
    expect(buildApplicationBackLocation('Applications', null)).toEqual({
      pathname: '/applications',
      search: '',
    });
  });

  it('does not append the applications query when returning to Dashboard or other screens', () => {
    expect(
      buildApplicationBackLocation('Dashboard', '?applicationType=5&page=1'),
    ).toEqual({
      pathname: '/dashboard',
      search: '',
    });
    expect(
      buildApplicationBackLocation('Manage People', '?applicationType=5'),
    ).toEqual({
      pathname: '/managepeople',
      search: '',
    });
  });
});
