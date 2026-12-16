import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import NavigationPills from './NavigationPills';

const LocationProbe = () => {
  const location = useLocation();
  return (
    <div>
      <output data-testid="pathname">{location.pathname}</output>
      <output data-testid="state">{JSON.stringify(location.state)}</output>
    </div>
  );
};

describe('NavigationPills', () => {
  it('preserves location.state across default tab redirect and pill clicks', async () => {
    const routerState = {
      from: 'Applications',
      applicationsListSearch: '?applicationType=5&page=1',
    };

    render(
      <MemoryRouter
        initialEntries={[{ pathname: '/applications/42', state: routerState }]}
      >
        <Routes>
          <Route
            path="/applications/:id/*"
            element={
              <>
                <NavigationPills />
                <LocationProbe />
              </>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('pathname')).toHaveTextContent(
        '/applications/42/application',
      );
    });

    expect(
      JSON.parse(screen.getByTestId('state').textContent ?? 'null'),
    ).toEqual(routerState);

    fireEvent.click(screen.getByRole('button', { name: 'Notes' }));

    await waitFor(() => {
      expect(screen.getByTestId('pathname')).toHaveTextContent(
        '/applications/42/notes',
      );
    });

    expect(
      JSON.parse(screen.getByTestId('state').textContent ?? 'null'),
    ).toEqual(routerState);
  });
});
