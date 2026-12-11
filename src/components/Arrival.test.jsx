import React from 'react';
import { render, screen, act } from '@testing-library/react';
import Arrival from './Arrival';
import TransitAPI from '../transit-api';

// Mock the TransitAPI module
vi.mock('../transit-api');

describe('Arrival Component', () => {
  let mockGetArrivals;

  beforeEach(() => {
    mockGetArrivals = vi.fn();
    TransitAPI.prototype.getArrivals = mockGetArrivals;
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('displays loading progress indicator initially', async () => {
    let resolvePromise;
    const promise = new Promise((resolve) => {
      resolvePromise = resolve;
    });
    mockGetArrivals.mockReturnValue(promise);

    render(<Arrival activeStopID="0200" refresh={false} />);

    expect(screen.getByRole('progressbar')).toBeInTheDocument();

    await act(async () => {
      resolvePromise([]);
    });
  });

  test('renders countdown and upcoming arrivals table successfully', async () => {
    const mockData = [
      { routeID: '02', minutes: 8, destination: 'WEST TRANSFER VIA SHERMAN', arrivalTime: '12:34 PM' },
      { routeID: '08', minutes: 12, destination: 'SPRING HARBOR', arrivalTime: '12:38 PM' }
    ];
    mockGetArrivals.mockResolvedValue(mockData);

    await act(async () => {
      render(<Arrival activeStopID="0200" refresh={false} />);
    });

    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    // Check Countdown displays the first route and is not an h1
    expect(screen.getByText(/Route/)).toBeInTheDocument();
    expect(screen.getByText(/02/)).toBeInTheDocument();
    expect(screen.getByText(/West Transfer/)).toBeInTheDocument();
    const countdown = screen.getByText('8');
    expect(countdown).toBeInTheDocument();
    expect(countdown.tagName).toBe('P');
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(screen.getByText('minutes')).toBeInTheDocument();

    // Check Upcoming Arrivals table has accessible label and displays the second route
    expect(screen.getByRole('table', { name: /upcoming bus arrivals/i })).toBeInTheDocument();
    expect(screen.getByText(/08/)).toBeInTheDocument();
    expect(screen.getByText(/Spring Harbor/)).toBeInTheDocument();
    expect(screen.getByText(/12/)).toBeInTheDocument();
  });

  test('renders "no routes coming" if there are no arrivals', async () => {
    mockGetArrivals.mockResolvedValue([]);

    await act(async () => {
      render(<Arrival activeStopID="0200" refresh={false} />);
    });

    expect(screen.getByText('no routes coming at this stop currently')).toBeInTheDocument();
  });

  test('renders "here!" when first arrival is 0 minutes away and singular "minute" for 1 minute', async () => {
    mockGetArrivals.mockResolvedValue([
      { routeID: '02', minutes: 0, destination: 'CAPITOL SQUARE', arrivalTime: '12:00 PM' }
    ]);

    let rerender;
    await act(async () => {
      ({ rerender } = render(<Arrival activeStopID="0200" refresh={false} />));
    });

    expect(screen.getByText('here!')).toBeInTheDocument();
    expect(screen.queryByText('minutes')).not.toBeInTheDocument();
    expect(screen.queryByText('minute')).not.toBeInTheDocument();

    mockGetArrivals.mockResolvedValue([
      { routeID: '02', minutes: 1, destination: 'CAPITOL SQUARE', arrivalTime: '12:01 PM' }
    ]);

    await act(async () => {
      rerender(<Arrival activeStopID="0200" refresh={true} />);
    });

    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('minute')).toBeInTheDocument();
  });

  test('renders arrivalTime when upcoming arrival is over 45 minutes and truncates at 20 arrivals', async () => {
    const routes = Array.from({ length: 21 }, (_, idx) => ({
      routeID: idx === 20 ? '99' : String(idx + 1).padStart(2, '0'),
      minutes: idx === 1 ? 50 : idx + 2,
      destination: 'WEST TRANSFER',
      arrivalTime: '1:30 PM'
    }));
    mockGetArrivals.mockResolvedValue(routes);

    await act(async () => {
      render(<Arrival activeStopID="0200" refresh={false} />);
    });

    expect(screen.getByText('1:30 PM')).toBeInTheDocument();
    expect(screen.getByText('... more coming ...')).toBeInTheDocument();
    expect(screen.queryByText('99')).not.toBeInTheDocument();
  });

  test('handles getArrivals rejection gracefully without crashing', async () => {
    mockGetArrivals.mockRejectedValue(new Error('API failure'));

    await act(async () => {
      render(<Arrival activeStopID="0200" refresh={false} />);
    });

    expect(console.error).toHaveBeenCalledWith('error loading arrival data');
    expect(screen.getByText('no routes coming at this stop currently')).toBeInTheDocument();
  });

  test('re-fetches arrivals when activeStopID or refresh prop changes', async () => {
    mockGetArrivals.mockResolvedValue([]);

    let rerender;
    await act(async () => {
      ({ rerender } = render(<Arrival activeStopID="0200" refresh={false} />));
    });
    expect(mockGetArrivals).toHaveBeenCalledWith('0200');

    await act(async () => {
      rerender(<Arrival activeStopID="1100" refresh={false} />);
    });
    expect(mockGetArrivals).toHaveBeenCalledWith('1100');

    await act(async () => {
      rerender(<Arrival activeStopID="1100" refresh={true} />);
    });
    expect(mockGetArrivals).toHaveBeenCalledTimes(3);
  });

  test('renders "delayed" in hero when minutes is null and delayed is true, and shows Delayed cue for numeric delayed arrivals', async () => {
    mockGetArrivals.mockResolvedValue([
      { routeID: 'A', minutes: null, destination: 'SUN PRAIRIE', arrivalTime: '2:25 PM', delayed: true, vehicleID: '1001' },
      { routeID: 'B', minutes: 9, destination: 'FITCHBURG', arrivalTime: '2:34 PM', delayed: true, vehicleID: '1002' },
    ]);

    let rerender;
    await act(async () => {
      ({ rerender } = render(<Arrival activeStopID="2389" refresh={false} />));
    });

    expect(screen.getByText('delayed')).toBeInTheDocument();
    expect(screen.queryByText('no routes coming at this stop currently')).not.toBeInTheDocument();
    expect(screen.getByText('Delayed')).toBeInTheDocument();
    expect(screen.getByText('9 min')).toBeInTheDocument();

    mockGetArrivals.mockResolvedValue([
      { routeID: 'A', minutes: 7, destination: 'SUN PRAIRIE', arrivalTime: '2:32 PM', delayed: true, vehicleID: '1001' },
      { routeID: 'B', minutes: null, destination: 'FITCHBURG', arrivalTime: '2:40 PM', delayed: true, vehicleID: '1002' },
    ]);

    await act(async () => {
      rerender(<Arrival activeStopID="2389" refresh={true} />);
    });

    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('minutes')).toBeInTheDocument();
    expect(screen.getByText('Delayed')).toBeInTheDocument();
    expect(screen.getByText('delayed')).toBeInTheDocument();
  });

  test('promotes first non-canceled arrival to hero and shows canceled trip in upcoming rows', async () => {
    mockGetArrivals.mockResolvedValue([
      { routeID: 'C', minutes: 3, destination: 'CAPITOL SQUARE', arrivalTime: '2:18 PM', dynamicAction: 1, vehicleID: '2001' },
      { routeID: 'D', minutes: 6, destination: 'WEST TOWNE', arrivalTime: '2:21 PM', dynamicAction: 0, vehicleID: '2002' },
    ]);

    await act(async () => {
      render(<Arrival activeStopID="2389" refresh={false} />);
    });

    // Hero shows promoted Route D (6 minutes)
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getByText('minutes')).toBeInTheDocument();
    expect(screen.getByText(/Route D/)).toBeInTheDocument();

    // Canceled Route C appears muted in upcoming rows with "Canceled"
    expect(screen.getByText('Canceled')).toBeInTheDocument();
    expect(screen.getByText('Capitol Square')).toHaveStyle({ textDecoration: 'line-through' });
  });

  test('renders "canceled" in hero when all arrivals are canceled', async () => {
    mockGetArrivals.mockResolvedValue([
      { routeID: 'E', minutes: 4, destination: 'EAST TOWNE', arrivalTime: '2:19 PM', dynamicAction: 18, vehicleID: '3001' },
    ]);

    await act(async () => {
      render(<Arrival activeStopID="2389" refresh={false} />);
    });

    expect(screen.getByText('canceled')).toBeInTheDocument();
    expect(screen.queryByText('no routes coming at this stop currently')).not.toBeInTheDocument();
  });

  test('renders drop-off-only (dyn: 4 / flagstop: 2) and FULL bus indicators only when present', async () => {
    mockGetArrivals.mockResolvedValue([
      {
        routeID: 'A',
        minutes: 4,
        destination: 'JUNCTION',
        arrivalTime: '2:19 PM',
        dynamicAction: 4,
        passengerLoad: 'FULL',
        vehicleID: '4001',
      },
      {
        routeID: 'B',
        minutes: 10,
        destination: 'EAST TOWNE',
        arrivalTime: '2:25 PM',
        flagstop: 2,
        passengerLoad: 'HALF_EMPTY',
        vehicleID: '4002',
      },
    ]);

    await act(async () => {
      render(<Arrival activeStopID="2389" refresh={false} />);
    });

    expect(screen.getAllByText('Drop-off only')).toHaveLength(2);
    expect(screen.getAllByText('Bus full')).toHaveLength(1);
  });

  test('renders "here!" for 0-minute upcoming rows and avoids duplicate key warnings for matching route/minute rows', async () => {
    mockGetArrivals.mockResolvedValue([
      { routeID: 'A', minutes: 0, destination: 'SUN PRAIRIE', arrivalTime: '2:15 PM', vehicleID: '5001' },
      { routeID: 'B', minutes: 0, destination: 'EAST TOWNE', arrivalTime: '2:15 PM', vehicleID: '5002' },
      { routeID: 'B', minutes: 0, destination: 'EAST TOWNE', arrivalTime: '2:15 PM', vehicleID: '5003' },
    ]);

    await act(async () => {
      render(<Arrival activeStopID="2389" refresh={false} />);
    });

    expect(screen.getAllByText('here!')).toHaveLength(3);
    expect(console.error).not.toHaveBeenCalled();
  });
});
