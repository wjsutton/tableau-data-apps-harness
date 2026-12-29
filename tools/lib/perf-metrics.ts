// What tools/perf.ts measures, its thresholds (this is their only home) and the maths. Pure, so it can be unit tested.
// Thresholds were read from the source pages on 2026-12-13.

export type Rating = 'good' | 'needs improvement' | 'poor';
/** Who can fix a slow result. "both": the app picks the fields and rows, Tableau runs the query. */
export type Owner = 'tableau' | 'app' | 'both';

export interface MetricDef {
  label: string;
  unit: 's' | '';
  owner: Owner;
  good: number; // at or below = good
  poor: number; // above = poor
  basis: 'standard' | 'own'; // "own" = our choice, not an industry standard
  source: string;
  why?: string; // how a standard was applied, or the reasoning for our own threshold
}

const NNG = 'https://www.nngroup.com/articles/response-times-3-important-limits/';
const LCP = 'https://web.dev/articles/lcp';
const FROM_APP = "web.dev's page threshold, applied to the app's own frame and timed from when that frame starts loading";

export const METRICS = {
  data_ready: {
    label: 'Page start to data drawn', unit: 's', owner: 'both', good: 5, poor: 10, basis: 'own', source: NNG,
    why: "good = LCP's 2.5 s twice, because Tableau's page has to load before the app's page; poor = NN/g's 10 s limit for holding attention",
  },
  page_lcp: {
    label: 'LCP, whole page', unit: 's', owner: 'both', good: 2.5, poor: 4, basis: 'standard', source: LCP,
    why: 'largest text or image in any frame, timed from page start. Canvas and SVG charts never count towards LCP',
  },
  tableau_load: {
    label: 'Tableau load, before the app starts', unit: 's', owner: 'tableau', good: 2.5, poor: 4, basis: 'own', source: LCP,
    why: "no standard covers a host page; we give Tableau's page the same limits LCP gives any page",
  },
  app_ttfb: { label: 'App TTFB', unit: 's', owner: 'tableau', good: 0.8, poor: 1.8, basis: 'standard', source: 'https://web.dev/articles/ttfb', why: `${FROM_APP}; Tableau hosts the app's files` },
  app_fcp: { label: 'App FCP', unit: 's', owner: 'app', good: 1.8, poor: 3, basis: 'standard', source: 'https://web.dev/articles/fcp', why: FROM_APP },
  app_lcp: { label: 'App LCP', unit: 's', owner: 'app', good: 2.5, poor: 4, basis: 'standard', source: LCP, why: FROM_APP },
  app_title: {
    label: 'App start to title seen', unit: 's', owner: 'app', good: 1.8, poor: 3, basis: 'own', source: 'https://web.dev/articles/fcp',
    why: "FCP's limits, for the first visible h1: FCP itself also counts a line that says it is loading",
  },
  app_cls: { label: 'App CLS during load', unit: '', owner: 'app', good: 0.1, poor: 0.25, basis: 'standard', source: 'https://web.dev/articles/cls', why: 'layout shifts inside the app frame only' },
  app_tbt: {
    label: 'App TBT', unit: 's', owner: 'app', good: 0.15, poor: 0.35, basis: 'standard',
    source: 'https://developer.chrome.com/docs/lighthouse/performance/lighthouse-total-blocking-time',
    why: "Lighthouse's desktop limits. Counted from app FCP to data drawn; the CPU isn't throttled, so it depends on the machine",
  },
  query_time: {
    label: 'Query time', unit: 's', owner: 'both', good: 1, poor: 4, basis: 'own', source: NNG,
    why: "there is no recognised standard for dashboard query time; good = NN/g's 1 s limit for an unbroken train of thought; poor = LCP's 4 s, since a slower query fails LCP's limit on its own",
  },
  interaction_inp: {
    label: 'Click to next frame (INP)', unit: 's', owner: 'app', good: 0.2, poor: 0.5, basis: 'standard', source: 'https://web.dev/articles/inp',
    why: 'one scripted click, so this is that interaction, not the worst of a real visit',
  },
  interaction_update: {
    label: 'Click to updated view', unit: 's', owner: 'both', good: 1, poor: 4, basis: 'own', source: NNG,
    why: 'includes any query the click starts, so it uses the query time limits',
  },
} satisfies Record<string, MetricDef>;

export type MetricId = keyof typeof METRICS;

