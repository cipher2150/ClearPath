import { compressToEncodedURIComponent } from 'lz-string';
import { describe, expect, it } from 'vitest';
import { samplePlan } from '../engine/sample';
import { buildShareUrl, MAX_SHARE_BYTES, parseShareHash } from './shareLink';

const plan = samplePlan('2027-01');
const hashOf = (value: unknown) => `#s=${compressToEncodedURIComponent(JSON.stringify(value))}`;

describe('share links', () => {
  it('round-trips a plan through the URL fragment', () => {
    const url = buildShareUrl(plan, 'https://clearpath.example');
    expect(url.startsWith('https://clearpath.example/#s=')).toBe(true);
    expect(parseShareHash(new URL(url).hash)).toEqual({ ok: true, plan });
  });

  it('rejects malformed links', () => {
    expect(parseShareHash('#other').ok).toBe(false);
    expect(parseShareHash('#s=').ok).toBe(false);
    expect(parseShareHash('#s=%%%not-lz%%%').ok).toBe(false);
    expect(parseShareHash(`#s=${compressToEncodedURIComponent('{oops')}`).ok).toBe(false);
  });

  it('rejects links that decode to more than 50 KB', () => {
    const result = parseShareHash(hashOf({ ...plan, padding: 'x'.repeat(MAX_SHARE_BYTES) }));
    expect(result).toEqual({ ok: false, error: 'This share link is too large to open.' });
  });

  it('rejects links whose data fails the schema', () => {
    const result = parseShareHash(hashOf({ ...plan, currency: 'XYZ' }));
    expect(result).toEqual({ ok: false, error: expect.stringContaining('currency') });
    expect(parseShareHash(hashOf({ ...plan, activeScenarioId: 'missing' })).ok).toBe(false);
  });
});
