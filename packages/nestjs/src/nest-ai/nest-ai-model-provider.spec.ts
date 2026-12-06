import { providerError } from '@nestjs/ai/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { retryAfter, retryBackoff } from './nest-ai-model-provider.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the agent's copy of @nestjs/ai's retry backoff", () => {
  it("honours the provider's retry-after before a custom backoff function", () => {
    const custom = vi.fn(() => 7);
    const { backoff } = retryBackoff(custom);

    const limited = providerError(429, { responseHeaders: { 'retry-after': '2' } });
    expect(backoff(1, limited)).toBe(2_000);
    expect(custom).not.toHaveBeenCalled();

    const error = providerError(503);
    expect(backoff(2, error)).toBe(7);
    expect(custom).toHaveBeenCalledWith(2, error);
  });

  it('defaults to no jitter when the backoff does not grow (factor 1)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { backoff } = retryBackoff({ delay: 100, factor: 1 });

    expect(backoff(1, providerError(503))).toBe(100);
    expect(backoff(3, providerError(503))).toBe(100);
  });

  it('defaults to full jitter when the backoff grows', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);

    expect(retryBackoff({ delay: 100 }).backoff(2, providerError(503))).toBe(100);
    expect(retryBackoff({ delay: 100, factor: 3 }).backoff(2, providerError(503))).toBe(150);
  });

  it('keeps the jitter the application sets, whatever the factor', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);

    const full = retryBackoff({ delay: 100, factor: 1, jitter: 'full' });
    expect(full.backoff(1, providerError(503))).toBe(50);
    const none = retryBackoff({ delay: 100, factor: 2, jitter: 'none' });
    expect(none.backoff(2, providerError(503))).toBe(200);
  });

  it('caps retry-after waits at the default maxDelay with a custom function, else the configured one', () => {
    expect(retryBackoff(() => 1).maxDelay).toBe(30_000);
    expect(retryBackoff({ maxDelay: '5s' }).maxDelay).toBe(5_000);
  });
});

describe("the agent's copy of @nestjs/ai's retry-after", () => {
  const NOW = Date.UTC(2026, 11, 6, 0, 0, 0);
  let tz: string | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    // Away from GMT, so a date read in the local time zone is off by hours.
    tz = process.env.TZ;
    process.env.TZ = 'America/Sao_Paulo';
  });

  afterEach(() => {
    vi.useRealTimers();
    if (tz === undefined) Reflect.deleteProperty(process.env, 'TZ');
    else process.env.TZ = tz;
  });

  const delayOf = (value: string) =>
    retryAfter(providerError(429, { responseHeaders: { 'Retry-After': value } }));

  it('reads seconds and retry-after-ms', () => {
    expect(delayOf('3')).toBe(3_000);
    const ms = providerError(429, { responseHeaders: { 'retry-after-ms': '250' } });
    expect(retryAfter(ms)).toBe(250);
  });

  it('reads an IMF-fixdate', () => {
    expect(delayOf('Sun, 06 Dec 2026 00:00:10 GMT')).toBe(10_000);
  });

  it('reads an asctime date as GMT, not in the local time zone', () => {
    expect(delayOf('Sun Dec  6 00:00:10 2026')).toBe(10_000);
  });

  it('reads an RFC 850 date as GMT', () => {
    expect(delayOf('Sunday, 06-Dec-26 00:00:10 GMT')).toBe(10_000);
  });

  it('reads a two-digit RFC 850 year as the year at most 50 years ahead', () => {
    // 70 is 2070 (44 years ahead), where `Date.parse()` reads 1970.
    expect(delayOf('Wednesday, 01-Jan-70 00:00:00 GMT')).toBe(Date.UTC(2070, 0, 1) - NOW);
    // 77 would be 51 years ahead: it is 1977, long past.
    expect(delayOf('Saturday, 01-Jan-77 00:00:00 GMT')).toBe(0);
  });

  it('ignores what is neither a delay nor a date', () => {
    expect(delayOf('soon')).toBeUndefined();
    expect(retryAfter(new Error('not a provider error'))).toBeUndefined();
  });
});
