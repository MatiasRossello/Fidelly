import { retryJobFailure, setBusinessStatus, type Job } from "@fidelly/domain";
import { sql } from "drizzle-orm";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { withServiceRole } from "../../src/admin";
import { getDatabase, withRls, type VerifiedClaims } from "../../src/client";
import { DrizzlePlatformAdminRepository } from "../../src/repositories/platform-admin-repository";
import { ownerWithBusiness, signUpVerifiedUser, type TestOwner } from "./helpers";

describe("superadmin repository against the real database", () => {
  const database = getDatabase(inject("supabase").DB_URL);
  let owner: Awaited<ReturnType<typeof ownerWithBusiness>>;
  let admin: TestOwner;
  let adminClaims: VerifiedClaims;

  const asAdmin = <T>(work: (repo: DrizzlePlatformAdminRepository) => Promise<T>) =>
    withRls(database, adminClaims, (tx) => work(new DrizzlePlatformAdminRepository(tx)));

  beforeAll(async () => {
    owner = await ownerWithBusiness("Heladería Superadmin");
    admin = await signUpVerifiedUser();
    // The MFA step is Auth's job; here the claims say it was done (aal2).
    adminClaims = { ...admin.claims, aal: "aal2" };
    await withServiceRole(database, async (tx) => {
      await tx.execute(sql`insert into public.platform_admins (user_id) values (${admin.userId})`);
    });
  });

  it("reads metrics and lists businesses with their counts", async () => {
    const metrics = await asAdmin((platform) => platform.metrics());
    expect(metrics.businessesActive).toBeGreaterThanOrEqual(1);
    const page = await asAdmin((platform) =>
      platform.listBusinesses({ search: "Superadmin", status: null, limit: 10, offset: 0 }),
    );
    expect(page.rows).toContainEqual(
      expect.objectContaining({ id: owner.business.id, branches: 0, cards: 0, status: "active" }),
    );
    expect(page.total).toBeGreaterThanOrEqual(1);
  });

  it("suspends and reactivates a business, and the owner cannot do it", async () => {
    const suspended = await asAdmin((platform) =>
      setBusinessStatus(
        { platform },
        { businessId: owner.business.id, status: "suspended", reason: "Prueba" },
      ),
    );
    expect(suspended).toMatchObject({ ok: true, value: { changed: true } });
    const detail = await asAdmin((platform) => platform.findBusiness(owner.business.id));
    expect(detail?.status).toBe("suspended");
    await asAdmin((platform) => platform.setBusinessStatus(owner.business.id, "active"));

    await expect(
      withRls(database, owner.claims, (tx) =>
        new DrizzlePlatformAdminRepository(tx).setBusinessStatus(owner.business.id, "suspended"),
      ),
    ).rejects.toThrow();
  });

  it("retries a failed job once", async () => {
    await withServiceRole(database, async (tx) => {
      await tx.execute(sql`insert into public.job_failures (business_id, job, payload, error, attempts)
        values (${owner.business.id}, 'campaign/deliver', ${JSON.stringify({ campaignId: "c" })}::jsonb, 'boom', 5)`);
    });
    const open = await asAdmin((platform) =>
      platform.listJobFailures({ resolved: false, limit: 50 }),
    );
    const failure = open.find((f) => f.businessId === owner.business.id);
    expect(failure).toMatchObject({
      job: "campaign/deliver",
      businessName: "Heladería Superadmin",
    });

    const enqueued: Job[] = [];
    const jobs = {
      enqueue: (job: Job) => {
        enqueued.push(job);
        return Promise.resolve();
      },
    };
    const first = await asAdmin((platform) =>
      retryJobFailure({ platform, jobs }, { failureId: failure?.id }),
    );
    const second = await asAdmin((platform) =>
      retryJobFailure({ platform, jobs }, { failureId: failure?.id }),
    );
    expect(first.ok).toBe(true);
    expect(second).toEqual({ ok: false, error: { code: "job_failure_not_found" } });
    expect(enqueued).toEqual([{ name: "campaign/deliver", data: { campaignId: "c" } }]);
  });
});
