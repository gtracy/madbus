import React from 'react';
import { Link } from 'react-router';
import { AppBar, Box, Button, Container, Divider, Toolbar, Typography } from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import MapIcon from '@mui/icons-material/Map';

import { FAQ_ITEMS, getFaqAnswerText } from './faqData';

export { FAQ_ITEMS };

const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
            '@type': 'Answer',
            text: getFaqAnswerText(item),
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
                    {FAQ_ITEMS.map(({ question, answer, steps, images }) => (
                        <Box key={question} component="article">
                            <Typography variant="h6" component="h3" sx={{ fontWeight: 600, color: '#1f355a', mb: 0.75 }}>
                                {question}
                            </Typography>
                            <Typography variant="body1" sx={{ lineHeight: 1.65, color: '#212121' }}>
                                {answer}
                            </Typography>
                            {steps && (
                                <Box component="ul" sx={{ mt: 1.25, mb: 0, pl: 3, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                                    {steps.map(({ label, text }) => (
                                        <Typography key={label} component="li" variant="body1" sx={{ lineHeight: 1.6, color: '#212121' }}>
                                            <strong>{label}:</strong> {text}
                                        </Typography>
                                    ))}
                                </Box>
                            )}
                            {images && (
                                <Box
                                    sx={{
                                        mt: 2,
                                        display: 'grid',
                                        gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                                        alignItems: 'start',
                                        gap: 2,
                                    }}
                                >
                                    {images.map(({ src, width, height, alt, caption }) => (
                                        <Box
                                            key={src}
                                            component="figure"
                                            sx={{
                                                m: 0,
                                                p: 1.5,
                                                border: '1px solid #e0e0e0',
                                                borderRadius: 2,
                                                bgcolor: '#fafafa',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: 1,
                                            }}
                                        >
                                            <Box
                                                component="img"
                                                src={src}
                                                width={width}
                                                height={height}
                                                alt={alt}
                                                loading="lazy"
                                                sx={{
                                                    width: '100%',
                                                    height: 'auto',
                                                    borderRadius: 1,
                                                    border: '1px solid #e5e7eb',
                                                    display: 'block',
                                                }}
                                            />
                                            <Typography component="figcaption" variant="caption" sx={{ color: '#4b5563', lineHeight: 1.4 }}>
                                                {caption}
                                            </Typography>
                                        </Box>
                                    ))}
                                </Box>
                            )}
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
