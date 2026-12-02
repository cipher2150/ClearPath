import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import type { Plan } from '../engine/types';
import { describeIssue, planSchema } from '../store/schema';

export const SHARE_PREFIX = '#s=';
export const MAX_SHARE_BYTES = 50 * 1024;
/** Compressed JSON is shorter than the JSON itself, so longer input is rejected before decompressing. */
const MAX_ENCODED_LENGTH = MAX_SHARE_BYTES;

const byteLength = (text: string) => new TextEncoder().encode(text).length;

/** The plan lives in the URL fragment, which browsers never send to a server. */
export function buildShareUrl(plan: Plan, origin: string): string {
  return `${origin}/${SHARE_PREFIX}${compressToEncodedURIComponent(JSON.stringify(plan))}`;
}

export function shareSizeBytes(plan: Plan): number {
  return byteLength(JSON.stringify(plan));
}

export const isShareHash = (hash: string) => hash.startsWith(SHARE_PREFIX);

export type ShareResult = { ok: true; plan: Plan } | { ok: false; error: string };

/** Trust boundary: anyone can craft a link. Never throws. */
export function parseShareHash(hash: string): ShareResult {
  if (!isShareHash(hash)) return { ok: false, error: "This isn't a ClearPath share link." };
  const encoded = hash.slice(SHARE_PREFIX.length);
  if (encoded.length > MAX_ENCODED_LENGTH) return { ok: false, error: 'This share link is too large to open.' };

  let json: string | null;
  try {
    json = decompressFromEncodedURIComponent(encoded);
  } catch {
    json = null;
  }
  if (!json) return { ok: false, error: 'This share link is damaged or incomplete. Ask for a fresh link.' };
  if (byteLength(json) > MAX_SHARE_BYTES) return { ok: false, error: 'This share link is too large to open.' };

  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { ok: false, error: 'This share link is damaged or incomplete. Ask for a fresh link.' };
  }
  const plan = planSchema.safeParse(data);
  if (!plan.success) return { ok: false, error: `This share link has invalid data (${describeIssue(plan.error)}).` };
  return { ok: true, plan: plan.data };
}
