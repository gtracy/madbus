import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import {
  DEFAULT_OUTPUT_PATH,
  GTFS_URL,
  GTFS_FALLBACK_URL,
  GTFS_URLS,
  downloadGtfsZip,
  extractFileFromZip,
  parseCsv,
  stripTrailingParens,
  normalizeDirection,
  transformStops,
  parseStopsFromZipBuffer,
} from './sync-stops.mjs';

/**
 * Helper to build a minimal valid ZIP archive in memory for testing.
 * Supports compression methods 0 (stored) and 8 (deflate).
 */
function buildTestZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, content, method = 8 } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const rawBuf = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const dataBuf = method === 8 ? deflateRawSync(rawBuf) : rawBuf;

    // Local File Header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0, 6); // flags
    localHeader.writeUInt16LE(method, 8); // compression method
    localHeader.writeUInt32LE(dataBuf.length, 18); // compressed size
    localHeader.writeUInt32LE(rawBuf.length, 22); // uncompressed size
    localHeader.writeUInt16LE(nameBuf.length, 26); // filename length
    localHeader.writeUInt16LE(0, 28); // extra field length

    localParts.push(localHeader, nameBuf, dataBuf);

    // Central Directory Header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0, 8); // flags
    centralHeader.writeUInt16LE(method, 10); // compression method
    centralHeader.writeUInt32LE(dataBuf.length, 20); // compressed size
    centralHeader.writeUInt32LE(rawBuf.length, 24); // uncompressed size
    centralHeader.writeUInt16LE(nameBuf.length, 28); // filename length
    centralHeader.writeUInt16LE(0, 30); // extra field length
    centralHeader.writeUInt16LE(0, 32); // comment length
    centralHeader.writeUInt32LE(offset, 42); // local header offset

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // signature
  eocd.writeUInt16LE(entries.length, 8); // entries on this disk
  eocd.writeUInt16LE(entries.length, 10); // total entries
  eocd.writeUInt32LE(centralDir.length, 12); // central dir size
  eocd.writeUInt32LE(offset, 16); // central dir offset
  eocd.writeUInt16LE(0, 20); // comment length

  return Buffer.concat([...localParts, centralDir, eocd]);
}

describe('parseCsv', () => {
  it('parses standard CSV with CRLF and LF line endings', () => {
    const csv = 'stop_code,stop_name,stop_lat\r\n0010,Langdon at N Park,43.075933\n0025,Langdon at N Lake,43.075691\r\n';
    expect(parseCsv(csv)).toEqual([
      { stop_code: '0010', stop_name: 'Langdon at N Park', stop_lat: '43.075933' },
      { stop_code: '0025', stop_name: 'Langdon at N Lake', stop_lat: '43.075691' },
    ]);
  });

  it('strips a leading UTF-8 BOM', () => {
    const csv = '\uFEFFstop_code,stop_name\n1234,State at Lake\n';
    expect(parseCsv(csv)).toEqual([
      { stop_code: '1234', stop_name: 'State at Lake' },
    ]);
  });

  it('handles quoted fields with commas, escaped quotes, and embedded newlines', () => {
    const csv = [
      'stop_code,stop_name,stop_desc',
      '1001,"E Washington, at ""Capitol"" Sq","Line 1\nLine 2, is northbound"',
    ].join('\n');

    expect(parseCsv(csv)).toEqual([
      {
        stop_code: '1001',
        stop_name: 'E Washington, at "Capitol" Sq',
        stop_desc: 'Line 1\nLine 2, is northbound',
      },
    ]);
  });

  it('returns an empty array for empty or header-only CSV', () => {
    expect(parseCsv('')).toEqual([]);
    expect(parseCsv('stop_code,stop_name\n')).toEqual([]);
  });
});

describe('stripTrailingParens', () => {
  it('strips trailing parenthesized suffix and trims whitespace', () => {
    expect(stripTrailingParens('Langdon at N Park (WB)')).toBe('Langdon at N Park');
    expect(stripTrailingParens('  E Washington at First (Stop #100)  ')).toBe('E Washington at First');
  });

  it('leaves stop names without trailing parentheses unchanged', () => {
    expect(stripTrailingParens('Regent at West High')).toBe('Regent at West High');
    expect(stripTrailingParens('  W Dayton at N Orchard  ')).toBe('W Dayton at N Orchard');
  });
});

