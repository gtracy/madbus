import React from 'react';
import { useState, useEffect } from 'react';

import { Box, Typography, LinearProgress } from '@mui/material';
import ArrowRight from '@mui/icons-material/ArrowRight';
import DirectionsBusIcon from '@mui/icons-material/DirectionsBus';
import SentimentVeryDissatisfiedIcon from '@mui/icons-material/SentimentVeryDissatisfied';
import TransitAPI from '../transit-api';
const transit = new TransitAPI();

const MAX_ARRIVALS_SHOWN = 20;
const MAX_MINUTES_SHOWN = 45;

const DELAYED_COLOR = '#a15c00';
const MUTED_COLOR = '#616161';
const CANCELED_COLOR = '#757575';

const prettyDestination = (destination) => {
    if (!destination) return '';
    let new_destination = destination.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    if (new_destination.includes("Via")) {
        const index = new_destination.indexOf("Via");
        new_destination = new_destination.slice(0, index) + "via" + new_destination.slice(index + 3);
    }

    return new_destination;
};

const isCanceled = (arrival) => arrival?.dynamicAction === 1 || arrival?.dynamicAction === 18;
const isDropOffOnly = (arrival) => arrival?.dynamicAction === 4 || arrival?.flagstop === 2;
const isBusFull = (arrival) => arrival?.passengerLoad === 'FULL';

const getHeroIndex = (routes) => {
    if (!routes || routes.length === 0) return -1;
    const activeIndex = routes.findIndex((r) => !isCanceled(r));
    return activeIndex !== -1 ? activeIndex : 0;
};

const getStatusCues = (arrival, { omitDelayed = false } = {}) => {
    if (!arrival || isCanceled(arrival)) return [];
    const cues = [];
    if (arrival.delayed && !omitDelayed) {
        cues.push({ label: 'Delayed', color: DELAYED_COLOR });
    }
    if (isDropOffOnly(arrival)) {
        cues.push({ label: 'Drop-off only', color: MUTED_COLOR });
    }
    if (isBusFull(arrival)) {
        cues.push({ label: 'Bus full', color: MUTED_COLOR });
    }
    return cues;
};

function StatusCues({ cues, centered = false }) {
    if (!cues || cues.length === 0) return null;
    return (
        <Box
            sx={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: centered ? 'center' : 'flex-start',
                gap: 1,
                mt: 0.25,
            }}
        >
            {cues.map((cue) => (
                <Typography
                    key={cue.label}
                    variant="caption"
                    sx={{
                        color: cue.color,
                        fontWeight: 500,
                        lineHeight: 1.2,
                    }}
                >
                    {cue.label}
                </Typography>
            ))}
        </Box>
    );
}

function ArrivalCountdown({ routes, heroIndex }) {
    const hero = heroIndex >= 0 ? routes[heroIndex] : null;
    const canceled = isCanceled(hero);

    let displayValue = null;
    let minuteLabel = '';
    let isWordStatus = false;

    if (hero) {
        if (canceled) {
            displayValue = 'canceled';
            isWordStatus = true;
        } else if (hero.minutes === 0) {
            displayValue = 'here!';
        } else if (hero.minutes === null || hero.minutes === undefined) {
            if (hero.delayed) {
                displayValue = 'delayed';
                isWordStatus = true;
            } else if (hero.arrivalTime) {
                displayValue = hero.arrivalTime;
                isWordStatus = true;
            }
        } else {
            displayValue = hero.minutes;
            minuteLabel = hero.minutes === 1 ? 'minute' : 'minutes';
        }
    }

    const cues = hero
        ? getStatusCues(hero, { omitDelayed: displayValue === 'delayed' })
        : [];

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
            {displayValue !== null
                ? <Box
                    sx={{
                        mt: 0,
                        mb: 2,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <Typography
                        variant="body2"
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            maxWidth: '60vw',
                            ...(canceled ? { color: CANCELED_COLOR, textDecoration: 'line-through' } : {}),
                        }}
                    >
                        Route {hero.routeID}<ArrowRight fontSize="small" sx={{ mx: 0.5 }}/>{prettyDestination(hero.destination)}
                    </Typography>

                    <StatusCues cues={cues} centered />

                    <Typography
                        variant="h1"
                        component="p"
                        sx={{
                            ...(isWordStatus ? { fontSize: { xs: '3.25rem', sm: '4.5rem' }, lineHeight: 1.1 } : {}),
                            ...(canceled ? { color: CANCELED_COLOR } : {}),
                            ...(displayValue === 'delayed' ? { color: DELAYED_COLOR } : {}),
                        }}
                    >
                        {displayValue}
                    </Typography>
                    {minuteLabel && <Typography variant="caption">{minuteLabel}</Typography>}
                </Box>
                : <Box
                    sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <SentimentVeryDissatisfiedIcon sx={{ height: 96, width: 96 }}/>
                    <Typography variant="subtitle1">no routes coming at this stop currently</Typography>
                </Box>
            }
        </Box>
    );
}

