import { useEffect, useRef, useState } from 'react';
import type { Plan, Result, Scenario } from '../engine/types';
import type { SimRequest, SimResponse } from './simulate.worker';

interface Settled {
  plan: Plan;
  scenarios: readonly Scenario[];
  results: Result[];
}

export interface Simulation {
  /** Results for the latest settled request, one per scenario; null before the first one arrives. */
  results: Result[] | null;
  /** True while the inputs differ from the ones the shown results belong to. */
  computing: boolean;
  error: string | null;
}

/**
 * Runs scenarios in a module worker. Each job carries a request id and only the latest id
 * is accepted, so stale results never land; the previous results stay on screen meanwhile.
 * Callers must memoize `scenarios`, since a new array posts a new job.
 */
export function useSimulation(plan: Plan | null, scenarios: readonly Scenario[]): Simulation {
  const workerRef = useRef<Worker | null>(null);
  const latest = useRef<{ id: number; plan: Plan; scenarios: readonly Scenario[] } | null>(null);
  const [settled, setSettled] = useState<Settled | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const worker = new Worker(new URL('./simulate.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<SimResponse>) => {
      const job = latest.current;
      if (!job || event.data.id !== job.id) return;
      setSettled({ plan: job.plan, scenarios: job.scenarios, results: event.data.results });
      setError(null);
    };
    worker.onerror = () => setError('The calculation failed. Try changing a value or reloading.');
    workerRef.current = worker;
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!plan || !workerRef.current) return;
    const id = (latest.current?.id ?? 0) + 1;
    latest.current = { id, plan, scenarios };
    const request: SimRequest = { id, plan, scenarios: [...scenarios] };
    workerRef.current.postMessage(request);
  }, [plan, scenarios]);

  return {
    results: settled?.results ?? null,
    computing: plan !== null && (settled?.plan !== plan || settled?.scenarios !== scenarios),
    error,
  };
}