describe('normalizeDirection', () => {
  it('maps GTFS cardinal_direction degrees to standard direction labels', () => {
    expect(normalizeDirection('0', '')).toBe('Northbound');
    expect(normalizeDirection('90', '')).toBe('Eastbound');
    expect(normalizeDirection('180', '')).toBe('Southbound');
    expect(normalizeDirection('270', '')).toBe('Westbound');
    expect(normalizeDirection(' 90 ', '')).toBe('Eastbound');
  });

  it('falls back to stop_desc when cardinal_direction is missing or unrecognized', () => {
    expect(normalizeDirection('', 'This stop (#0010) is westbound on Langdon')).toBe('Westbound');
    expect(normalizeDirection('', 'This stop is Northbound on Park')).toBe('Northbound');
    expect(normalizeDirection('invalid', 'This flag stop is EASTBOUND on Regent')).toBe('Eastbound');
    expect(normalizeDirection(undefined, 'This stop is southbound on Gammon')).toBe('Southbound');
  });

  it('prefers cardinal_direction over stop_desc when both are present', () => {
    expect(normalizeDirection('0', 'This stop is southbound')).toBe('Northbound');
  });

  it('returns an empty string when neither source provides a direction', () => {
    expect(normalizeDirection('', 'Transfer point at Capitol Square')).toBe('');
    expect(normalizeDirection('', '')).toBe('');
  });
});

describe('transformStops', () => {
  it('filters incomplete rows, normalizes fields, and sorts deterministically by stop_code', () => {
    const rows = [
      {
        stop_code: 'W200',
        stop_name: 'Regent at West High (WB)',
        stop_desc: 'This stop is westbound on Regent',
        stop_lat: '43.068056',
        stop_lon: '-89.427955',
        cardinal_direction: '270',
      },
      {
        stop_code: '',
        stop_name: 'Missing Code',
        stop_desc: '',
        stop_lat: '43.07',
        stop_lon: '-89.40',
        cardinal_direction: '0',
      },
      {
        stop_code: '0010',
        stop_name: 'Langdon at N Park',
        stop_desc: 'This stop is northbound on Langdon',
        stop_lat: '43.075933',
        stop_lon: '-89.400154',
        cardinal_direction: '',
      },
      {
        stop_code: '0099',
        stop_name: 'Missing Coords',
        stop_desc: '',
        stop_lat: '',
        stop_lon: '-89.40',
        cardinal_direction: '90',
      },
      {
        stop_code: 'E100',
        stop_name: 'E Washington at East High',
        stop_desc: '',
        stop_lat: '43.096625',
        stop_lon: '-89.353789',
        cardinal_direction: '90',
      },
    ];

    expect(transformStops(rows)).toEqual([
      {
        stopID: '0010',
        stop_code: '0010',
        intersection: 'Langdon at N Park',
        lat: '43.075933',
        lon: '-89.400154',
        direction: 'Northbound',
      },
      {
        stopID: 'E100',
        stop_code: 'E100',
        intersection: 'E Washington at East High',
        lat: '43.096625',
        lon: '-89.353789',
        direction: 'Eastbound',
      },
      {
        stopID: 'W200',
        stop_code: 'W200',
        intersection: 'Regent at West High',
        lat: '43.068056',
        lon: '-89.427955',
        direction: 'Westbound',
      },
    ]);
  });
});

describe('extractFileFromZip and parseStopsFromZipBuffer', () => {
  it('extracts both deflated and stored entries and parses stops and feed_version', () => {
    const stopsCsv = [
      'stop_code,stop_name,stop_desc,stop_lat,stop_lon,cardinal_direction',
      '0025,Langdon at N Lake,This stop is eastbound,43.075691,-89.396944,90',
      '0010,Langdon at N Park,This stop is westbound,43.075933,-89.400154,270',
    ].join('\r\n');
    const feedInfoCsv = 'feed_publisher_name,feed_version\r\nMetro Transit,S074_202612081558\r\n';

    const zip = buildTestZip([
      { name: 'feed_info.txt', content: feedInfoCsv, method: 0 },
      { name: 'stops.txt', content: stopsCsv, method: 8 },
    ]);

    expect(extractFileFromZip(zip, 'missing.txt')).toBeNull();

    const result = parseStopsFromZipBuffer(zip);
    expect(result.feedVersion).toBe('S074_202612081558');
    expect(result.stops).toEqual([
      {
        stopID: '0010',
        stop_code: '0010',
        intersection: 'Langdon at N Park',
        lat: '43.075933',
        lon: '-89.400154',
        direction: 'Westbound',
      },
      {
        stopID: '0025',
        stop_code: '0025',
        intersection: 'Langdon at N Lake',
        lat: '43.075691',
        lon: '-89.396944',
        direction: 'Eastbound',
      },
    ]);
  });

  it('throws when stops.txt is missing from the ZIP archive', () => {
    const zip = buildTestZip([{ name: 'agency.txt', content: 'agency_id\nMMT\n' }]);
    expect(() => parseStopsFromZipBuffer(zip)).toThrow(/stops\.txt/);
  });

  it('throws on an invalid ZIP buffer', () => {
    expect(() => extractFileFromZip(Buffer.from('not a zip'), 'stops.txt')).toThrow(/Invalid ZIP/);
  });
});

