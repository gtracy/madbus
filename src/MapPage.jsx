import MapComponent from './components/Map';
import { Link } from 'react-router';

import { AppBar, Box, Toolbar, IconButton, Typography } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';

import { gaEvents } from './analytics';


export default function MapPage() {
    const handleDoneClick = () => {
        gaEvents.buttonClick("map page exit");
    };

    return (
        <div>
            <title>Madison Metro Bus Stop Map — MadTransit</title>
            <meta
                name="description"
                content="Explore all 1,684 Madison Metro Transit bus stops on an interactive map and bookmark your daily stops in MadTransit."
            />
            <link rel="canonical" href="https://madisonbus.org/map/" />

            <Box sx={{ flexGrow: 1 }}>
                <AppBar
                    component="header"
                    position="static"
                    elevation={0}
                >
                    <Toolbar sx={{ gap: 1 }}>
                        <IconButton
                            component={Link}
                            to="/"
                            aria-label="Back to bus arrivals"
                            onClick={handleDoneClick}
                        >
                            <ArrowBackIosNewIcon color="secondary" />
                        </IconButton>
                        <Typography
                            variant="h6"
                            component="h1"
                            sx={{ fontSize: '1.1rem', fontWeight: 600, color: 'text.primary' }}
                        >
                            Madison Metro Bus Stop Map
                        </Typography>
                    </Toolbar>
                </AppBar>
            </Box>
            <main>
                <MapComponent />
            </main>
        </div>
    );
}