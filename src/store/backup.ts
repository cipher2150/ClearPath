import { z } from 'zod';
import { notify } from '../components/notify';
import type { Plan } from '../engine/types';
import { downloadFile } from '../lib/csv';
import { SCHEMA_VERSION } from './migrations';
import { describeIssue, planSchema } from './schema';

export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

const backupEnvelope = z.object({
  app: z.literal('clearpath'),
  schemaVersion: z.number().int().min(1),
  plan: z.unknown(),
});

export function buildBackup(plan: Plan, exportedAt = new Date()): string {
  return JSON.stringify({ app: 'clearpath', schemaVersion: SCHEMA_VERSION, exportedAt: exportedAt.toISOString(), plan }, null, 2);
}

export type BackupResult = { ok: true; plan: Plan } | { ok: false; error: string };

/** Trust boundary: a file chosen by the person. Never throws. */
export function parseBackup(text: string): BackupResult {
  if (text.length > MAX_BACKUP_BYTES) return { ok: false, error: 'This file is too large to be a ClearPath backup.' };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file isn't valid JSON." };
  }
  const envelope = backupEnvelope.safeParse(json);
  if (!envelope.success) return { ok: false, error: "This file isn't a ClearPath backup." };
  if (envelope.data.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, error: 'This backup comes from a newer version of ClearPath.' };
  }
  const plan = planSchema.safeParse(envelope.data.plan);
  if (!plan.success) return { ok: false, error: `This backup has invalid data (${describeIssue(plan.error)}).` };
  return { ok: true, plan: plan.data };
}

export function downloadBackup(plan: Plan): void {
  downloadFile(`clearpath-backup-${new Date().toISOString().slice(0, 10)}.json`, buildBackup(plan), 'application/json');
  notify('Backup downloaded');
}
