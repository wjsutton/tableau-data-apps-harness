// Notices that the computer slept (a closed laptop lid), so a timeout or a slow load isn't blamed on Tableau.

const SLEPT_MS = 30_000; // a late timer is normal; this late is not

/** Reports a wall-clock jump well beyond the timer's period. Returns stop(), which checks once more; it also runs on exit. */
export function watchSleep(report: (message: string) => void, { now = Date.now, everyMs = 5_000 } = {}): () => void {
  let last = now();
  const check = () => {
    const t = now();
    const slept = t - last - everyMs;
    last = t;
    if (slept > SLEPT_MS) report(`the computer slept for about ${Math.max(1, Math.round(slept / 60_000))} min; timings and failures around now are not Tableau's fault`);
  };
  const timer = setInterval(check, everyMs).unref();
  const stop = () => {
    process.off('exit', stop);
    clearInterval(timer);
    check();
    last = Infinity; // a second stop() reports nothing
  };
  process.once('exit', stop); // on waking, a timeout can end the run before the timer fires
  return stop;
}
