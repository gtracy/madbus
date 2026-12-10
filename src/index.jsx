import React from 'react';
import { createRoot } from 'react-dom/client';
import CssBaseline from '@mui/material/CssBaseline';
import './index.css';
import MadTransit from './MadTransit';
import * as serviceWorker from './serviceWorker';

const container = document.getElementById('root');
const root = createRoot(container);
root.render(
  <React.StrictMode>
    <CssBaseline />
    <MadTransit />
  </React.StrictMode>
);

// Unregister any legacy CRA service worker (Vite builds do not emit service-worker.js)
serviceWorker.unregister();
