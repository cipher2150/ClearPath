import { simulate } from '../engine/simulate';
import type { Plan, Result, Scenario } from '../engine/types';

export interface SimRequest {
  id: number;
  plan: Plan;
  scenarios: Scenario[];
}

export interface SimResponse {
  id: number;
  results: Result[];
}

// A dedicated worker's global scope has the same onmessage/postMessage shape as a Worker handle.
const scope = self as unknown as Worker;

scope.onmessage = (event: MessageEvent<SimRequest>) => {
  const { id, plan, scenarios } = event.data;
  const response: SimResponse = { id, results: scenarios.map((s) => simulate(plan, s)) };
  scope.postMessage(response);
};
