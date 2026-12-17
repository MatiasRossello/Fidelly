import { describe, expect, it } from "vitest";
import {
  retryJobFailure,
  setBusinessStatus,
  type BusinessId,
  type BusinessStatus,
  type Job,
  type JobFailure,
  type JobQueue,
  type PlatformAdminRepository,
} from "../src";

const BUSINESS = "6f1c4f5e-9a51-4d36-a9b0-3a5b8c7d2e10" as BusinessId;

class InMemoryPlatform implements PlatformAdminRepository {
  statuses = new Map<string, BusinessStatus>([[BUSINESS, "active"]]);
  failures = new Map<number, JobFailure>();

  metrics(): Promise<never> {
    return Promise.reject(new Error("not used"));
  }
  listBusinesses(): Promise<never> {
    return Promise.reject(new Error("not used"));
  }
  findBusiness(): Promise<never> {
    return Promise.reject(new Error("not used"));
  }
  setBusinessStatus(id: BusinessId, status: BusinessStatus) {
    const previous = this.statuses.get(id) ?? null;
    if (previous !== null) this.statuses.set(id, status);
    return Promise.resolve(previous);
  }
  listJobFailures(): Promise<never> {
    return Promise.reject(new Error("not used"));
  }
  findJobFailure(id: number) {
    return Promise.resolve(this.failures.get(id) ?? null);
  }
  resolveJobFailure(id: number) {
    const failure = this.failures.get(id);
    if (!failure || failure.resolvedAt !== null) return Promise.resolve(false);
    this.failures.set(id, { ...failure, resolvedAt: new Date() });
    return Promise.resolve(true);
  }
  listAuditLog(): Promise<never> {
    return Promise.reject(new Error("not used"));
  }
}

class RecordingQueue implements JobQueue {
  readonly jobs: Job[] = [];
  fail = false;
  enqueue(job: Job) {
    if (this.fail) return Promise.reject(new Error("queue down"));
    this.jobs.push(job);
    return Promise.resolve();
  }
}

function aFailure(overrides: Partial<JobFailure> = {}): JobFailure {
  return {
    id: 7,
    businessId: BUSINESS,
    businessName: "Café Norte",
    job: "wallet/sync-card",
    payload: { cardId: "c1", businessId: BUSINESS },
    error: "timeout",
    attempts: 5,
    failedAt: new Date("2026-12-17T10:00:00Z"),
    resolvedAt: null,
    ...overrides,
  };
}

describe("setBusinessStatus", () => {
  it("suspends a business and keeps the reason for the audit", async () => {
    const platform = new InMemoryPlatform();
    const result = await setBusinessStatus(
      { platform },
      { businessId: BUSINESS, status: "suspended", reason: "  Falta de pago  " },
    );
    expect(result).toEqual({
      ok: true,
      value: {
        businessId: BUSINESS,
        before: { status: "active" },
        after: { status: "suspended", reason: "Falta de pago" },
        changed: true,
      },
    });
    expect(platform.statuses.get(BUSINESS)).toBe("suspended");
  });

  it("reports no change when the business already has that status", async () => {
    const result = await setBusinessStatus(
      { platform: new InMemoryPlatform() },
      { businessId: BUSINESS, status: "active", reason: "Prueba" },
    );
    expect(result.ok && result.value.changed).toBe(false);
  });

  it.each([
    { businessId: BUSINESS, status: "suspended", reason: "" },
    { businessId: BUSINESS, status: "deleted", reason: "Motivo" },
    { businessId: "not-a-uuid", status: "suspended", reason: "Motivo" },
  ])("refuses an invalid change %#", async (input) => {
    const result = await setBusinessStatus({ platform: new InMemoryPlatform() }, input);
    expect(result).toEqual({ ok: false, error: { code: "invalid_status_change" } });
  });

  it("returns business_not_found for an unknown business", async () => {
    const result = await setBusinessStatus(
      { platform: new InMemoryPlatform() },
      { businessId: "0b0b0b0b-0b0b-4b0b-8b0b-0b0b0b0b0b0b", status: "suspended", reason: "Motivo" },
    );
    expect(result).toEqual({ ok: false, error: { code: "business_not_found" } });
  });
});

describe("retryJobFailure", () => {
  it("enqueues the original job again and resolves the failure", async () => {
    const platform = new InMemoryPlatform();
    platform.failures.set(7, aFailure());
    const jobs = new RecordingQueue();
    const result = await retryJobFailure({ platform, jobs }, { failureId: "7" });
    expect(result).toEqual({
      ok: true,
      value: { failureId: 7, job: "wallet/sync-card", businessId: BUSINESS },
    });
    expect(jobs.jobs).toEqual([
      { name: "wallet/sync-card", data: { cardId: "c1", businessId: BUSINESS } },
    ]);
    expect(platform.failures.get(7)?.resolvedAt).not.toBeNull();
  });

  it("cannot retry a resolved or unknown failure", async () => {
    const platform = new InMemoryPlatform();
    platform.failures.set(7, aFailure({ resolvedAt: new Date() }));
    const jobs = new RecordingQueue();
    for (const failureId of [7, 8, "x"]) {
      const result = await retryJobFailure({ platform, jobs }, { failureId });
      expect(result).toEqual({ ok: false, error: { code: "job_failure_not_found" } });
    }
    expect(jobs.jobs).toEqual([]);
  });

  it("does not retry unknown jobs or failures without their data", async () => {
    const platform = new InMemoryPlatform();
    platform.failures.set(1, aFailure({ id: 1, job: "system/ping" }));
    platform.failures.set(2, aFailure({ id: 2, payload: null }));
    const jobs = new RecordingQueue();
    for (const failureId of [1, 2]) {
      const result = await retryJobFailure({ platform, jobs }, { failureId });
      expect(result).toEqual({ ok: false, error: { code: "job_not_retryable" } });
    }
    expect(platform.failures.get(1)?.resolvedAt).toBeNull();
  });

  it("lets the enqueue failure surface so the transaction rolls back", async () => {
    const platform = new InMemoryPlatform();
    platform.failures.set(7, aFailure());
    const jobs = new RecordingQueue();
    jobs.fail = true;
    await expect(retryJobFailure({ platform, jobs }, { failureId: 7 })).rejects.toThrow(
      "queue down",
    );
  });
});