describe('downloadGtfsZip', () => {
  it('uses the official HTTPS producer URL first and Mobility Database HTTPS mirror as fallback', () => {
    expect(GTFS_URL).toBe('https://transitdata.cityofmadison.com/GTFS/mmt_gtfs.zip');
    expect(GTFS_FALLBACK_URL).toBe('https://files.mobilitydatabase.org/mdb-394/latest.zip');
    expect(GTFS_URLS).toEqual([GTFS_URL, GTFS_FALLBACK_URL]);
  });

  it('returns the buffer from the primary URL when reachable', async () => {
    const payload = Buffer.from('primary-zip');
    const calls = [];
    const fetchImpl = async (url) => {
      calls.push(url);
      return { ok: true, status: 200, arrayBuffer: async () => payload };
    };

    const result = await downloadGtfsZip(['https://primary.test/gtfs.zip', 'https://fallback.test/gtfs.zip'], {
      fetchImpl,
      logger: { warn: () => {} },
    });

    expect(calls).toEqual(['https://primary.test/gtfs.zip']);
    expect(result.sourceUrl).toBe('https://primary.test/gtfs.zip');
    expect(result.zipBuffer).toEqual(payload);
  });

  it('falls back to the secondary URL when the primary times out or fails', async () => {
    const payload = Buffer.from('fallback-zip');
    const calls = [];
    const warnings = [];
    const fetchImpl = async (url) => {
      calls.push(url);
      if (url.includes('primary')) {
        const err = new TypeError('fetch failed');
        err.cause = new Error('Connect Timeout Error');
        throw err;
      }
      return { ok: true, status: 200, arrayBuffer: async () => payload };
    };

    const result = await downloadGtfsZip(['https://primary.test/gtfs.zip', 'https://fallback.test/gtfs.zip'], {
      fetchImpl,
      logger: { warn: (msg) => warnings.push(msg) },
    });

    expect(calls).toEqual(['https://primary.test/gtfs.zip', 'https://fallback.test/gtfs.zip']);
    expect(result.sourceUrl).toBe('https://fallback.test/gtfs.zip');
    expect(result.zipBuffer).toEqual(payload);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('Connect Timeout Error');
  });

  it('throws a combined error when all sources fail', async () => {
    const fetchImpl = async (url) => {
      if (url.includes('primary')) {
        throw new Error('ECONNREFUSED');
      }
      return { ok: false, status: 503, arrayBuffer: async () => Buffer.alloc(0) };
    };

    await expect(
      downloadGtfsZip(['https://primary.test/gtfs.zip', 'https://fallback.test/gtfs.zip'], {
        fetchImpl,
        logger: { warn: () => {} },
      })
    ).rejects.toThrow(/ECONNREFUSED[\s\S]*HTTP 503/);
  });
});

describe('public/stops.json data integrity', () => {
  const VALID_DIRECTIONS = new Set(['Northbound', 'Southbound', 'Eastbound', 'Westbound', '']);
  const DEFAULT_BOOKMARK_STOP_CODES = ['2389', '1100', '1509'];

  it('contains a valid, non-truncated, deduplicated set of Madison Metro stops', () => {
    const raw = fs.readFileSync(DEFAULT_OUTPUT_PATH, 'utf8');
    const stops = JSON.parse(raw);

    expect(Array.isArray(stops)).toBe(true);
    expect(stops.length).toBeGreaterThanOrEqual(1000);

    const seenCodes = new Set();
    for (const stop of stops) {
      expect(typeof stop.stop_code).toBe('string');
      expect(stop.stop_code.length).toBeGreaterThan(0);
      expect(stop.stopID).toBe(stop.stop_code);
      expect(seenCodes.has(stop.stop_code)).toBe(false);
      seenCodes.add(stop.stop_code);

      expect(typeof stop.intersection).toBe('string');
      expect(stop.intersection.trim().length).toBeGreaterThan(0);

      const lat = parseFloat(stop.lat);
      const lon = parseFloat(stop.lon);
      expect(Number.isFinite(lat)).toBe(true);
      expect(Number.isFinite(lon)).toBe(true);
      expect(lat).toBeGreaterThanOrEqual(42.8);
      expect(lat).toBeLessThanOrEqual(43.4);
      expect(lon).toBeGreaterThanOrEqual(-89.9);
      expect(lon).toBeLessThanOrEqual(-89.0);

      expect(VALID_DIRECTIONS.has(stop.direction)).toBe(true);
    }

    for (const defaultCode of DEFAULT_BOOKMARK_STOP_CODES) {
      expect(seenCodes.has(defaultCode)).toBe(true);
    }
  });
});
