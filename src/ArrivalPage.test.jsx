import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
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

    // Open StopList and select '1100'
    fireEvent.click(screen.getByText('2389'));
    await act(async () => {
      fireEvent.click(screen.getByText(/1100/));
    });

    expect(mockGetArrivals).toHaveBeenCalledWith('1100');
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText(/East Towne/)).toBeInTheDocument();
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
