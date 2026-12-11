import TransitAPI, { formatBusTime, isAfterHours } from './transit-api';

describe('TransitAPI', () => {
  let api;

  beforeEach(() => {
    vi.useFakeTimers();
    // 2025-03-16 13:00 America/Chicago (CDT, UTC-5) — daytime service hours
    vi.setSystemTime(new Date('2025-03-16T18:00:00Z'));

    api = new TransitAPI({ devkey: 'test-api-key' });
    global.fetch = vi.fn();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'dir').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('formatBusTime', () => {
    test('formats 24-hour BusTime timestamps to 12-hour h:mm AM/PM', () => {
      expect(formatBusTime('20250316 14:25')).toBe('2:25 PM');
      expect(formatBusTime('20250316 09:05')).toBe('9:05 AM');
      expect(formatBusTime('20250316 00:00')).toBe('12:00 AM');
      expect(formatBusTime('20250316 00:45')).toBe('12:45 AM');
      expect(formatBusTime('20250316 12:00')).toBe('12:00 PM');
      expect(formatBusTime('20250316 12:30')).toBe('12:30 PM');
      expect(formatBusTime('20250316 23:59')).toBe('11:59 PM');
    });

    test('returns empty string for missing or invalid timestamps', () => {
      expect(formatBusTime('')).toBe('');
      expect(formatBusTime(null)).toBe('');
      expect(formatBusTime(undefined)).toBe('');
      expect(formatBusTime('invalid')).toBe('');
      expect(formatBusTime('20250316 25:00')).toBe('');
    });
  });

  describe('isAfterHours', () => {
    test('returns true between 1:00 AM and 4:59 AM America/Chicago', () => {
      // CDT (UTC-5): 06:00Z = 1:00 AM Chicago, 09:59Z = 4:59 AM Chicago
      expect(isAfterHours(new Date('2025-07-15T06:00:00Z'))).toBe(true);
      expect(isAfterHours(new Date('2025-07-15T08:30:00Z'))).toBe(true);
      expect(isAfterHours(new Date('2025-07-15T09:59:59Z'))).toBe(true);

      // CST (UTC-6): 07:00Z = 1:00 AM Chicago, 10:59Z = 4:59 AM Chicago
      expect(isAfterHours(new Date('2025-01-15T07:00:00Z'))).toBe(true);
      expect(isAfterHours(new Date('2025-01-15T10:59:59Z'))).toBe(true);
    });

    test('returns false outside 1:00 AM–5:00 AM America/Chicago', () => {
      // CDT (UTC-5): 05:59Z = 12:59 AM Chicago, 10:00Z = 5:00 AM Chicago
      expect(isAfterHours(new Date('2025-07-15T05:59:59Z'))).toBe(false);
      expect(isAfterHours(new Date('2025-07-15T10:00:00Z'))).toBe(false);
      expect(isAfterHours(new Date('2025-07-15T18:00:00Z'))).toBe(false);

      // CST (UTC-6): 06:59Z = 12:59 AM Chicago, 11:00Z = 5:00 AM Chicago
      expect(isAfterHours(new Date('2025-01-15T06:59:59Z'))).toBe(false);
      expect(isAfterHours(new Date('2025-01-15T11:00:00Z'))).toBe(false);
    });
  });

  describe('getArrivals', () => {
    test('fetches and normalizes native BusTime v3 predictions', async () => {
      global.fetch.mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({
          'bustime-response': {
            prd: [
              {
                rt: 'A',
                rtdd: 'A1',
                des: 'SUN PRAIRIE',
                prdctdn: '8',
                prdtm: '20250316 14:25',
                vid: '4102',
                dly: false,
                dyn: 0,
                flagstop: 1,
                psgld: 'HALF_EMPTY',
                rtdir: 'EASTBOUND',
              },
              {
                rt: '80',
                des: 'MEMORIAL UNION',
                prdctdn: '15',
                prdtm: '20250316 09:05',
                vid: '1234',
              },
            ],
          },
        }),
      });

      const result = await api.getArrivals('0200');

      expect(global.fetch).toHaveBeenCalledWith(
        '/bustime/api/v3/getpredictions?format=json&key=test-api-key&stpid=0200'
      );
      expect(result).toEqual([
        {
          routeID: 'A1',
          destination: 'SUN PRAIRIE',
          minutes: 8,
          arrivalTime: '2:25 PM',
          vehicleID: '4102',
          delayed: false,
          dynamicAction: 0,
          flagstop: 1,
          passengerLoad: 'HALF_EMPTY',
          direction: 'EASTBOUND',
        },
        {
          routeID: '80',
          destination: 'MEMORIAL UNION',
          minutes: 15,
          arrivalTime: '9:05 AM',
          vehicleID: '1234',
          delayed: false,
          dynamicAction: 0,
          flagstop: 0,
          passengerLoad: '',
          direction: '',
        },
      ]);
    });

    test('maps "DUE" countdown to 0 minutes', async () => {
      global.fetch.mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({
          'bustime-response': {
            prd: [
              {
                rt: 'C',
                des: 'CAPITOL SQUARE',
                prdctdn: 'DUE',
                prdtm: '20250316 12:00',
                vid: '2001',
              },
            ],
          },
        }),
      });

      const result = await api.getArrivals('0200');

      expect(result).toHaveLength(1);
      expect(result[0].minutes).toBe(0);
      expect(result[0].delayed).toBe(false);
      expect(result[0].arrivalTime).toBe('12:00 PM');
    });

    test('maps "DLY", dly flag, and dyn 14/15 to delayed predictions', async () => {
      global.fetch.mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({
          'bustime-response': {
            prd: [
              {
                rt: 'A',
                des: 'WEST TOWNE',
                prdctdn: 'DLY',
                prdtm: '20250316 15:10',
                vid: '3001',
              },
              {
                rt: 'B',
                des: 'EAST TOWNE',
                prdctdn: '12',
                prdtm: '20250316 15:20',
                vid: '3002',
                dly: true,
              },
              {
                rt: 'D',
                des: 'DOWNTOWN',
                prdctdn: '6',
                prdtm: '20250316 15:25',
                vid: '3003',
                dyn: 14,
              },
              {
                rt: 'E',
                des: 'VERONA',
                prdctdn: '9',
                prdtm: '20250316 15:30',
                vid: '3004',
                dyn: 15,
              },
            ],
          },
        }),
      });

      const result = await api.getArrivals('0200');

      expect(result).toHaveLength(4);
      expect(result[0]).toMatchObject({ minutes: null, delayed: true });
      expect(result[1]).toMatchObject({ minutes: 12, delayed: true });
      expect(result[2]).toMatchObject({ minutes: 6, delayed: true, dynamicAction: 14 });
      expect(result[3]).toMatchObject({ minutes: 9, delayed: true, dynamicAction: 15 });
    });

    test('filters out predictions with dyn 12, 16, or 17 (cancelled/invalidated trips)', async () => {
      global.fetch.mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({
          'bustime-response': {
            prd: [
              { rt: 'A', des: 'VALID', prdctdn: '5', prdtm: '20250316 13:05', dyn: 0 },
              { rt: 'B', des: 'CANCELLED_12', prdctdn: '7', prdtm: '20250316 13:07', dyn: 12 },
              { rt: 'C', des: 'INVALID_16', prdctdn: '9', prdtm: '20250316 13:09', dyn: 16 },
              { rt: 'D', des: 'INVALID_17', prdctdn: '11', prdtm: '20250316 13:11', dyn: 17 },
              { rt: 'E', des: 'DELAYED_14', prdctdn: '14', prdtm: '20250316 13:14', dyn: 14 },
            ],
          },
        }),
      });

      const result = await api.getArrivals('0200');

      expect(result.map((item) => item.routeID)).toEqual(['A', 'E']);
    });

    test('appends &rt= when routeid is provided', async () => {
      global.fetch.mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({
          'bustime-response': { prd: [] },
        }),
      });

      await api.getArrivals('0200', 'A');

      expect(global.fetch).toHaveBeenCalledWith(
        '/bustime/api/v3/getpredictions?format=json&key=test-api-key&stpid=0200&rt=A'
      );
    });

    test.each([
      'No arrival times',
      'No data found for parameter',
      'No service scheduled',
    ])('treats non-fatal BusTime error "%s" as empty result without console.error', async (msg) => {
      global.fetch.mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({
          'bustime-response': {
            error: [{ stpid: '0200', msg }],
          },
        }),
      });

      const result = await api.getArrivals('0200');

      expect(result).toEqual([]);
      expect(console.error).not.toHaveBeenCalled();
    });

    test('logs error and returns empty array for fatal BusTime errors', async () => {
      global.fetch.mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({
          'bustime-response': {
            error: [{ msg: 'Invalid API access key supplied' }],
          },
        }),
      });

      const result = await api.getArrivals('0200');

      expect(result).toEqual([]);
      expect(console.error).toHaveBeenCalledWith('API is returning an error for 0200');
    });

    test('returns empty array and logs error on non-OK HTTP status', async () => {
      global.fetch.mockResolvedValue({
        ok: false,
        status: 502,
      });

      const result = await api.getArrivals('0200');

      expect(result).toEqual([]);
      expect(console.error).toHaveBeenCalledWith('API returned HTTP 502 for 0200');
    });

    test('returns empty array and logs message when fetch fails', async () => {
      global.fetch.mockRejectedValue(new Error('Network failure'));

      const result = await api.getArrivals('0200');

      expect(result).toEqual([]);
      expect(console.log).toHaveBeenCalledWith(
        expect.stringContaining('API call threw an error')
      );
    });

    test('suppresses API call during after-hours (1:00 AM–5:00 AM America/Chicago)', async () => {
      // 2025-03-16 02:30 America/Chicago (CDT, UTC-5) -> 07:30Z
      vi.setSystemTime(new Date('2025-03-16T07:30:00Z'));

      const result = await api.getArrivals('0200');

      expect(result).toEqual([]);
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe('getStops', () => {
    test('fetches stops and caches them', async () => {
      const mockStops = [
        { stopID: '0100', intersection: 'Univ & Park' }
      ];
      global.fetch.mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue(mockStops)
      });

      const firstResult = await api.getStops();
      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(global.fetch).toHaveBeenCalledWith('/stops.json');
      expect(firstResult).toEqual(mockStops);

      // Second call should return cached stop details without calling fetch again
      const secondResult = await api.getStops();
      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(secondResult).toEqual(mockStops);
    });

    test('handles failed fetch of stops gracefully', async () => {
      global.fetch.mockResolvedValue({
        ok: false,
        status: 404
      });

      const result = await api.getStops();
      expect(result).toEqual([]);
      expect(console.error).toHaveBeenCalled();
    });

    test('returns empty array when stops JSON is not an array', async () => {
      global.fetch.mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({ error: 'unexpected object' })
      });

      const result = await api.getStops();
      expect(result).toEqual([]);
      expect(console.error).toHaveBeenCalledWith('JSON data is invalid. Expected an array.');
    });

    test('returns empty array when stops fetch throws a network error', async () => {
      global.fetch.mockRejectedValue(new Error('Network down'));

      const result = await api.getStops();
      expect(result).toEqual([]);
      expect(console.error).toHaveBeenCalledWith('Error fetching or parsing JSON:', expect.any(Error));
    });
  });

  describe('getStopLocation', () => {
    test('returns empty object', () => {
      expect(api.getStopLocation('0100')).toEqual({});
    });
  });
});
