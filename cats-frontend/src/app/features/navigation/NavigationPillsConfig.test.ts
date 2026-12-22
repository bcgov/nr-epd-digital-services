import { describe, it, expect } from 'vitest';
import {
  canAccessTimesheetsTab,
  getApplicationNavigationItems,
  isSdsAppType,
  navigationItems,
} from './NavigationPillsConfig';

describe('isSdsAppType', () => {
  it('recognises the SDS abbreviation', () => {
    expect(isSdsAppType({ abbrev: 'SDS' })).toBe(true);
  });

  it('recognises the Site Disclosure Statement description', () => {
    expect(
      isSdsAppType({ abbrev: null, description: 'Site Disclosure Statement' }),
    ).toBe(true);
  });

  it('rejects other application types', () => {
    expect(
      isSdsAppType({ abbrev: 'CSR', description: 'Contaminated Site Request' }),
    ).toBe(false);
    expect(
      isSdsAppType({ abbrev: 'IR', description: 'Site Information Request' }),
    ).toBe(false);
    expect(isSdsAppType(null)).toBe(false);
  });
});

describe('getApplicationNavigationItems', () => {
  const paths = (
    appType: Parameters<typeof getApplicationNavigationItems>[0],
  ) => getApplicationNavigationItems(appType).map((item) => item.path);

  it('shows the Timesheets tab for SIR applications, after Participants', () => {
    expect(paths({ abbrev: 'IR' })).toEqual([
      'application',
      'participants',
      'timesheets',
      'invoices',
      'notes',
      'associated-files',
    ]);
  });

  it('shows every tab for CSSA applications', () => {
    expect(paths({ abbrev: 'CSR' })).toEqual(
      navigationItems.map((item) => item.path),
    );
  });

  it('hides the Timesheets tab for other application types', () => {
    expect(paths({ abbrev: 'SDS' })).not.toContain('timesheets');
  });
});

describe('canAccessTimesheetsTab', () => {
  it('allows CSSA and SIR applications', () => {
    expect(canAccessTimesheetsTab({ abbrev: 'CSR' })).toBe(true);
    expect(canAccessTimesheetsTab({ abbrev: 'IR' })).toBe(true);
    expect(
      canAccessTimesheetsTab({ description: 'Site Information Request' }),
    ).toBe(true);
  });

  it('rejects other application types and a missing type', () => {
    expect(canAccessTimesheetsTab({ abbrev: 'SDS' })).toBe(false);
    expect(canAccessTimesheetsTab(null)).toBe(false);
  });
});
