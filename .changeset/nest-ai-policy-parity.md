---
'@dudousxd/nestjs-agent': patch
---

The agent's model calls on `@nestjs/ai`'s models follow `@nestjs/ai` 1.0's retry policy again: a custom `retry.backoff` function now waits for the provider's `retry-after` first and is asked only when there is none; the exponential backoff's jitter defaults to `'none'` when `factor` is 1 (`'full'` otherwise); a `retry-after` HTTP-date is read as GMT in all three RFC 9110 forms (asctime, and RFC 850 with its two-digit year read as at most 50 years ahead); and a fallback chain tells its models apart by name, so a fallback over the same `LanguageModel` as the primary is tried.
