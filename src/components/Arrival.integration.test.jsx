import React from 'react';
import { render, screen, act } from '@testing-library/react';
import Arrival from './Arrival';

describe('Arrival + TransitAPI BusTime v3 contract integration', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // 2025-03-16 13:00 America/Chicago (CDT, UTC-5) — daytime service hours
    vi.setSystemTime(new Date('2025-03-16T18:00:00Z'));

    global.fetch = vi.fn();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test('renders real BusTime v3 JSON end-to-end (canceled promotion, DUE, DLY, drop-off only, FULL, and dyn filtering)', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        'bustime-response': {
          prd: [
            {
              rt: 'C',
              rtdd: 'C',
              des: 'CAPITOL SQUARE',
              prdctdn: '2',
              prdtm: '20250316 13:02',
              vid: '1001',
              dly: false,
              dyn: 1, // Canceled — should be demoted from hero to upcoming row
              flagstop: 0,
              psgld: 'EMPTY',
              rtdir: 'EASTBOUND',
            },
            {
              rt: 'A',
              rtdd: 'A1',
              des: 'SUN PRAIRIE',
              prdctdn: 'DUE',
              prdtm: '20250316 13:00',
              vid: '1002',
              dly: false,
              dyn: 0,
              flagstop: 0,
              psgld: 'FULL',
              rtdir: 'EASTBOUND',
            },
            {
              rt: 'B',
              rtdd: 'B',
              des: 'FITCHBURG',
              prdctdn: 'DLY',
              prdtm: '20250316 13:15',
              vid: '1003',
              dly: true,
              dyn: 4, // Expressed / drop-off only
              flagstop: 0,
              psgld: 'HALF_EMPTY',
              rtdir: 'SOUTHBOUND',
            },
            {
              rt: 'Z',
              rtdd: 'Z',
              des: 'INVALIDATED TRIP',
              prdctdn: '4',
              prdtm: '20250316 13:04',
              vid: '1004',
              dly: false,
              dyn: 16, // Invalidated — must be filtered out by TransitAPI
              flagstop: 0,
              psgld: '',
              rtdir: 'WESTBOUND',
            },
          ],
        },
      }),
    });

    await act(async () => {
      render(<Arrival activeStopID="2389" refresh={false} />);
    });

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/bustime/api/v3/getpredictions?format=json&key=')
    );
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('&stpid=2389')
    );

    // Hero promotes non-canceled DUE Route A1 with FULL cue
    expect(screen.getByText(/Route A1/)).toBeInTheDocument();
    expect(screen.getByText('here!')).toBeInTheDocument();
    expect(screen.getByText('Bus full')).toBeInTheDocument();

    // Canceled Route C appears in upcoming rows
    expect(screen.getByText('Canceled')).toBeInTheDocument();

    // Delayed & expressed Route B renders "delayed" and "Drop-off only"
    expect(screen.getByText('delayed')).toBeInTheDocument();
    expect(screen.getByText('Drop-off only')).toBeInTheDocument();

    // Invalidated dyn: 16 trip is filtered out completely
    expect(screen.queryByText(/Invalidated Trip/i)).not.toBeInTheDocument();
  });

  test('renders empty state cleanly for non-fatal BusTime v3 "No arrival times" response', async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        'bustime-response': {
          error: [{ stpid: '2389', msg: 'No arrival times' }],
        },
      }),
    });

    await act(async () => {
      render(<Arrival activeStopID="2389" refresh={false} />);
    });

    expect(screen.getByText('no routes coming at this stop currently')).toBeInTheDocument();
    expect(console.error).not.toHaveBeenCalled();
  });
});
