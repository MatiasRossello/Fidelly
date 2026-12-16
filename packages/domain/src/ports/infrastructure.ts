/** Current time. Injected so time-dependent rules can be tested with a fixed clock. */
export interface Clock {
  now(): Date;
}

/** Random identifiers (UUID v4). */
export interface IdGenerator {
  uuid(): string;
}

export interface RateLimitDecision {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly resetAt: Date;
}

/** Sliding-window rate limiter keyed by an opaque string (IP, email hash, user id). */
export interface RateLimiter {
  limit(key: string): Promise<RateLimitDecision>;
}

export interface Job<Name extends string = string, Data = unknown> {
  readonly name: Name;
  readonly data: Data;
}

/** Background job queue (Inngest behind this port, CLAUDE.md §3). */
export interface JobQueue {
  enqueue(job: Job): Promise<void>;
}

/** Cryptographically secure random tokens. */
export interface SecureTokens {
  /** URL-safe token (base64url, no padding) carrying `bytes` random bytes. */
  random(bytes: number): string;
}