function UpcomingArrivals({ routes, heroIndex }) {
    let arrivals = [];
    let more_coming = false;

    routes.forEach((r, index) => {
        // skip the entry already displayed in ArrivalCountdown
        if (index === heroIndex) return;
        if (arrivals.length >= MAX_ARRIVALS_SHOWN - 1) {
            more_coming = true;
            return;
        }

        const canceled = isCanceled(r);
        const isDelayedUnknown = !canceled && (r.minutes === null || r.minutes === undefined) && r.delayed;
        const showClock = !canceled && typeof r.minutes === 'number' && r.minutes > MAX_MINUTES_SHOWN;
        const cues = getStatusCues(r, { omitDelayed: isDelayedUnknown });

        const key = `${r.routeID}.${r.minutes ?? 'na'}.${r.vehicleID || index}`;
        const rowTextSx = canceled ? { color: CANCELED_COLOR, textDecoration: 'line-through' } : {};

        let timeCell;
        if (canceled) {
            timeCell = (
                <Typography
                    variant="body2"
                    sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: CANCELED_COLOR }}
                >
                    Canceled
                </Typography>
            );
        } else if (r.minutes === 0) {
            timeCell = (
                <Typography
                    variant="h5"
                    sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                    here!
                </Typography>
            );
        } else if (isDelayedUnknown) {
            timeCell = (
                <Typography
                    variant="body2"
                    sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: DELAYED_COLOR, fontWeight: 500 }}
                >
                    delayed
                </Typography>
            );
        } else if (showClock) {
            timeCell = (
                <Typography
                    variant="body2"
                    sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                    {r.arrivalTime}
                </Typography>
            );
        } else if (typeof r.minutes === 'number') {
            timeCell = (
                <Typography
                    variant="h5"
                    sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                    {r.minutes} min
                </Typography>
            );
        } else {
            timeCell = (
                <Typography
                    variant="body2"
                    sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                    {r.arrivalTime || ''}
                </Typography>
            );
        }

        arrivals.push(
            <React.Fragment key={key}>
                <tr>
                    <td colSpan={4}>
                        <hr />
                    </td>
                </tr>
                <tr>
                    <td>
                        <Typography
                            variant="h6"
                            sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', ...rowTextSx }}
                        >
                            <DirectionsBusIcon fontSize="small" sx={{ mr: 0.5 }}/> {r.routeID}
                        </Typography>
                    </td>
                    <td>
                        <ArrowRight
                            fontSize="medium"
                            sx={{
                                minWidth: '30px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                ...(canceled ? { color: CANCELED_COLOR } : {}),
                            }}
                        />
                    </td>
                    <td>
                        <Typography variant="body2" sx={{ maxWidth: '40vw', ...rowTextSx }}>
                            {prettyDestination(r.destination)}
                        </Typography>
                        <StatusCues cues={cues} />
                    </td>
                    <td>
                        {timeCell}
                    </td>
                </tr>
            </React.Fragment>
        );
    });

    if (more_coming) {
        arrivals.push(
            <React.Fragment key="more-coming">
                <tr>
                    <td colSpan={4}>
                        <hr />
                    </td>
                </tr>
                <tr>
                    <td colSpan={4}>
                        <Typography
                            variant="subtitle2"
                            sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                        >
                            ... more coming ...
                        </Typography>
                    </td>
                </tr>
            </React.Fragment>
        );
    }

    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: 2,
                width: '100%',
            }}
        >
            <table aria-label="Upcoming bus arrivals">
                <tbody>
                    {arrivals}
                </tbody>
            </table>
        </Box>
    );
}

export default function Arrival({ activeStopID, refresh }) {
    const [arrivals, setArrivals] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        transit.getArrivals(activeStopID)
            .then((result) => {
                setArrivals(Array.isArray(result) ? result : []);
            })
            .catch(() => {
                console.error("error loading arrival data");
                setArrivals([]);
            })
            .finally(() => {
                setLoading(false);
            });
    }, [activeStopID, refresh]);

    const heroIndex = getHeroIndex(arrivals);

    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                marginTop: '3vh',
                width: '100%',
            }}
        >
            {loading ? (
                <LinearProgress sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%' }}/>
            ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
                    <ArrivalCountdown routes={arrivals} heroIndex={heroIndex}/>
                    <UpcomingArrivals routes={arrivals} heroIndex={heroIndex}/>
                </Box>
            )}
        </Box>
    );
}
