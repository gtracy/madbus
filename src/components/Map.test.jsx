import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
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

let latestOnCameraChanged;

vi.mock('@vis.gl/react-google-maps', () => ({
  APIProvider: ({ children }) => <div data-testid="api-provider">{children}</div>,
  Map: ({ children, defaultCenter, onCameraChanged }) => {
    latestOnCameraChanged = onCameraChanged;
    return (
      <div data-testid="google-map" data-center={JSON.stringify(defaultCenter)}>
        {children}
      </div>
    );
  },
  AdvancedMarker: ({ children, onClick, position, title }) => (
    <button
      type="button"
      data-testid="map-marker"
      data-position={JSON.stringify(position)}
      title={title}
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

function renderMap() {
  return render(
    <MemoryRouter>
      <BookmarkProvider>
        <MapComponent />
      </BookmarkProvider>
    </MemoryRouter>
  );
}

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
    latestOnCameraChanged = undefined;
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

  test('loads stops once and distinguishes bookmarked vs non-bookmarked markers with descriptive alt and title', async () => {
    await act(async () => {
      renderMap();
    });

    expect(mockGetStops).toHaveBeenCalledTimes(1);

    const bookmarkedImg = screen.getByAltText('Monroe at Leonard (Stop 2389)');
    const regularImg = screen.getByAltText('State at Gorham (Stop 5555)');

    expect(bookmarkedImg).toHaveAttribute('src', '/img/red-outline.png');
    expect(bookmarkedImg).toHaveAttribute('title', 'Monroe at Leonard — Stop #2389');
    expect(regularImg).toHaveAttribute('src', '/img/black-outline.png');
    expect(regularImg).toHaveAttribute('title', 'State at Gorham — Stop #5555');
  });

  test('updates map center and renders user location dot when geolocation succeeds', async () => {
    navigator.geolocation.getCurrentPosition.mockImplementation((success) => {
      success({ coords: { latitude: 43.08, longitude: -89.40 } });
    });

    await act(async () => {
      renderMap();
    });

    expect(screen.getByAltText('Blue dot')).toBeInTheDocument();
    const map = screen.getByTestId('google-map');
    expect(map.getAttribute('data-center')).toContain('43.08');
  });

  test('opens InfoWindow on marker click with arrival link and adds/removes bookmark in localStorage', async () => {
    await act(async () => {
      renderMap();
    });

    const markers = screen.getAllByTestId('map-marker');
    // Click unbookmarked stop '5555'
    fireEvent.click(markers[1]);

    expect(screen.getByTestId('info-window')).toBeInTheDocument();
    expect(screen.getByText('State at Gorham')).toBeInTheDocument();
    expect(screen.getByText('Stop #5555')).toBeInTheDocument();

    const arrivalsLink = screen.getByRole('link', { name: 'View arrivals' });
    expect(arrivalsLink).toHaveAttribute('href', '/stop/5555');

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

  test('filters markers by viewport bounds while keeping bookmarked and selected markers visible', async () => {
    const farStop = {
      stopID: '9999',
      stop_code: '9999',
      intersection: 'East Towne at Zeier',
      direction: 'Northbound',
      lat: '43.1280',
      lon: '-89.3050',
    };
    mockGetStops.mockResolvedValue([...sampleStops, farStop]);

    await act(async () => {
      renderMap();
    });

    // Initially, farStop is outside the default bounding box around MADISON_MAP_CENTER
    expect(screen.getByAltText('Monroe at Leonard (Stop 2389)')).toBeInTheDocument();
    expect(screen.getByAltText('State at Gorham (Stop 5555)')).toBeInTheDocument();
    expect(screen.queryByAltText('East Towne at Zeier (Stop 9999)')).not.toBeInTheDocument();

    // Select stop 5555 so it becomes selectedMarker
    fireEvent.click(screen.getByAltText('State at Gorham (Stop 5555)').closest('button'));
    expect(screen.getByTestId('info-window')).toBeInTheDocument();

    // Pan/zoom viewport to East Towne (excludes 2389 and 5555, includes 9999)
    await act(async () => {
      latestOnCameraChanged({
        detail: {
          bounds: {
            north: 43.14,
            south: 43.11,
            east: -89.29,
            west: -89.32,
          },
        },
      });
    });

    // 9999 is now in bounds, 2389 stays visible because it is bookmarked, 5555 stays visible because it is selected
    expect(screen.getByAltText('East Towne at Zeier (Stop 9999)')).toBeInTheDocument();
    expect(screen.getByAltText('Monroe at Leonard (Stop 2389)')).toBeInTheDocument();
    expect(screen.getByAltText('State at Gorham (Stop 5555)')).toBeInTheDocument();

    // Closing InfoWindow clears selectedMarker, so out-of-bounds unbookmarked 5555 is no longer rendered
    fireEvent.click(screen.getByText('Close InfoWindow'));
    expect(screen.queryByAltText('State at Gorham (Stop 5555)')).not.toBeInTheDocument();
    expect(screen.getByAltText('Monroe at Leonard (Stop 2389)')).toBeInTheDocument();
    expect(screen.getByAltText('East Towne at Zeier (Stop 9999)')).toBeInTheDocument();
  });

  test('logs error when getStops rejects', async () => {
    mockGetStops.mockRejectedValue(new Error('Failed to load'));

    await act(async () => {
      renderMap();
    });

    expect(console.log).toHaveBeenCalledWith('ERROR: unable to load stop data');
  });
});
