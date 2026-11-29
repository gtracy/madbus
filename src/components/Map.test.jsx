import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import MapComponent from './Map';
import { BookmarkProvider } from '../bookmarks';
import TransitAPI from '../transit-api';

vi.mock('../transit-api');

vi.mock('react-ga4', () => ({
  default: {
    initialize: vi.fn(),
    event: vi.fn(),
  },
  initialize: vi.fn(),
  event: vi.fn(),
}));

vi.mock('@vis.gl/react-google-maps', () => ({
  APIProvider: ({ children }) => <div data-testid="api-provider">{children}</div>,
  Map: ({ children, defaultCenter }) => (
    <div data-testid="google-map" data-center={JSON.stringify(defaultCenter)}>
      {children}
    </div>
  ),
  AdvancedMarker: ({ children, onClick, position }) => (
    <button
      type="button"
      data-testid="map-marker"
      data-position={JSON.stringify(position)}
      onClick={onClick}
    >
      {children}
    </button>
  ),
  InfoWindow: ({ children, onCloseClick }) => (
    <div data-testid="info-window">
      <button type="button" onClick={onCloseClick}>Close InfoWindow</button>
      {children}
    </div>
  ),
}));

describe('MapComponent', () => {
  let mockGetStops;
  const originalGeolocation = navigator.geolocation;

  const sampleStops = [
    {
      stopID: '2389',
      stop_code: '2389',
      intersection: 'Monroe at Leonard',
      direction: 'Eastbound',
      lat: '43.0630',
      lon: '-89.4230',
    },
    {
      stopID: '5555',
      stop_code: '5555',
      intersection: 'State at Gorham',
      direction: 'Westbound',
      lat: '43.0748',
      lon: '-89.3935',
    },
  ];

  beforeEach(() => {
    localStorage.clear();
    mockGetStops = vi.fn().mockResolvedValue(sampleStops);
    TransitAPI.prototype.getStops = mockGetStops;
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn(),
      },
    });
  });

  afterEach(() => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: originalGeolocation,
    });
    vi.restoreAllMocks();
  });

  test('loads stops once and distinguishes bookmarked vs non-bookmarked markers', async () => {
    await act(async () => {
      render(
        <BookmarkProvider>
          <MapComponent />
        </BookmarkProvider>
      );
    });

    expect(mockGetStops).toHaveBeenCalledTimes(1);
    const images = screen.getAllByAltText('Stop Marker');
    expect(images).toHaveLength(2);
    expect(images[0]).toHaveAttribute('src', '/img/red-outline.png');
    expect(images[1]).toHaveAttribute('src', '/img/black-outline.png');
  });

  test('updates map center and renders user location dot when geolocation succeeds', async () => {
    navigator.geolocation.getCurrentPosition.mockImplementation((success) => {
      success({ coords: { latitude: 43.08, longitude: -89.40 } });
    });

    await act(async () => {
      render(
        <BookmarkProvider>
          <MapComponent />
        </BookmarkProvider>
      );
    });

    expect(screen.getByAltText('Blue dot')).toBeInTheDocument();
    const map = screen.getByTestId('google-map');
    expect(map.getAttribute('data-center')).toContain('43.08');
  });

  test('opens InfoWindow on marker click and adds/removes bookmark in localStorage', async () => {
    await act(async () => {
      render(
        <BookmarkProvider>
          <MapComponent />
        </BookmarkProvider>
      );
    });

    const markers = screen.getAllByTestId('map-marker');
    // Click unbookmarked stop '5555'
    fireEvent.click(markers[1]);

    expect(screen.getByTestId('info-window')).toBeInTheDocument();
    expect(screen.getByText('State at Gorham')).toBeInTheDocument();
    expect(screen.getByText('Stop #5555')).toBeInTheDocument();

    // Add bookmark
    fireEvent.click(screen.getByText('add'));
    let stored = JSON.parse(localStorage.getItem('bookmarks'));
    expect(stored.some((b) => b.stop_code === '5555')).toBe(true);
    expect(screen.getByText('remove')).toBeInTheDocument();

    // Remove bookmark
    fireEvent.click(screen.getByText('remove'));
    stored = JSON.parse(localStorage.getItem('bookmarks'));
    expect(stored.some((b) => b.stop_code === '5555')).toBe(false);
    expect(screen.getByText('add')).toBeInTheDocument();

    // Close InfoWindow
    fireEvent.click(screen.getByText('Close InfoWindow'));
    expect(screen.queryByTestId('info-window')).not.toBeInTheDocument();
  });

  test('logs error when getStops rejects', async () => {
    mockGetStops.mockRejectedValue(new Error('Failed to load'));

    await act(async () => {
      render(
        <BookmarkProvider>
          <MapComponent />
        </BookmarkProvider>
      );
    });

    expect(console.log).toHaveBeenCalledWith('ERROR: unable to load stop data');
  });
});
