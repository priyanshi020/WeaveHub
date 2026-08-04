import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import env from './config/env.js';
import { notFound, errorHandler } from './middleware/error.js';
import { UPLOAD_DIR } from './middleware/upload.js';

import authRoutes from './routes/auth.routes.js';
import productRoutes from './routes/product.routes.js';
import cartRoutes from './routes/cart.routes.js';
import orderRoutes from './routes/order.routes.js';
import supplierRoutes from './routes/supplier.routes.js';
import onboardingRoutes from './routes/onboarding.routes.js';
import metaRoutes from './routes/meta.routes.js';
import aiRoutes from './routes/ai.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  if (env.trustProxy) app.set('trust proxy', 1);

  app.use(
    helmet({
      // Product and supplier imagery is served cross-origin to the SPA.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    })
  );

  const allowedOrigins = new Set(
    [env.clientUrl, 'http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173']
      .filter(Boolean)
  );

  app.use(
    cors({
      origin(origin, cb) {
        // No origin = same-origin, curl, or a mobile client — all fine.
        if (!origin || allowedOrigins.has(origin)) return cb(null, true);
        return cb(new Error(`Origin ${origin} is not allowed by CORS`));
      },
      credentials: true,
    })
  );

  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  if (!env.isProd) app.use(morgan('dev'));

  app.use(
    '/uploads',
    express.static(UPLOAD_DIR, {
      maxAge: '7d',
      setHeaders: (res) => res.set('Cross-Origin-Resource-Policy', 'cross-origin'),
    })
  );

  app.get('/api/health', (_req, res) =>
    res.json({
      success: true,
      service: 'weavehub-api',
      status: 'ok',
      env: env.nodeEnv,
      timestamp: new Date().toISOString(),
    })
  );

  app.use('/api/auth', authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/cart', cartRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/supplier', supplierRoutes);
  app.use('/api/onboarding', onboardingRoutes);
  app.use('/api/meta', metaRoutes);
  app.use('/api/ai', aiRoutes);

  /* Single-service deployment: serve the built SPA and let the client router
     own every non-API path. Skipped entirely in development. */
  // const clientDist = path.resolve(__dirname, '../../client/dist');
  // if (env.isProd) {
  //   app.use(express.static(clientDist, { maxAge: '1d' }));
  //   app.get(/^\/(?!api|uploads).*/, (_req, res) =>
  //     res.sendFile(path.join(clientDist, 'index.html'))
  //   );
  // }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export default createApp;
