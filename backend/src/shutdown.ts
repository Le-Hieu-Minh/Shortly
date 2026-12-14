import { logger } from './infrastructure/logger/logger.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

/**
 * Chạy các bước dọn dẹp một lần khi nhận SIGTERM/SIGINT, theo thứ tự, rồi thoát.
 * Timeout cứng bảo đảm process vẫn thoát kể cả khi một bước bị treo.
 */
export function registerGracefulShutdown(name: string, steps: Array<() => Promise<unknown>>) {
  let shuttingDown = false;

  const shutdown = async (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, `${name} shutting down`);

    const timer = setTimeout(() => {
      logger.error(`${name} shutdown timed out, forcing exit`);
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    timer.unref();

    let exitCode = 0;
    for (const step of steps) {
      try {
        await step();
      } catch (error) {
        exitCode = 1;
        logger.error({ err: error }, `${name} shutdown step failed`);
      }
    }
    logger.info(`${name} stopped`);
    process.exit(exitCode);
  };

  process.once('SIGTERM', (signal) => void shutdown(signal));
  process.once('SIGINT', (signal) => void shutdown(signal));
}
