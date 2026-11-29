'use strict';

const { createApp } = require('./src/app');
const { PORT } = require('./src/config');
const logger = require('./src/logger');

const SHUTDOWN_GRACE_MS = 8000;
const server = createApp();

server.listen(PORT, () => logger.info('Urban Air Quality Assistant listening', { port: PORT }));

/** Stop accepting connections on SIGTERM (Cloud Run scale-down) and exit once drained. */
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), SHUTDOWN_GRACE_MS).unref();
});
