// Parse runs/<id>/phases.log: lines of `<ISO time> START|END <phase> [loop]` (harness/contracts.md).
import * as fs from 'node:fs';
import * as path from 'node:path';

/** Written by tools/perf.ts and tools/screenshot.ts themselves, often inside a `build` phase. The rest are marked with run.ts. */
export const TOOL_PHASES = ['perf', 'screenshots'];

export interface PhaseEvent {
  time: number; // epoch ms
  kind: 'START' | 'END';
  phase: string;
  loop: number | null;
}

export interface PhaseSpan {
  phase: string;
  loop: number | null;
  start: number;
  end: number;
  open: boolean; // START with no matching END; end was taken from the fallback time
}

/** Loop token may be `2`, `02`, `loop-02` or `loop=2`. Anything without digits is ignored. */
function parseLoop(tok: string | undefined): number | null {
  if (!tok) return null;
  const m = tok.match(/(\d+)/);
  return m ? Number(m[1]) : null;
}

export function parsePhasesLog(text: string): PhaseEvent[] {
  const out: PhaseEvent[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^\s*PHASE:\s*/i, '').trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 3) continue;
    const time = Date.parse(parts[0]);
    const kind = parts[1].toUpperCase();
    if (Number.isNaN(time) || (kind !== 'START' && kind !== 'END')) continue;
    out.push({ time, kind, phase: parts[2].toLowerCase(), loop: parseLoop(parts[3]) });
  }
  return out.sort((a, b) => a.time - b.time);
}

/** Add a tool's own phase, once it is over: a tool that is killed leaves no START without an END. `loop` is "01" or "final", which has no number. */
export function recordPhase(runDir: string, phase: string, loop: string | null, start: Date, end = new Date()): void {
  const line = (t: Date, kind: string) => [t.toISOString().replace(/\.\d+Z$/, 'Z'), kind, phase, ...(loop && /^\d\d$/.test(loop) ? [loop] : [])].join(' ') + '\n';
  fs.appendFileSync(path.join(runDir, 'phases.log'), line(start, 'START') + line(end, 'END'));
}

/** Pair START/END per (phase, loop). An unmatched START is closed at `fallbackEnd`. */
export function phaseSpans(events: PhaseEvent[], fallbackEnd: number): PhaseSpan[] {
  const open = new Map<string, PhaseEvent>();
  const spans: PhaseSpan[] = [];
  for (const ev of events) {
    const key = `${ev.phase}|${ev.loop ?? ''}`;
    if (ev.kind === 'START') {
      const prev = open.get(key);
      if (prev) spans.push({ phase: prev.phase, loop: prev.loop, start: prev.time, end: ev.time, open: true });
      open.set(key, ev);
    } else {
      const st = open.get(key);
      if (st) {
        spans.push({ phase: ev.phase, loop: ev.loop, start: st.time, end: ev.time, open: false });
        open.delete(key);
      }
    }
  }
  for (const st of open.values()) {
    spans.push({ phase: st.phase, loop: st.loop, start: st.time, end: Math.max(st.time, fallbackEnd), open: true });
  }
  return spans.sort((a, b) => a.start - b.start);
}

/** Time window of each loop: earliest start to latest end of any phase tagged with that loop. */
export function loopWindows(spans: PhaseSpan[]): Map<number, [number, number]> {
  const w = new Map<number, [number, number]>();
  for (const s of spans) {
    if (s.loop === null) continue;
    const cur = w.get(s.loop);
    w.set(s.loop, cur ? [Math.min(cur[0], s.start), Math.max(cur[1], s.end)] : [s.start, s.end]);
  }
  return w;
}

export function loopAt(ts: number | null, windows: Map<number, [number, number]>): number | null {
  if (ts === null) return null;
  for (const [loop, [a, b]] of windows) if (ts >= a && ts <= b) return loop;
  return null;
}
