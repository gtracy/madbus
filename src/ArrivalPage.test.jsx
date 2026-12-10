import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import ArrivalPage from './ArrivalPage';
import { BookmarkProvider } from './bookmarks';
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

describe('ArrivalPage Integration', () => {
  let mockGetArrivals;
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();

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

    mockGetArrivals = vi.fn((stopID) => {
      if (stopID === '1100') {
        return Promise.resolve([
          { routeID: '06', minutes: 4, destination: 'EAST TOWNE', arrivalTime: '12:15 PM' },
        ]);
      }
      if (stopID === '4567') {
        return Promise.resolve([
          { routeID: 'A', minutes: 3, destination: 'SUN PRAIRIE', arrivalTime: '12:10 PM' },
        ]);
      }
      return Promise.resolve([
        { routeID: '02', minutes: 9, destination: 'WEST TRANSFER', arrivalTime: '12:20 PM' },
      ]);
    });
    TransitAPI.prototype.getArrivals = mockGetArrivals;
  });

  afterEach(() => {
    vi.useRealTimers();
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  test('loads arrivals for the first bookmarked stop and switches stops via StopList', async () => {
    await act(async () => {
      render(
        <MemoryRouter>
          <BookmarkProvider>
            <ArrivalPage />
          </BookmarkProvider>
        </MemoryRouter>
      );
    });

    expect(mockGetArrivals).toHaveBeenCalledWith('2389');
    expect(screen.getByText('9')).toBeInTheDocument();
    expect(screen.getByText(/West Transfer/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /feedback/i })).toHaveAttribute(
      'href',
      'mailto:feedback@madisonbus.org?subject=MadTransit feedback'
    );
    expect(screen.getByRole('link', { name: /about/i })).toHaveAttribute('href', '/about');

    // Open StopList and select '1100'
    fireEvent.click(screen.getByText('2389'));
    await act(async () => {
      fireEvent.click(screen.getByText(/1100/));
    });

    expect(mockGetArrivals).toHaveBeenCalledWith('1100');
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText(/East Towne/)).toBeInTheDocument();
  });

  test('renders semantic landmarks, sr-only h1, RefreshTimer aria-label, and home metadata', async () => {
    await act(async () => {
      render(
        <MemoryRouter initialEntries={['/']}>
          <BookmarkProvider>
            <ArrivalPage />
          </BookmarkProvider>
        </MemoryRouter>
      );
    });

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      /MadTransit — Real-Time Madison Metro Bus Arrivals/i
    );
    expect(screen.getByRole('button', { name: /refresh bus arrivals/i })).toBeInTheDocument();

    expect(document.title).toBe('MadTransit — Real-Time Madison Metro Bus Arrivals');
    const canonical = document.head.querySelector('link[rel="canonical"]');
    expect(canonical).toHaveAttribute('href', 'https://madisonbus.org/');
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });

  test('supports /stop/:stopCode route param with stop-specific metadata and noindex robots tag', async () => {
    await act(async () => {
      render(
        <MemoryRouter initialEntries={['/stop/4567']}>
          <BookmarkProvider>
            <Routes>
              <Route path="/stop/:stopCode" element={<ArrivalPage />} />
            </Routes>
          </BookmarkProvider>
        </MemoryRouter>
      );
    });

    expect(mockGetArrivals).toHaveBeenCalledWith('4567');
    expect(screen.getByText('4567')).toBeInTheDocument();
    expect(screen.getByText('Not bookmarked')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText(/Sun Prairie/)).toBeInTheDocument();
    expect(document.title).toBe('Stop #4567 Bus Arrivals — MadTransit');
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, follow'
    );
    expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://madisonbus.org/stop/4567'
    );
  });

  test('navigates to / and updates metadata when switching stops from /stop/:stopCode', async () => {
    await act(async () => {
      render(
        <MemoryRouter initialEntries={['/stop/4567']}>
          <BookmarkProvider>
            <Routes>
              <Route path="/" element={<ArrivalPage />} />
              <Route path="/stop/:stopCode" element={<ArrivalPage />} />
            </Routes>
          </BookmarkProvider>
        </MemoryRouter>
      );
    });

    expect(document.title).toBe('Stop #4567 Bus Arrivals — MadTransit');

    // Open StopList and pick bookmarked stop 1100
    fireEvent.click(screen.getByText('4567'));
    await act(async () => {
      fireEvent.click(screen.getByText(/1100/));
    });

    expect(mockGetArrivals).toHaveBeenLastCalledWith('1100');
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(document.title).toBe('MadTransit — Real-Time Madison Metro Bus Arrivals');
    expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://madisonbus.org/'
    );
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });

  test('resets activeStopID to default bookmark when navigating from unbookmarked /stop/:stopCode back to /', async () => {
    const { Link } = await import('react-router');
    await act(async () => {
      render(
        <MemoryRouter initialEntries={['/stop/4567']}>
          <BookmarkProvider>
            <Link to="/">Go Home</Link>
            <Routes>
              <Route path="/" element={<ArrivalPage />} />
              <Route path="/stop/:stopCode" element={<ArrivalPage />} />
            </Routes>
          </BookmarkProvider>
        </MemoryRouter>
      );
    });

    expect(mockGetArrivals).toHaveBeenLastCalledWith('4567');
    expect(screen.getByText('4567')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('link', { name: 'Go Home' }));
    });

    expect(mockGetArrivals).toHaveBeenLastCalledWith('2389');
    expect(screen.getByText('2389')).toBeInTheDocument();
    expect(document.title).toBe('MadTransit — Real-Time Madison Metro Bus Arrivals');
  });

  test('re-fetches arrivals when RefreshTimer completes a refresh cycle', async () => {
    await act(async () => {
      render(
        <MemoryRouter>
          <BookmarkProvider>
            <ArrivalPage />
          </BookmarkProvider>
        </MemoryRouter>
      );
    });

    expect(mockGetArrivals).toHaveBeenCalledTimes(1);

    for (let i = 0; i < 101; i++) {
      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
    }

    expect(mockGetArrivals).toHaveBeenCalledTimes(2);
    expect(mockGetArrivals).toHaveBeenLastCalledWith('2389');
  });
});
