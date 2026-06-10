import { scheduler } from "./scheduler";
import { logger } from "./logger";

export function initScheduler() {
  // Session cleanup — every hour
  scheduler.register({
    name: "session-cleanup",
    cronExpression: "0 * * * *",
    enabled: true,
    task: async () => {
      // The in-memory session-store auto-cleans every 24h.
      // This is a periodic heartbeat to confirm the scheduler is alive.
      logger.debug("[Scheduler] Session cleanup heartbeat");
    },
  });

  // Market signal scan — every 30 min
  scheduler.register({
    name: "market-scan",
    cronExpression: "*/30 * * * *",
    enabled: process.env.ENABLE_MARKET_SCAN === "true",
    task: async () => {
      try {
        const { executeCli } = await import("./cli-executor");
        const result = await executeCli(["signal", "list", "--limit", "8"]);
        if (result.ok) {
          logger.info(`[Scheduler] Market scan: ${Array.isArray(result.data) ? result.data.length : 0} signals`);
        }
      } catch (err: any) {
        logger.warn(`[Scheduler] Market scan skipped: ${err.message}`);
      }
    },
  });

  // Health log — every 5 min
  scheduler.register({
    name: "health-log",
    cronExpression: "*/5 * * * *",
    enabled: true,
    task: async () => {
      const { metrics } = await import("./metrics");
      const health = metrics.getHealth();
      logger.debug(`[Scheduler] Health: uptime=${Math.round(health.uptime)}s, mem=${Math.round(health.memory.heapUsed / 1024 / 1024)}MB`);
    },
  });

  scheduler.start();
}
