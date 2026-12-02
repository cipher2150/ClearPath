import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { simulate } from '../engine/simulate';
import type { SimRequest, SimResponse } from '../worker/simulate.worker';

afterEach(cleanup);

/** jsdom has no Web Worker: run the same engine asynchronously, like the real worker does. */
class EngineWorker {
  onmessage: ((event: MessageEvent<SimResponse>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  postMessage(request: SimRequest) {
    setTimeout(() => {
      const response: SimResponse = { id: request.id, results: request.scenarios.map((s) => simulate(request.plan, s)) };
      this.onmessage?.(new MessageEvent('message', { data: response }));
    }, 0);
  }
  terminate() {
    this.onmessage = null;
  }
}

Object.assign(globalThis, { Worker: EngineWorker });

if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
