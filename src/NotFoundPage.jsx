import React from 'react';
import { Link } from 'react-router';
import { AppBar, Box, Button, Container, Toolbar, Typography } from '@mui/material';

export default function NotFoundPage() {
    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', bgcolor: '#ffffff', color: '#212121' }}>
            <title>Page Not Found — MadTransit</title>
            <meta name="robots" content="noindex" />

            <AppBar component="header" position="static" elevation={0} sx={{ bgcolor: '#1f355a' }}>
                <Toolbar>
                    <Typography variant="subtitle1" component="span" sx={{ color: '#f0ebd8', fontWeight: 600 }}>
                        MadTransit
                    </Typography>
                </Toolbar>
            </AppBar>

            <Container
                component="main"
                maxWidth="sm"
                sx={{
                    flexGrow: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    py: 6,
                    color: '#212121',
                }}
            >
                <Typography variant="h4" component="h1" sx={{ fontWeight: 700, color: '#1f355a', mb: 2 }}>
                    Page Not Found
                </Typography>
                <Typography variant="body1" sx={{ mb: 4, color: '#212121', lineHeight: 1.6 }}>
                    The page you are looking for does not exist. Check live Madison Metro bus arrivals or explore the stop map.
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'center' }}>
                    <Button
                        component={Link}
                        to="/"
                        variant="contained"
                        sx={{ bgcolor: '#1f355a', color: '#f0ebd8', '&:hover': { bgcolor: '#162744' } }}
                    >
                        View Bus Arrivals
                    </Button>
                    <Button
                        component={Link}
                        to="/map/"
                        variant="outlined"
                        sx={{ color: '#1f355a', borderColor: '#1f355a' }}
                    >
                        Explore Stop Map
                    </Button>
                </Box>
            </Container>

            <AppBar component="footer" position="static" color="primary" elevation={0} sx={{ bgcolor: '#1f355a' }}>
                <Toolbar variant="dense" sx={{ justifyContent: 'space-between' }}>
                    <Typography variant="subtitle2" sx={{ color: '#f0ebd8' }}>
                        <a href="mailto:feedback@madisonbus.org?subject=MadTransit feedback">feedback</a> <span>&#x1F64F;</span>
                    </Typography>
                    <Link to="/about/">about</Link>
                </Toolbar>
            </AppBar>
        </Box>
    );
}
