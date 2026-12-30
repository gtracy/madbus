import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import MadTransit from './MadTransit';
import TransitAPI from './transit-api';

vi.mock('./transit-api');

vi.mock('react-ga4', () => ({
  default: {
    initialize: vi.fn(),
    event: vi.fn(),
  },
  initialize: vi.fn(),
  event: vi.fn(),
}));

vi.mock('@vis.gl/react-google-maps', () => ({
  APIProvider: ({ children }) => <div>{children}</div>,
  Map: ({ children }) => <div data-testid="google-map">{children}</div>,
  AdvancedMarker: ({ children, onClick }) => (
    <button type="button" data-testid="map-marker" onClick={onClick}>
      {children}
    </button>
  ),
  InfoWindow: ({ children, onCloseClick }) => (
    <div data-testid="info-window">
      <button type="button" onClick={onCloseClick}>Close</button>
      {children}
    </div>
  ),
}));

describe('MadTransit App Verification Flows', () => {
  const originalMatchMedia = window.matchMedia;
  const originalGeolocation = navigator.geolocation;

  beforeEach(() => {
    localStorage.clear();
    // Returning user: bypass the first-time landing page on `/`.
    localStorage.setItem('madbus_onboarded', 'true');
    window.history.pushState({}, '', '/');

    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: vi.fn() },
    });

    TransitAPI.prototype.getArrivals = vi.fn().mockResolvedValue([
      { routeID: '02', minutes: 5, destination: 'WEST TRANSFER', arrivalTime: '12:05 PM' },
    ]);
    TransitAPI.prototype.getStops = vi.fn().mockResolvedValue([
      {
        stopID: '7777',
        stop_code: '7777',
        intersection: 'University at Park',
        direction: 'Eastbound',
        lat: '43.0734',
        lon: '-89.4014',
      },
    ]);
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: originalGeolocation,
    });
    vi.restoreAllMocks();
  });

  test('navigates from ArrivalPage to MapPage, adds a bookmark, and returns with persisted bookmark', async () => {
    await act(async () => {
      render(<MadTransit />);
    });

    // Starts on ArrivalPage with default stop '2389'
    expect(screen.getByText('2389')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();

    // Open StopList and click Add to navigate to /map
    fireEvent.click(screen.getByText('2389'));
    await act(async () => {
      fireEvent.click(screen.getByText('Add'));
    });

    expect(window.location.pathname).toBe('/map/');
    const markers = await screen.findAllByTestId('map-marker');
    expect(markers).toHaveLength(1);

    // Select stop 7777 and bookmark it
    fireEvent.click(markers[0]);
    expect(screen.getByText('University at Park')).toBeInTheDocument();
    fireEvent.click(screen.getByText('add'));

    // Navigate back to ArrivalPage
    const backButton = screen.getByTestId('ArrowBackIosNewIcon').closest('a, button');
    await act(async () => {
      fireEvent.click(backButton);
    });

    expect(window.location.pathname).toBe('/');

    // Verify new bookmark appears in StopList dropdown and persists in localStorage
    fireEvent.click(screen.getByText('2389'));
    expect(screen.getByText(/7777/)).toBeInTheDocument();
    const stored = JSON.parse(localStorage.getItem('bookmarks'));
    expect(stored.some((b) => b.stop_code === '7777')).toBe(true);
  });

  test('renders ArrivalPage for /stop/:stopCode with requested stop', async () => {
    window.history.pushState({}, '', '/stop/1100');

    await act(async () => {
      render(<MadTransit />);
    });

    expect(TransitAPI.prototype.getArrivals).toHaveBeenCalledWith('1100');
    expect(document.title).toBe('Stop #1100 Bus Arrivals — MadTransit');
  });

  test('renders lazy AboutPage at /about', async () => {
    window.history.pushState({}, '', '/about');

    await act(async () => {
      render(<MadTransit />);
    });

    expect(await screen.findByRole('heading', { level: 1, name: /about madtransit/i })).toBeInTheDocument();
  });

  test('renders NotFoundPage for unknown routes', async () => {
    window.history.pushState({}, '', '/non-existent-route');

    await act(async () => {
      render(<MadTransit />);
    });

    expect(screen.getByRole('heading', { level: 1, name: /page not found/i })).toBeInTheDocument();
  });
});
