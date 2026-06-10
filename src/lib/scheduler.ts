import { logger } from "@/lib/logger";

interface ScheduledJob {
  name: string;
  cronExpression: string;
  task: () => Promise<void>;
  enabled: boolean;
}

class JobScheduler {
  private jobs = new Map<string, ScheduledJob>();
  private running = new Set<string>();
  private started = false;

  register(job: ScheduledJob): void {
    this.jobs.set(job.name, job);
  }

  async start(): Promise<void> {
    if (this.started) return;
    this.started = true;

    // Dynamic import to avoid bundling node-cron on client
    const cron = await import("node-cron");

    for (const [name, job] of this.jobs) {
      if (!job.enabled) continue;
      cron.default.schedule(job.cronExpression, async () => {
        if (this.running.has(name)) return;
        this.running.add(name);
        try {
          logger.debug(`[Scheduler] Running job: ${name}`);
          await job.task();
        } catch (err: any) {
          logger.error(`[Scheduler] ${name} failed:`, err.message);
        } finally {
          this.running.delete(name);
        }
      });
      logger.info(`[Scheduler] Registered: ${name} (${job.cronExpression})`);
    }
  }

  status(): Array<{ name: string; cron: string; enabled: boolean; running: boolean }> {
    return Array.from(this.jobs.values()).map((j) => ({
      name: j.name,
      cron: j.cronExpression,
      enabled: j.enabled,
      running: this.running.has(j.name),
    }));
  }
}

export const scheduler = new JobScheduler();
