import { z } from 'zod';

/**
 * Version history of the stored payload {schemaVersion, data}:
 * v1: data = { plan }.
 * v2: data = { plan, ui: { themeMode, lastRoute }, draft } (UI preferences and the setup draft).
 */
export const SCHEMA_VERSION = 2;

const envelopeSchema = z.object({ schemaVersion: z.number().int().min(1), data: z.unknown() });

const v1Schema = z.object({ plan: z.unknown() });

const migrations: Record<number, (data: unknown) => unknown> = {
  1: (data) => ({
    plan: v1Schema.parse(data).plan ?? null,
    ui: { themeMode: 'system', lastRoute: '/dashboard' },
    draft: null,
  }),
};

export type MigrationResult = { ok: true; data: unknown } | { ok: false; error: string };

/** Upgrades a stored payload to the current version. The result still needs schema validation. */
export function migrate(payload: unknown): MigrationResult {
  const envelope = envelopeSchema.safeParse(payload);
  if (!envelope.success) return { ok: false, error: 'Saved data is missing its version.' };
  let { schemaVersion: version, data } = envelope.data;
  if (version > SCHEMA_VERSION) {
    return { ok: false, error: 'Saved data comes from a newer version of ClearPath. Reload to update.' };
  }
  try {
    for (; version < SCHEMA_VERSION; version++) data = migrations[version](data);
  } catch {
    return { ok: false, error: `Saved data could not be upgraded from version ${version}.` };
  }
  return { ok: true, data };
}
