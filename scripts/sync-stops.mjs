import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

export const GTFS_URL = 'https://transitdata.cityofmadison.com/GTFS/mmt_gtfs.zip';
export const GTFS_FALLBACK_URL = 'https://files.mobilitydatabase.org/mdb-394/latest.zip';
export const GTFS_URLS = [GTFS_URL, GTFS_FALLBACK_URL];
export const DEFAULT_FETCH_TIMEOUT_MS = 15_000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const DEFAULT_OUTPUT_PATH = path.resolve(__dirname, '..', 'public', 'stops.json');

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_DIR_SIGNATURE = 0x02014b50;
const LOCAL_FILE_SIGNATURE = 0x04034b50;

const CARDINAL_DIRECTION_MAP = {
  '0': 'Northbound',
  '90': 'Eastbound',
  '180': 'Southbound',
  '270': 'Westbound',
};

const STOP_DESC_DIRECTION_RE = /\bis (north|south|east|west)bound\b/i;

/**
 * Extracts a single file from a ZIP archive buffer using only Node built-ins.
 * Supports stored (method 0) and deflate (method 8) entries.
 * Returns null if the target file is not present in the archive.
 */
export function extractFileFromZip(zipBuffer, targetFileName) {
  const buf = Buffer.isBuffer(zipBuffer) ? zipBuffer : Buffer.from(zipBuffer);

  if (buf.length < 22) {
    throw new Error('Invalid ZIP archive: buffer is too small');
  }

  // Locate the End of Central Directory (EOCD) record scanning backwards
  const minOffset = Math.max(0, buf.length - 22 - 0xffff);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= minOffset; i -= 1) {
    if (buf.readUInt32LE(i) === EOCD_SIGNATURE) {
      const commentLength = buf.readUInt16LE(i + 20);
      if (i + 22 + commentLength === buf.length) {
        eocdOffset = i;
        break;
      }
    }
  }

  if (eocdOffset === -1) {
    throw new Error('Invalid ZIP archive: End of Central Directory record not found');
  }

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const centralDirOffset = buf.readUInt32LE(eocdOffset + 16);

  let offset = centralDirOffset;
  for (let i = 0; i < totalEntries; i += 1) {
    if (offset + 46 > buf.length || buf.readUInt32LE(offset) !== CENTRAL_DIR_SIGNATURE) {
      throw new Error('Invalid ZIP archive: malformed Central Directory header');
    }

    const compressionMethod = buf.readUInt16LE(offset + 10);
    const compressedSize = buf.readUInt32LE(offset + 20);
    const fileNameLength = buf.readUInt16LE(offset + 28);
    const extraFieldLength = buf.readUInt16LE(offset + 30);
    const fileCommentLength = buf.readUInt16LE(offset + 32);
    const localHeaderOffset = buf.readUInt32LE(offset + 42);

    const fileName = buf.toString('utf8', offset + 46, offset + 46 + fileNameLength);

    if (fileName === targetFileName) {
      if (
        localHeaderOffset + 30 > buf.length ||
        buf.readUInt32LE(localHeaderOffset) !== LOCAL_FILE_SIGNATURE
      ) {
        throw new Error(`Invalid ZIP archive: malformed Local File Header for ${targetFileName}`);
      }

      const localNameLength = buf.readUInt16LE(localHeaderOffset + 26);
      const localExtraLength = buf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + localNameLength + localExtraLength;
      const dataEnd = dataStart + compressedSize;

      if (dataEnd > buf.length) {
        throw new Error(`Invalid ZIP archive: truncated entry data for ${targetFileName}`);
      }

      const compressedData = buf.subarray(dataStart, dataEnd);
      if (compressionMethod === 0) {
        return Buffer.from(compressedData);
      }
      if (compressionMethod === 8) {
        return inflateRawSync(compressedData);
      }
      throw new Error(`Unsupported ZIP compression method ${compressionMethod} for ${targetFileName}`);
    }

    offset += 46 + fileNameLength + extraFieldLength + fileCommentLength;
  }

  return null;
}

/**
 * Parses an RFC 4180 CSV string (handling UTF-8 BOM, quoted fields, escaped quotes,
 * and CRLF/LF line endings) into an array of objects keyed by header name.
 */
export function parseCsv(csvText) {
  if (!csvText) {
    return [];
  }

  const text = csvText.charCodeAt(0) === 0xfeff ? csvText.slice(1) : csvText;
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i += 1;
      }
      row.push(field);
      field = '';
      if (row.some((cell) => cell !== '')) {
        rows.push(row);
      }
      row = [];
    } else if (ch === '\n') {
      row.push(field);
      field = '';
      if (row.some((cell) => cell !== '')) {
        rows.push(row);
      }
      row = [];
    } else {
      field += ch;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell !== '')) {
      rows.push(row);
    }
  }

  if (rows.length < 2) {
    return [];
  }

  const headers = rows[0].map((h) => h.trim());
  const records = [];

  for (let i = 1; i < rows.length; i += 1) {
    const values = rows[i];
    const record = {};
    for (let j = 0; j < headers.length; j += 1) {
      record[headers[j]] = values[j] ?? '';
    }
    records.push(record);
  }

  return records;
}

/**
 * Strips a trailing parenthesized suffix from a stop name (e.g., "Main at First (NB)").
 */