/** Consecutive parts of data_ready, plus the two halves of the query. They explain the result and aren't rated. */
export const PHASES = {
  tableau_load: "Page start to app frame start: Embedding API, sign-in, Tableau's own page and session",
  app_files: 'App frame start to first Extensions API call: download and run the HTML, CSS and JS',
  api_setup: 'First Extensions API call to query sent: initializeAsync, finding the data source',
  query: 'Query sent to result back in the app',
  query_wait: '  of which waiting for the first byte (Tableau running the query)',
  query_download: '  of which receiving the rows',
  render: 'Result back to data drawn: reshape the rows and draw',
} as const;

export type PhaseId = keyof typeof PHASES;
export type Sample = { metrics: Partial<Record<MetricId, number>>; phases: Partial<Record<PhaseId, number>>; queries: number; query_kb: number | null };

/** Percentile with linear interpolation between ranks (the common "type 7"). */
export function percentile(values: number[], p: number): number {
  if (!values.length) throw new Error('percentile of no values');
  const v = [...values].sort((a, b) => a - b);
  const rank = (v.length - 1) * p;
  const lo = Math.floor(rank);
  return v[lo] + (v[Math.ceil(rank)] - v[lo]) * (rank - lo);
}

export function rate(value: number, { good, poor }: Pick<MetricDef, 'good' | 'poor'>): Rating {
  return value <= good ? 'good' : value <= poor ? 'needs improvement' : 'poor';
}

const ORDER: Rating[] = ['good', 'needs improvement', 'poor'];
export function worst(ratings: Rating[]): Rating | null {
  return ratings.length ? ORDER[Math.max(...ratings.map((r) => ORDER.indexOf(r)))] : null;
}

/** CLS: the largest burst of shifts less than 1 s apart, each burst at most 5 s long. Times in ms. */
export function clsOf(shifts: { t: number; value: number }[]): number {
  let max = 0, sum = 0, first = -Infinity, prev = -Infinity;
  for (const { t, value } of shifts) {
    if (t - prev >= 1000 || t - first >= 5000) [sum, first] = [0, t];
    sum += value;
    prev = t;
    max = Math.max(max, sum);
  }
  return max;
}

/** TBT: the part of each long task over 50 ms, counting only the time between from and to. Times in ms. */
export function tbtOf(tasks: { t: number; duration: number }[], from: number, to: number): number {
  return tasks.reduce((sum, { t, duration }) => sum + Math.max(0, Math.min(t + duration, to) - Math.max(t, from) - 50), 0);
}

/**
 * The queries behind the first view: those answered before it was drawn. An app may send more after that (or still be
 * waiting for them), and those don't count. null: nothing had come back yet. Times in ms.
 */
export function firstViewQueries(queries: { sent: number; answered?: number }[], drawn: number) {
  const used = queries.filter((q) => q.answered !== undefined && q.answered <= drawn);
  if (!used.length) return null;
  return { count: used.length, sent: Math.min(...used.map((q) => q.sent)), answered: Math.max(...used.map((q) => q.answered!)) };
}

const round = (n: number, unit: 's' | '') => Number(n.toFixed(unit ? 2 : 3));

export function spread(values: number[], unit: 's' | '' = 's') {
  return {
    median: round(percentile(values, 0.5), unit),
    p75: round(percentile(values, 0.75), unit),
    min: round(Math.min(...values), unit),
    max: round(Math.max(...values), unit),
    n: values.length,
  };
}

/** Rate every metric at p75 (before rounding). The overall result is the worst rating; by_owner says who can fix it. */
export function summarise(samples: Sample[]) {
  const pick = <K extends 'metrics' | 'phases'>(kind: K, id: string) => samples.map((s) => (s[kind] as Record<string, number>)[id]).filter((v) => v !== undefined);
  const ids = (Object.keys(METRICS) as MetricId[]).filter((id) => pick('metrics', id).length);
  const metrics = ids.map((id) => {
    const def: MetricDef = METRICS[id];
    const values = pick('metrics', id);
    return { id, ...def, ...spread(values, def.unit), rating: rate(percentile(values, 0.75), def) };
  });
  const phases = (Object.keys(PHASES) as PhaseId[]).filter((id) => pick('phases', id).length).map((id) => ({ id, label: PHASES[id].trim(), ...spread(pick('phases', id)) }));
  const rating = worst(metrics.map((m) => m.rating));
  const of = (owner: Owner) => worst(metrics.filter((m) => m.owner === owner).map((m) => m.rating));
  return {
    overall: { rating, because: metrics.filter((m) => m.rating === rating).map((m) => m.id), by_owner: { tableau: of('tableau'), app: of('app'), both: of('both') } },
    metrics,
    phases,
  };
}
