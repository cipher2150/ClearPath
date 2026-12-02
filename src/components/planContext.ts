import { useOutletContext } from 'react-router';
import type { Plan } from '../engine/types';

/** Pages inside the app shell only render once a plan exists; the shell passes it down. */
export function usePlanContext(): Plan {
  return useOutletContext<Plan>();
}