export function stripTrailingParens(stopName) {
  return String(stopName ?? '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim();
}

/**
 * Normalizes stop direction using GTFS cardinal_direction first, falling back to
 * parsing stop_desc ("is northbound/southbound/eastbound/westbound").
 */
export function normalizeDirection(cardinalDirection, stopDesc) {
  const cardinal = String(cardinalDirection ?? '').trim();
  if (Object.hasOwn(CARDINAL_DIRECTION_MAP, cardinal)) {
    return CARDINAL_DIRECTION_MAP[cardinal];
  }

  const match = String(stopDesc ?? '').match(STOP_DESC_DIRECTION_RE);
  if (match) {
    const dir = match[1].toLowerCase();
    return `${dir[0].toUpperCase()}${dir.slice(1)}bound`;
  }

  return '';
}

/**
 * Transforms parsed GTFS stop rows into the compact stop schema expected by the app,
 * filtering out incomplete rows and sorting deterministically by stop_code ascending.
 */
export function transformStops(rows) {
  return rows
    .filter((row) => {
      const stopCode = String(row.stop_code ?? '').trim();
      const lat = String(row.stop_lat ?? '').trim();
      const lon = String(row.stop_lon ?? '').trim();
      return stopCode !== '' && lat !== '' && lon !== '';
    })
    .map((row) => {
      const stopCode = String(row.stop_code).trim();
      return {
        stopID: stopCode,
        stop_code: stopCode,
        intersection: stripTrailingParens(row.stop_name),
        lat: String(row.stop_lat).trim(),
        lon: String(row.stop_lon).trim(),
        direction: normalizeDirection(row.cardinal_direction, row.stop_desc),
      };
    })
    .sort((a, b) => (a.stop_code < b.stop_code ? -1 : a.stop_code > b.stop_code ? 1 : 0));
}

/**
 * Parses stops.txt (and optional feed_info.txt) from a GTFS ZIP buffer.
 */
export function parseStopsFromZipBuffer(zipBuffer) {
  const stopsBuf = extractFileFromZip(zipBuffer, 'stops.txt');
  if (!stopsBuf) {
    throw new Error('GTFS archive does not contain stops.txt');
  }

  const stopRows = parseCsv(stopsBuf.toString('utf8'));
  const stops = transformStops(stopRows);

  let feedVersion = null;
  const feedInfoBuf = extractFileFromZip(zipBuffer, 'feed_info.txt');
  if (feedInfoBuf) {
    const feedRows = parseCsv(feedInfoBuf.toString('utf8'));
    if (feedRows.length > 0 && feedRows[0].feed_version) {
      feedVersion = feedRows[0].feed_version.trim();
    }
  }

  return { stops, feedVersion };
}

/**
 * Downloads the GTFS ZIP archive from the first reachable URL in `urls`.
 * Falls back to subsequent URLs (e.g., the Mobility Database mirror) if the
 * primary host is unreachable, times out, or returns a non-OK HTTP status.
 */
export async function downloadGtfsZip(
  urls = GTFS_URLS,
  { fetchImpl = fetch, timeoutMs = DEFAULT_FETCH_TIMEOUT_MS, logger = console } = {}
) {
  const errors = [];

  for (let i = 0; i < urls.length; i += 1) {
    const url = urls[i];
    try {
      const fetchOptions =
        timeoutMs > 0 && typeof AbortSignal?.timeout === 'function'
          ? { signal: AbortSignal.timeout(timeoutMs) }
          : undefined;
      const response = await fetchImpl(url, fetchOptions);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const zipBuffer = Buffer.from(await response.arrayBuffer());
      return { zipBuffer, sourceUrl: url };
    } catch (err) {
      const reason = err?.cause?.message || err?.message || String(err);
      errors.push(`${url}: ${reason}`);
      if (i < urls.length - 1) {
        logger?.warn?.(
          `Warning: failed to download GTFS feed from ${url} (${reason}); trying fallback ${urls[i + 1]}`
        );
      }
    }
  }

  throw new Error(`Failed to download GTFS feed from all sources:\n  - ${errors.join('\n  - ')}`);
}

/**
 * Downloads (or reads from a local path) the Madison Metro GTFS feed and writes
 * compact stops JSON to outputPath.
 */
export async function syncStops({
  zipUrl,
  zipUrls = GTFS_URLS,
  zipFilePath,
  outputPath = DEFAULT_OUTPUT_PATH,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_FETCH_TIMEOUT_MS,
  logger = console,
} = {}) {
  let zipBuffer;
  let sourceUrl = null;

  if (zipFilePath) {
    zipBuffer = fs.readFileSync(zipFilePath);
  } else {
    const urls = zipUrl ? [zipUrl] : zipUrls;
    const downloaded = await downloadGtfsZip(urls, { fetchImpl, timeoutMs, logger });
    zipBuffer = downloaded.zipBuffer;
    sourceUrl = downloaded.sourceUrl;
  }

  const { stops, feedVersion } = parseStopsFromZipBuffer(zipBuffer);

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(stops), 'utf8');

  return { stops, feedVersion, outputPath, sourceUrl };
}

async function main() {
  const args = process.argv.slice(2);
  let zipUrl;
  let zipFilePath;
  let outputPath = DEFAULT_OUTPUT_PATH;

  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--url' && args[i + 1]) {
      zipUrl = args[i + 1];
      i += 1;
    } else if (args[i] === '--file' && args[i + 1]) {
      zipFilePath = args[i + 1];
      i += 1;
    } else if (args[i] === '--out' && args[i + 1]) {
      outputPath = path.resolve(args[i + 1]);
      i += 1;
    }
  }

  const { stops, feedVersion, outputPath: writtenPath } = await syncStops({
    zipUrl,
    zipFilePath,
    outputPath,
  });

  const relOut = path.relative(process.cwd(), writtenPath) || writtenPath;
  const versionSuffix = feedVersion ? ` (feed_version: ${feedVersion})` : '';
  console.log(`Synced ${stops.length} stops to ${relOut}${versionSuffix}`);
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
