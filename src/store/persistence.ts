import { clear, get, set } from 'idb-keyval';
import { notify } from '../components/notify';
import { migrate, SCHEMA_VERSION } from './migrations';
import { persistedDataSchema, type PersistedData } from './schema';
import { clearHistory, useAppStore, type AppState } from './store';

export const STORAGE_KEY = 'clearpath';
/** Unreadable data is copied here before anything can overwrite it. */
export const UNREADABLE_KEY = 'clearpath:unreadable';
export const SAVE_DELAY_MS = 300;

export type LoadResult = { data: PersistedData | null; error: string | null };

export async function loadPersisted(): Promise<LoadResult> {
  let raw: unknown;
  try {
    raw = await get(STORAGE_KEY);
  } catch {
    return { data: null, error: "This browser blocked local storage, so changes can't be saved." };
  }
  if (raw === undefined) return { data: null, error: null };

  const migrated = migrate(raw);
  const parsed = migrated.ok ? persistedDataSchema.safeParse(migrated.data) : null;
  if (parsed?.success) return { data: parsed.data, error: null };

  await set(UNREADABLE_KEY, raw).catch(() => undefined);
  const reason = migrated.ok ? 'it failed validation' : migrated.error;
  return { data: null, error: `Saved data couldn't be loaded (${reason}). A copy was kept in this browser.` };
}

function snapshot(state: AppState): PersistedData {
  return {
    plan: state.plan,
    ui: { themeMode: state.themeMode, lastRoute: state.lastRoute },
    draft: state.setupDraft,
  };
}

export function savePersisted(data: PersistedData): Promise<void> {
  return set(STORAGE_KEY, { schemaVersion: SCHEMA_VERSION, data });
}

const persistedChanged = (a: AppState, b: AppState) =>
  a.plan !== b.plan || a.themeMode !== b.themeMode || a.lastRoute !== b.lastRoute || a.setupDraft !== b.setupDraft;

/** Saves 300 ms after the last change, and right away when the page is hidden. */
export function startAutosave(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    clearTimeout(timer);
    timer = undefined;
    savePersisted(snapshot(useAppStore.getState())).catch(() =>
      notify("Couldn't save to this browser's storage. Export a backup to keep your changes.", { severity: 'error' }),
    );
  };
  const unsubscribe = useAppStore.subscribe((state, prev) => {
    if (!persistedChanged(state, prev)) return;
    clearTimeout(timer);
    timer = setTimeout(flush, SAVE_DELAY_MS);
  });
  const onHide = () => {
    if (timer !== undefined) flush();
  };
  window.addEventListener('pagehide', onHide);
  return () => {
    unsubscribe();
    clearTimeout(timer);
    window.removeEventListener('pagehide', onHide);
  };
}

/** Loads saved data into the store, then starts autosaving. Invalid data never replaces the store. */
export async function hydrate(): Promise<void> {
  const { data, error } = await loadPersisted();
  useAppStore.setState({
    ...(data && {
      plan: data.plan,
      themeMode: data.ui.themeMode,
      lastRoute: data.ui.lastRoute,
      setupDraft: data.draft,
    }),
    hydrated: true,
  });
  clearHistory();
  if (error) notify(error, { severity: 'error' });
  startAutosave();
}

/** Removes every key ClearPath stored, then resets the store to defaults. */
export async function deleteAllData(): Promise<void> {
  await clear();
  useAppStore.getState().resetAll();
  clearHistory();
}
