import React from 'react';
import { Link } from 'react-router';
import { AppBar, Box, Button, Container, Divider, Toolbar, Typography } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import MapIcon from '@mui/icons-material/Map';

export const FAQ_ITEMS = [
    {
        question: 'What is MadTransit?',
        answer: 'MadTransit is a minimalist, commuter-built real-time bus arrival tracker for Madison Metro Transit in Madison, WI. It is designed to show your next bus countdown immediately without clutter or extra taps.',
    },
    {
        question: 'How do I find and bookmark Madison Metro bus stops?',
        answer: 'Open the stop picker in the top bar and select Add, or visit the interactive stop map to browse all 1,684 Madison Metro stops. Tap any stop marker on the map to bookmark it for one-tap access on the arrivals screen.',
    },
    {
        question: 'How often do arrival times update?',
        answer: 'Arrival countdowns refresh automatically every 30 seconds, tracked by the circular countdown timer in the top-right corner of the arrivals screen.',
    },
    {
        question: 'How do I install MadTransit on my phone?',
        answer: 'MadTransit is a Progressive Web App (PWA) you can add to your home screen without an app store. On iOS Safari, tap the Share button and choose Add to Home Screen. On Android Chrome, tap the browser menu (or the Install button in the footer) and choose Add to Home screen or Install app.',
    },
    {
        question: 'Does MadTransit require an account or track my bookmarks?',
        answer: 'No account or sign-in is required. Your bookmarked bus stops are stored locally in your browser using localStorage and stay on your device.',
    },
    {
        question: 'Is MadTransit affiliated with Madison Metro Transit?',
        answer: 'No. MadTransit is an independent, unofficial project built by a Madison commuter and is not affiliated with or endorsed by Madison Metro Transit or the City of Madison. Real-time arrival predictions and stop information are sourced from Madison Metro Transit public transit data.',
    },
];

const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map(({ question, answer }) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: {
            '@type': 'Answer',
            text: answer,
        },
    })),
};

export default function AboutPage() {
    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', bgcolor: '#ffffff', color: '#212121' }}>
            <title>About MadTransit — Madison Metro Bus Tracker FAQ</title>
            <meta
                name="description"
                content="Learn about MadTransit, a minimalist real-time Madison Metro bus arrival tracker for Madison, WI. Browse 1,684 stops, bookmark favorites, install as a PWA, and read FAQs."
            />
            <link rel="canonical" href="https://madisonbus.org/about/" />
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
            />

            <AppBar component="header" position="static" elevation={0} sx={{ bgcolor: '#1f355a' }}>
                <Toolbar sx={{ justifyContent: 'space-between' }}>
                    <Button
                        component={Link}
                        to="/"
                        startIcon={<ArrowBackIosNewIcon fontSize="small" />}
                        sx={{ color: '#f0ebd8', textTransform: 'none' }}
                    >
                        Arrivals
                    </Button>
                    <Typography variant="subtitle1" component="span" sx={{ color: '#f0ebd8', fontWeight: 600 }}>
                        MadTransit
                    </Typography>
                    <Button
                        component={Link}
                        to="/map/"
                        startIcon={<MapIcon fontSize="small" />}
                        sx={{ color: '#f0ebd8', textTransform: 'none' }}
                    >
                        Stop Map
                    </Button>
                </Toolbar>
            </AppBar>

            <Container component="main" maxWidth="md" sx={{ flexGrow: 1, py: 4, color: '#212121' }}>
                <Typography
                    variant="h4"
                    component="h1"
                    sx={{ fontWeight: 700, color: '#1f355a', mb: 2 }}
                >
                    About MadTransit
                </Typography>

                <Typography variant="body1" sx={{ mb: 3, lineHeight: 1.7, color: '#212121' }}>
                    MadTransit is a fast, minimalist real-time bus arrival tracker built for daily Madison Metro Transit
                    riders in Madison, Wisconsin. Pick from 1,684 Madison Metro stops on the interactive map, save your
                    commute stops locally, and get live arrival countdowns that refresh automatically every 30 seconds.
                </Typography>

                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mb: 4 }}>
                    <Button
                        component={Link}
                        to="/"
                        variant="contained"
                        sx={{ bgcolor: '#1f355a', color: '#f0ebd8', '&:hover': { bgcolor: '#162744' } }}
                    >
                        Live Bus Arrivals
                    </Button>
                    <Button
                        component={Link}
                        to="/map/"
                        variant="outlined"
                        sx={{ color: '#1f355a', borderColor: '#1f355a' }}
                    >
                        Browse All 1,684 Stops
                    </Button>
                </Box>

                <Divider sx={{ mb: 4 }} />

                <Typography
                    variant="h5"
                    component="h2"
                    sx={{ fontWeight: 700, color: '#1f355a', mb: 3 }}
                >
                    Frequently Asked Questions
                </Typography>

                <Box component="section" aria-label="Frequently Asked Questions" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {FAQ_ITEMS.map(({ question, answer }) => (
                        <Box key={question} component="article">
                            <Typography variant="h6" component="h3" sx={{ fontWeight: 600, color: '#1f355a', mb: 0.75 }}>
                                {question}
                            </Typography>
                            <Typography variant="body1" sx={{ lineHeight: 1.65, color: '#212121' }}>
                                {answer}
                            </Typography>
                        </Box>
                    ))}
                </Box>
            </Container>

            <AppBar component="footer" position="static" color="primary" elevation={0} sx={{ bgcolor: '#1f355a' }}>
                <Toolbar variant="dense" sx={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                    <Typography variant="subtitle2" sx={{ color: '#f0ebd8' }}>
                        <a href="mailto:feedback@madisonbus.org?subject=MadTransit feedback">feedback</a> <span>&#x1F64F;</span>
                    </Typography>
                    <Box component="nav" aria-label="Footer navigation" sx={{ display: 'flex', gap: 2 }}>
                        <Link to="/">arrivals</Link>
                        <Link to="/map/">stop map</Link>
                    </Box>
                </Toolbar>
            </AppBar>
        </Box>
    );
}
