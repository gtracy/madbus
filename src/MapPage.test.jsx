import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import ReactGA from 'react-ga4';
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

describe('MapPage', () => {
  beforeEach(() => {
    ReactGA.event.mockClear();
  });

  test('renders semantic landmarks, heading, metadata, and MapComponent', () => {
    render(
      <MemoryRouter initialEntries={['/map']}>
        <MapPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Madison Metro Bus Stop Map' })
    ).toBeInTheDocument();
    expect(screen.getByTestId('mock-map-component')).toBeInTheDocument();

    expect(document.title).toBe('Madison Metro Bus Stop Map — MadTransit');
    const description = document.querySelector('meta[name="description"]');
    expect(description).toHaveAttribute(
      'content',
      'Explore all 1,684 Madison Metro Transit bus stops on an interactive map and bookmark your daily stops in MadTransit.'
    );
    const canonical = document.querySelector('link[rel="canonical"]');
    expect(canonical).toHaveAttribute('href', 'https://madisonbus.org/map/');
  });

  test('renders accessible back link to "/" and tracks click event', () => {
    render(
      <MemoryRouter initialEntries={['/map']}>
        <Routes>
          <Route path="/" element={<div data-testid="home-page">Home</div>} />
          <Route path="/map" element={<MapPage />} />
        </Routes>
      </MemoryRouter>
    );

    const backLink = screen.getByRole('link', { name: 'Back to bus arrivals' });
    expect(backLink).toHaveAttribute('href', '/');

    fireEvent.click(backLink);

    expect(ReactGA.event).toHaveBeenCalledWith({
      category: 'button click',
      action: 'map page exit',
    });
    expect(screen.getByTestId('home-page')).toBeInTheDocument();
  });
});
