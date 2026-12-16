export type ApplicationDetailsLocationState = {
  from?: string;
  applicationsListSearch?: string;
};

export const buildApplicationBackLocation = (
  fromScreen: string,
  listSearch?: string | null,
): { pathname: string; search: string } => {
  const pathname = `/${fromScreen.replace(/\s+/g, '').toLowerCase()}`;

  if (pathname !== '/applications' || typeof listSearch !== 'string') {
    return { pathname, search: '' };
  }

  const trimmed = listSearch.trim();
  if (!trimmed || trimmed === '?') {
    return { pathname, search: '' };
  }

  const search = trimmed.startsWith('?') ? trimmed : `?${trimmed}`;
  return { pathname, search };
};
