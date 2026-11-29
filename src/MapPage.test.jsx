import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import MapPage from './MapPage';

vi.mock('./components/Map', () => ({
  default: () => <div data-testid="mock-map-component">Map Component</div>,
}));

vi.mock('react-ga4', () => ({
  default: {
    initialize: vi.fn(),
    event: vi.fn(),
  },
  initialize: vi.fn(),
  event: vi.fn(),
}));

const mockNavigate = vi.fn();
vi.mock('react-router', async () => {
  const actual = await vi.importActual('react-router');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('MapPage', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
  });

  test('renders MapComponent and navigates back to "/" when back button is clicked', () => {
    render(
      <MemoryRouter>
        <MapPage />
      </MemoryRouter>
    );

    expect(screen.getByTestId('mock-map-component')).toBeInTheDocument();

    const backButton = screen.getByRole('button');
    fireEvent.click(backButton);

    expect(mockNavigate).toHaveBeenCalledWith('/');
  });
});
