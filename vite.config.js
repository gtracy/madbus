import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function notFoundForMissingWellKnownAndJson() {
  const createMiddleware = (staticDir) => (req, res, next) => {
    let pathname = (req.url || '').split('?')[0];
    try {
      pathname = decodeURIComponent(pathname);
    } catch {
      return next();
    }
    if (!pathname.startsWith('/.well-known/') && !pathname.endsWith('.json')) {
      return next();
    }

    const candidate = path.resolve(staticDir, `.${pathname}`);
    const isWithinDir = candidate.startsWith(`${staticDir}${path.sep}`);
    if (isWithinDir && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return next();
    }

    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Not Found');
  };

  return {
    name: 'not-found-for-missing-well-known-and-json',
    configureServer(server) {
      const publicDir = path.resolve(server.config.root, server.config.publicDir || 'public');
      server.middlewares.use(createMiddleware(publicDir));
    },
    configurePreviewServer(server) {
      const outDir = path.resolve(server.config.root, server.config.build.outDir || 'build');
      server.middlewares.use(createMiddleware(outDir));
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [
      react(),
      notFoundForMissingWellKnownAndJson(),
    ],
    server: {
      proxy: {
        '/bustime': {
          target: 'https://metromap.cityofmadison.com',
          changeOrigin: true,
        },
      },
    },
    build: {
      outDir: 'build',
      emptyOutDir: true,
    },
    define: {
      'process.env.REACT_APP_TRANSIT_API_KEY': JSON.stringify(env.REACT_APP_TRANSIT_API_KEY || ''),
      'process.env.REACT_APP_GOOGLE_MAPS_STYLE_ID': JSON.stringify(env.REACT_APP_GOOGLE_MAPS_STYLE_ID || ''),
      'process.env.REACT_APP_GOOGLE_MAPS_API_KEY': JSON.stringify(env.REACT_APP_GOOGLE_MAPS_API_KEY || ''),
      'process.env.NODE_ENV': JSON.stringify(mode === 'production' ? 'production' : 'development'),
      'process.env.PUBLIC_URL': JSON.stringify(''),
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/setupTests.js',
    },
  };
});
