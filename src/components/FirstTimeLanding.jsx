import React from 'react';
import { Link } from 'react-router';

import { Box, Button, Typography } from '@mui/material';
import BookmarkIcon from '@mui/icons-material/Bookmark';
import MoneyOffIcon from '@mui/icons-material/MoneyOff';
import InstallMobileIcon from '@mui/icons-material/InstallMobile';

import InstallPWA from './InstallPWA';
import { gaEvents } from '../analytics';

const highlights = [
    {
        icon: <BookmarkIcon aria-hidden="true" sx={{ color: '#BDF7C1' }} />,
        text: 'Choose your favorite Madison Metro stops and see minimalist real-time arrival estimates',
    },
    {
        icon: <MoneyOffIcon aria-hidden="true" sx={{ color: '#BDF7C1' }} />,
        text: '100% free to use',
    },
    {
        icon: <InstallMobileIcon aria-hidden="true" sx={{ color: '#BDF7C1' }} />,
        text: 'Install it as an app (PWA) for one-tap access from your home screen',
    },
];

// Compact landing page shown only to first-time visitors on `/`.
// Returning users bypass it entirely (see detectFirstVisit in bookmarks.jsx).
export default function FirstTimeLanding({ onGetStarted }) {
    const handleGetStarted = () => {
        gaEvents.buttonClick('get started');
        if (onGetStarted) {
            onGetStarted();
        }
    };

    return (
        <Box
            component="main"
            sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '100vh',
                bgcolor: '#1f355a',
                color: '#f0ebd8',
                px: 3,
                py: 4,
                boxSizing: 'border-box',
            }}
        >
            <Box sx={{ width: '100%', maxWidth: 420 }}>
                <Typography
                    variant="h4"
                    component="h1"
                    sx={{ fontWeight: 700, color: '#f0ebd8', textAlign: 'center', mb: 1 }}
                >
                    MadTransit
                </Typography>
                <Typography
                    variant="subtitle1"
                    sx={{ color: '#f0ebd8', textAlign: 'center', mb: 3, lineHeight: 1.5 }}
                >
                    Real-time Madison Metro bus arrivals, minus the clutter.
                </Typography>

                <Box
                    component="ul"
                    sx={{
                        listStyle: 'none',
                        m: 0,
                        mb: 3,
                        p: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                    }}
                >
                    {highlights.map(({ icon, text }) => (
                        <Box
                            component="li"
                            key={text}
                            sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}
                        >
                            {icon}
                            <Typography variant="body1" sx={{ color: '#f0ebd8', lineHeight: 1.5 }}>
                                {text}
                            </Typography>
                        </Box>
                    ))}
                </Box>

                <Button
                    variant="contained"
                    size="large"
                    fullWidth
                    onClick={handleGetStarted}
                    sx={{
                        bgcolor: '#BDF7C1',
                        color: '#1f355a',
                        fontWeight: 700,
                        fontSize: '1.125rem',
                        minHeight: 56,
                        textTransform: 'none',
                        '&:hover': { bgcolor: '#a5e8ab' },
                    }}
                >
                    Get Started
                </Button>

                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 0.5,
                        mt: 2,
                        textAlign: 'center',
                    }}
                >
                    <InstallPWA />
                    <Typography variant="body2" sx={{ color: '#f0ebd8' }}>
                        No install prompt (e.g. iPhone)?{' '}
                        <Link to="/about/" style={{ color: '#BDF7C1' }}>
                            See install instructions
                        </Link>
                    </Typography>
                </Box>
            </Box>
        </Box>
    );
}
