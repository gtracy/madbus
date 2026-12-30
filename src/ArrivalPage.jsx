import React, { useState, useEffect, useCallback } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';

import { AppBar, Box, Toolbar, IconButton, Typography } from '@mui/material';

import RefreshTimer from './components/RefreshTimer';
import StopList from './components/StopList';
import Arrival from './components/Arrival';
import InstallPWA from './components/InstallPWA';
import FirstTimeLanding from './components/FirstTimeLanding';
import { useBookmarks } from './bookmarks';

const srOnlySx = {
    position: 'absolute',
    width: '1px',
    height: '1px',
    padding: 0,
    margin: '-1px',
    overflow: 'hidden',
    clip: 'rect(0, 0, 0, 0)',
    whiteSpace: 'nowrap',
    border: 0,
};

export default function ArrivalPage() {
    const { stopCode } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const { bookmarks, isFirstVisit, completeOnboarding } = useBookmarks();
    const defaultStopID = bookmarks && bookmarks.length > 0 ? bookmarks[0].stop_code : '2389';
    const stateStopID = location.state?.stopID;
    const [activeStopID, setActiveStopID] = useState(stopCode || stateStopID || defaultStopID);
    const [refreshFlag, setRefreshFlag] = useState(false);

    useEffect(() => {
        if (stopCode) {
            setActiveStopID(stopCode);
        } else if (stateStopID) {
            setActiveStopID(stateStopID);
        } else {
            setActiveStopID((prev) =>
                bookmarks.some((b) => b.stop_code === prev) ? prev : defaultStopID
            );
        }
    }, [stopCode, stateStopID, bookmarks, defaultStopID]);

    const handleStopSelection = useCallback((nextStopID) => {
        setActiveStopID(nextStopID);
        if (stopCode) {
            navigate('/', { state: { stopID: nextStopID } });
        }
    }, [stopCode, navigate]);

    const handleRefresh = useCallback(() => {
        setRefreshFlag((prev) => !prev);
    }, []);

    const pageTitle = stopCode
        ? `Stop #${stopCode} Bus Arrivals — MadTransit`
        : 'MadTransit — Real-Time Madison Metro Bus Arrivals';
    const pageDescription = stopCode
        ? `Real-time Madison Metro bus arrival times for stop #${stopCode} in Madison, WI.`
        : 'Real-time Madison Metro bus arrival countdowns for Madison, WI. Bookmark your favorite stops and check live arrival times.';
    // Stop pages are intentionally excluded from the index. They carry
    // noindex only (no canonical) so Google doesn't get the conflicting
    // "noindex + canonical" signal. The home route keeps its self-canonical.

    // First-time visitors on `/` get the compact landing page; returning
    // users and deep links (/stop/:stopCode) go straight to arrivals.
    // SEO metadata is identical either way.
    if (!stopCode && isFirstVisit) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', backgroundColor: '#1f355a' }}>
                <title>{pageTitle}</title>
                <meta name="description" content={pageDescription} />
                <link rel="canonical" href="https://madisonbus.org/" />
                <FirstTimeLanding onGetStarted={completeOnboarding} />
            </div>
        );
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', backgroundColor: '#ffffff' }}>
            <title>{pageTitle}</title>
            <meta name="description" content={pageDescription} />
            {stopCode
                ? <meta name="robots" content="noindex, follow" />
                : <link rel="canonical" href="https://madisonbus.org/" />}

            <AppBar
                component="header"
                position="fixed"
                elevation={0}
            >
                <Toolbar sx={{ padding: 0, margin: 0, justifyContent: 'space-between' }}>
                    <StopList
                        activeStopID={activeStopID}
                        handleSelection={handleStopSelection}
                    />
                    <IconButton aria-label="Refresh bus arrivals">
                        <RefreshTimer handleRefresh={handleRefresh} />
                    </IconButton>
                </Toolbar>
            </AppBar>

            <Box
                component="main"
                sx={{ flexGrow: 1, maxHeight: '92vh', overflowY: 'auto', paddingTop: '70px', bgcolor: '#ffffff', color: '#212121' }}
            >
                <Typography component="h1" sx={srOnlySx}>
                    {stopCode
                        ? `MadTransit — Stop #${stopCode} Real-Time Madison Metro Bus Arrivals`
                        : 'MadTransit — Real-Time Madison Metro Bus Arrivals'}
                </Typography>
                <Arrival activeStopID={activeStopID} refresh={refreshFlag} />
            </Box>

            <AppBar component="footer" position="fixed" color="primary" sx={{ top: 'auto', bottom: 0 }}>
                <Toolbar
                    variant="dense"
                    sx={{ padding: 0, paddingLeft: 1, margin: 0, justifyContent: 'space-between' }}
                >
                    <Typography variant="subtitle2" sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <span>
                            <a href="mailto:feedback@madisonbus.org?subject=MadTransit feedback">feedback</a> <span>&#x1F64F;</span>
                        </span>
                        <Link to="/about/">about</Link>
                    </Typography>

                    <InstallPWA />
                </Toolbar>
            </AppBar>
        </div>
    );
}