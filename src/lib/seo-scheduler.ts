import { runDueSchedules } from '@/lib/seo-auto-generator';

const globalForScheduler = globalThis as unknown as {
  __binovetSeoSchedulerStarted?: boolean;
};

export function startSeoAutoArticleScheduler() {
  if (globalForScheduler.__binovetSeoSchedulerStarted) return;
  globalForScheduler.__binovetSeoSchedulerStarted = true;

  // Poll every 60 seconds for due auto-article schedules
  const timer = setInterval(() => {
    runDueSchedules().catch((err) => {
      console.error('[SEO Scheduler] Error running due schedules:', err?.message || err);
    });
  }, 60_000);

  // Allow Node.js process to exit cleanly if needed
  if (typeof timer.unref === 'function') {
    timer.unref();
  }

  console.log('[SEO Scheduler] Background auto-article scheduler initialized (60s interval).');
}
