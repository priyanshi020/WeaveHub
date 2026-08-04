import env from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import logger from './utils/logger.js';
import { activeProviderName, isAIProviderLive } from './services/ai/index.js';

async function bootstrap() {
  await connectDB();

  const app = createApp();
  const server = app.listen(env.port, () => {
    logger.success(`WeaveHub API listening on http://localhost:${env.port}`);
    logger.info(`Environment: ${env.nodeEnv}  •  CORS origin: ${env.clientUrl}`);
    logger.info(
      `AI writer: ${activeProviderName()}${
        isAIProviderLive() ? ' (LLM live)' : ' (local engine — set HUGGINGFACE_API_KEY to upgrade)'
      }`
    );
  });

  const shutdown = (signal) => {
    logger.warn(`${signal} received — shutting down`);
    server.close(() => process.exit(0));
    // Don't let a hung connection block the exit forever.
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled promise rejection:', reason);
  });
}

bootstrap().catch((err) => {
  logger.error('Failed to start server:', err);
  process.exit(1);
});
