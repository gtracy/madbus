
const TRANSIT_API_ENDPOINT = "/bustime/api/v3/getpredictions";
const TRANSIT_API_KEY = process.env.REACT_APP_TRANSIT_API_KEY;
const MOCK_ON_ERROR = false;
const NON_FATAL_BUSTIME_ERRORS = new Set([
    'No data found for parameter',
    'No arrival times',
    'No service scheduled',
]);
const CANCELLED_DYNAMIC_ACTIONS = new Set([12, 16, 17]);

const mock_route_data = [
    {routeID:'02',minutes:8,destination:'WEST TRANSFER VIA SHERMAN'},
    {routeID:'08',minutes:10,destination:'SPRING HARBOR'},
    {routeID:'04',minutes:12,destination:'SOUTH TRANSFER'},
    {routeID:'28',minutes:25,destination:'WEST TRANSFER'},
    {routeID:'15',minutes:46,destination:'HIGH POINT: VIA OLD MIDDLETON'}
];
const mock_stop_data = [
    {stopID:'0100',intersection:'Universy & N. Park',lat:43.073399,lon:-89.401365,direction:'westbound'},
    {stopID:'1100',intersection:'Miffling & Pinckney',lat:43.076028,lon:-89.384661,direction:'westbound'},
    {stopID:'1505',intersection:'Jennifer & Ingersoll',lat:43.081151,lon:-89.365311,direction:'eastbound'},
    {stopID:'1878',intersection:'Jennifer & Ingersoll',lat:43.081482,lon:-89.365249,direction:'westbound'},
];

export function formatBusTime(prdtm) {
    if (typeof prdtm !== 'string') {
        return '';
    }
    const match = prdtm.trim().match(/^\d{8}\s+(\d{1,2}):(\d{2})(?::\d{2})?$/);
    if (!match) {
        return '';
    }
    const hours24 = parseInt(match[1], 10);
    const minutes = match[2];
    if (Number.isNaN(hours24) || hours24 < 0 || hours24 > 23) {
        return '';
    }
    const period = hours24 >= 12 ? 'PM' : 'AM';
    const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
    return `${hours12}:${minutes} ${period}`;
}

export function isAfterHours(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Chicago',
        hour: 'numeric',
        hourCycle: 'h23',
    }).formatToParts(date);
    const hourPart = parts.find((part) => part.type === 'hour');
    const hour = hourPart ? parseInt(hourPart.value, 10) : -1;
    return hour >= 1 && hour < 5;
}

export default class TransitAPI {
    constructor(options = {}) {
        this.endpointBase = options.endpointBase || TRANSIT_API_ENDPOINT;
        this.devkey = options.devkey !== undefined ? options.devkey : TRANSIT_API_KEY;
        this.stop_details = undefined;
    }

    getArrivals = async (stopid, routeid) => {
        if (isAfterHours()) {
            return [];
        }

        const params = new URLSearchParams({
            format: 'json',
            key: this.devkey || '',
            stpid: String(stopid),
        });
        if (routeid) {
            params.set('rt', String(routeid));
        }
        const endpoint = `${this.endpointBase}?${params.toString()}`;

        try {
            const raw = await fetch(endpoint);
            if (raw.ok === false) {
                console.error(`API returned HTTP ${raw.status} for ${stopid}`);
                return [];
            }
            const result = await raw.json();
            const busTime = result && result['bustime-response'];

            if (!busTime) {
                console.error('API is returning an invalid response for ' + stopid);
                console.dir(result);
                return [];
            }

            if (busTime.error) {
                const errors = Array.isArray(busTime.error) ? busTime.error : [busTime.error];
                const hasFatalError = errors.some((err) => {
                    const msg = typeof err === 'string' ? err : err && err.msg;
                    return !NON_FATAL_BUSTIME_ERRORS.has(String(msg || '').trim());
                });
                if (hasFatalError) {
                    console.error('API is returning an error for ' + stopid);
                    console.dir(result);
                }
                if (!Array.isArray(busTime.prd)) {
                    return [];
                }
            }

            if (!Array.isArray(busTime.prd)) {
                return [];
            }

            return busTime.prd
                .filter((prd) => !CANCELLED_DYNAMIC_ACTIONS.has(Number(prd.dyn || 0)))
                .map((prd) => {
                    const dynamicAction = Number(prd.dyn || 0);
                    return {
                        routeID: prd.rtdd || prd.rt || '',
                        destination: prd.des || '',
                        minutes: prd.prdctdn === 'DUE'
                            ? 0
                            : (/^\d+$/.test(String(prd.prdctdn)) ? parseInt(prd.prdctdn, 10) : null),
                        arrivalTime: formatBusTime(prd.prdtm),
                        vehicleID: prd.vid || '',
                        delayed: Boolean(prd.dly) || prd.prdctdn === 'DLY' || dynamicAction === 14 || dynamicAction === 15,
                        dynamicAction,
                        flagstop: Number(prd.flagstop ?? 0),
                        passengerLoad: prd.psgld || '',
                        direction: prd.rtdir || '',
                    };
                });
        } catch (e) {
            if (MOCK_ON_ERROR) {
                return mock_route_data;
            } else {
                console.log('API call threw an error. Is the API down?');
                return [];
            }
        }
    }

    getStops = async () => {
        if (this.stop_details) {
            return this.stop_details;
        } else {
            try {
                const response = await fetch('/stops.json');
    
                if (!response.ok) {
                    console.log('ERROR: unable to load stop data');
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                const result = await response.json();
    
                if (Array.isArray(result)) { 
                    this.stop_details = result;
                    return result;
                } else {
                    console.error('JSON data is invalid. Expected an array.');
                    console.dir(result);
                    return [];
                }
            } catch (e) {
                if (MOCK_ON_ERROR) {
                    return mock_stop_data;
                } else {
                    console.error('Error fetching or parsing JSON:', e);
                    return [];
                }
            }
        }
    };

    getStopLocation = (stopid) => {
        return {};
    }

    
}
