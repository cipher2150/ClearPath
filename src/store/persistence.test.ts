import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { samplePlan } from '../engine/sample';
import { buildBackup, parseBackup } from './backup';
import { migrate, SCHEMA_VERSION } from './migrations';
import { hydrate, loadPersisted, startAutosave, STORAGE_KEY, UNREADABLE_KEY } from './persistence';
import { useAppStore } from './store';

const db = vi.hoisted(() => new Map<string, unknown>());

vi.mock('idb-keyval', () => ({
  get: async (key: string) => db.get(key),
  set: vi.fn(async (key: string, value: unknown) => void db.set(key, structuredClone(value))),
  clear: async () => db.clear(),
}));

const plan = samplePlan('2027-01');

beforeEach(() => {
  db.clear();
  useAppStore.getState().resetAll();
});

afterEach(() => vi.useRealTimers());

describe('migrations', () => {
  it('loads a v1 payload', async () => {
    db.set(STORAGE_KEY, { schemaVersion: 1, data: { plan } });
    const { data, error } = await loadPersisted();
    expect(error).toBeNull();
    expect(data?.plan).toEqual(plan);
    expect(data?.ui).toEqual({ themeMode: 'system', lastRoute: '/dashboard' });
    expect(data?.draft).toBeNull();
  });

  it('rejects payloads from the future or without a version', () => {
    expect(migrate({ schemaVersion: SCHEMA_VERSION + 1, data: {} }).ok).toBe(false);
    expect(migrate({ data: {} }).ok).toBe(false);
    expect(migrate({ schemaVersion: 1, data: 'not an object' }).ok).toBe(false);
  });
});

describe('persistence', () => {
  it('keeps the current data and a copy when stored data is invalid', async () => {
    const broken = { schemaVersion: SCHEMA_VERSION, data: { plan: { ...plan, debts: 'nope' } } };
    db.set(STORAGE_KEY, broken);
    useAppStore.getState().loadSample();
    const current = useAppStore.getState().plan;

    await hydrate();
    expect(useAppStore.getState().plan).toBe(current);
    expect(useAppStore.getState().hydrated).toBe(true);
    expect(db.get(UNREADABLE_KEY)).toEqual(broken);
  });

  it('hydrates valid data into the store', async () => {
    db.set(STORAGE_KEY, {
      schemaVersion: SCHEMA_VERSION,
      data: { plan, ui: { themeMode: 'dark', lastRoute: '/debts' }, draft: null },
    });
    await hydrate();
    expect(useAppStore.getState().plan).toEqual(plan);
    expect(useAppStore.getState().themeMode).toBe('dark');
    expect(useAppStore.temporal.getState().pastStates).toHaveLength(0);
  });

  it('saves once, 300 ms after the last change', async () => {
    vi.useFakeTimers();
    const stop = startAutosave();
    useAppStore.getState().loadSample();
    useAppStore.getState().setExtraMonthly(500);
    await vi.advanceTimersByTimeAsync(299);
    expect(db.has(STORAGE_KEY)).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const saved = db.get(STORAGE_KEY) as { schemaVersion: number; data: { plan: { scenarios: { extraMonthly: number }[] } } };
    expect(saved.schemaVersion).toBe(SCHEMA_VERSION);
    expect(saved.data.plan.scenarios[0].extraMonthly).toBe(500);
    stop();
  });
});

describe('backups', () => {
  it('round-trips a plan', () => {
    expect(parseBackup(buildBackup(plan))).toEqual({ ok: true, plan });
  });

  it('rejects invalid JSON and anything that is not a valid backup', () => {
    expect(parseBackup('{not json')).toEqual({ ok: false, error: "This file isn't valid JSON." });
    expect(parseBackup('{"app":"other","schemaVersion":1,"plan":{}}').ok).toBe(false);
    expect(parseBackup(JSON.stringify({ app: 'clearpath', schemaVersion: 99, plan })).ok).toBe(false);
    const badPlan = { ...plan, debts: [{ ...plan.debts[0], balance: -1 }] };
    const result = parseBackup(JSON.stringify({ app: 'clearpath', schemaVersion: 2, plan: badPlan }));
    expect(result).toEqual({ ok: false, error: expect.stringContaining('debts.0.balance') });
  });
});
