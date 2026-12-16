import { randomUUID } from "node:crypto";
import { crc32, deflateSync } from "node:zlib";
import {
  activateProgram,
  createBranch,
  createProgram,
  updateBranch,
  updateProgram,
  type Branch,
  type Program,
} from "@fidelly/domain";
import { sql } from "drizzle-orm";
import { beforeAll, describe, expect, inject, it } from "vitest";
import { getDatabase, withRls, type Transaction } from "../../src/client";
import { DrizzleBranchRepository } from "../../src/repositories/branch-repository";
import {
  DrizzleProgramRepository,
  DrizzleProgramUsage,
} from "../../src/repositories/program-repository";
import { ownerWithBusiness } from "./helpers";

const clock = { now: () => new Date() };
const ids = { uuid: () => randomUUID() };

const branchDetails = {
  name: "Sucursal Centro",
  address: {
    street: "Av. Corrientes",
    number: "1234",
    city: "Ciudad Autónoma de Buenos Aires",
    province: "caba",
    postalCode: "C1043AAZ",
  },
  timezone: "America/Argentina/Buenos_Aires",
  phone: "",
  hours: [
    [
      { opens: "16:00", closes: "20:00" },
      { opens: "08:00", closes: "13:00" },
    ],
    [{ opens: "08:00", closes: "24:00" }],
    [],
    [],
    [],
    [],
    [],
  ],
};

const programDetails = {
  name: "Café gratis",
  stampsRequired: 8,
  rewardDescription: "Un café chico",
  design: {
    backgroundColor: "#603BC2",
    foregroundColor: "#FFFFFF",
    labelColor: "#FFE08A",
    stampIcon: "coffee",
  },
  proximity: { enabled: false, text: "" },
  birthday: { enabled: true, text: "Medialuna de regalo", validDays: 7 },
  minMinutesBetweenStamps: 10,
  terms: "Válido en la sucursal.",
};

function png(width: number, height: number): Uint8Array {
  const chunk = (type: string, data: Uint8Array) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.byteLength);
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.alloc((width * 4 + 1) * height))),
    chunk("IEND", new Uint8Array()),
  ]);
}

describe("branches and programs against the real database, under RLS", () => {
  const database = getDatabase(inject("supabase").DB_URL);
  let ownerA: Awaited<ReturnType<typeof ownerWithBusiness>>;
  let ownerB: Awaited<ReturnType<typeof ownerWithBusiness>>;
  let branch: Branch;

  const as = <T>(owner: typeof ownerA, work: (tx: Transaction) => Promise<T>) =>
    withRls(database, owner.claims, work);
  const deps = (tx: Transaction) => ({
    branches: new DrizzleBranchRepository(tx),
    programs: new DrizzleProgramRepository(tx),
    usage: new DrizzleProgramUsage(tx),
    clock,
    ids,
  });

  beforeAll(async () => {
    ownerA = await ownerWithBusiness("Café A");
    ownerB = await ownerWithBusiness("Café B");
    const created = await as(ownerA, (tx) =>
      createBranch(deps(tx), { businessId: ownerA.business.id, details: branchDetails }),
    );
    if (!created.ok) throw new Error(created.error.code);
    branch = created.value;
  });

  it("stores the branch with split hours and reads them back sorted", async () => {
    const found = await as(ownerA, (tx) => deps(tx).branches.findById(branch.id));
    expect(found?.hours[0]).toEqual([
      { opens: "08:00", closes: "13:00" },
      { opens: "16:00", closes: "20:00" },
    ]);
    expect(found?.hours[1]).toEqual([{ opens: "08:00", closes: "24:00" }]);
    expect(found?.hours[2]).toEqual([]);
    expect(found?.location).toBeNull();
  });

  it("replaces the hours on update", async () => {
    const result = await as(ownerA, (tx) =>
      updateBranch(deps(tx), {
        businessId: ownerA.business.id,
        branchId: branch.id,
        details: {
          ...branchDetails,
          hours: [[{ opens: "09:00", closes: "18:00" }], [], [], [], [], [], []],
        },
      }),
    );
    expect(result.ok).toBe(true);
    const found = await as(ownerA, (tx) => deps(tx).branches.findById(branch.id));
    expect(found?.hours.flat()).toEqual([{ opens: "09:00", closes: "18:00" }]);
  });

  it("the database itself rejects overlapping hours", async () => {
    await expect(
      as(ownerA, (tx) =>
        tx.execute(sql`
          insert into public.branch_hours (branch_id, business_id, weekday, opens_minute, closes_minute)
          values (${branch.id}, ${ownerA.business.id}, 3, 600, 720), (${branch.id}, ${ownerA.business.id}, 3, 700, 800)
        `),
      ),
    ).rejects.toThrow();
  });

  it("another owner cannot see nor edit the branch", async () => {
    const seen = await as(ownerB, (tx) => deps(tx).branches.listByBusiness(ownerA.business.id));
    expect(seen).toEqual([]);
    const result = await as(ownerB, (tx) =>
      updateBranch(deps(tx), {
        businessId: ownerA.business.id,
        branchId: branch.id,
        details: branchDetails,
      }),
    );
    expect(result).toEqual({ ok: false, error: { code: "branch_not_found" } });
  });

  describe("programs", () => {
    let first: Program;
    let second: Program;

    beforeAll(async () => {
      const create = () =>
        as(ownerA, (tx) =>
          createProgram(deps(tx), {
            businessId: ownerA.business.id,
            branchId: branch.id,
            details: programDetails,
          }),
        );
      const a = await create();
      const b = await create();
      if (!a.ok || !b.ok) throw new Error("program setup failed");
      first = a.value;
      second = b.value;
    });

    it("activates one program and refuses a second one in the same branch", async () => {
      const activated = await as(ownerA, (tx) =>
        activateProgram(deps(tx), { businessId: ownerA.business.id, programId: first.id }),
      );
      expect(activated.ok).toBe(true);
      const refused = await as(ownerA, (tx) =>
        activateProgram(deps(tx), { businessId: ownerA.business.id, programId: second.id }),
      );
      expect(refused).toEqual({ ok: false, error: { code: "branch_has_active_program" } });
    });

    it("the unique index catches a concurrent activation and the transaction stays usable", async () => {
      const result = await as(ownerA, async (tx) => {
        const programs = new DrizzleProgramRepository(tx);
        const saved = await programs.update(
          { ...second, status: "active", activatedAt: new Date() },
          null,
        );
        const stillUsable = await programs.findById(second.id);
        return { saved, status: stillUsable?.status };
      });
      expect(result).toEqual({
        saved: { ok: false, error: { code: "branch_has_active_program" } },
        status: "draft",
      });
    });

    it("writes ProgramDesignChanged to the outbox in the same transaction", async () => {
      const result = await as(ownerA, (tx) =>
        updateProgram(deps(tx), {
          businessId: ownerA.business.id,
          programId: first.id,
          details: {
            ...programDetails,
            design: { ...programDetails.design, backgroundColor: "#241D32" },
          },
        }),
      );
      expect(result.ok).toBe(true);
      const rows = await database.execute<{ type: string; payload: { programId: string } }>(sql`
        select type, payload from public.outbox_events
        where business_id = ${ownerA.business.id} and type = 'ProgramDesignChanged'
      `);
      expect(rows.map((row) => row.payload.programId)).toEqual([first.id]);
    });

    it("another owner cannot read the programs", async () => {
      const seen = await as(ownerB, (tx) => deps(tx).programs.listByBusiness(ownerA.business.id));
      expect(seen).toEqual([]);
    });
  });

  describe("brand assets in Supabase Storage", () => {
    it("an owner uploads into their own folder, and the file is publicly readable", async () => {
      const path = `${ownerA.business.id}/logo-${randomUUID()}.png`;
      const { error } = await ownerA.client.storage
        .from("brand-assets")
        .upload(path, png(64, 64), { contentType: "image/png" });
      expect(error).toBeNull();
      const url = ownerA.client.storage.from("brand-assets").getPublicUrl(path).data.publicUrl;
      const response = await fetch(url);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("image/png");
    });

    it("an uploaded image can be neither overwritten nor removed", async () => {
      const path = `${ownerA.business.id}/logo-${randomUUID()}.png`;
      const storage = ownerA.client.storage.from("brand-assets");
      const original = png(64, 64);
      expect((await storage.upload(path, original, { contentType: "image/png" })).error).toBeNull();
      const overwrite = await storage.upload(path, png(8, 8), {
        contentType: "image/png",
        upsert: true,
      });
      expect(overwrite.error).not.toBeNull();
      const removed = await storage.remove([path]);
      expect(removed.data ?? []).toEqual([]);
      const response = await fetch(storage.getPublicUrl(path).data.publicUrl);
      expect(response.status).toBe(200);
      expect(Buffer.from(await response.arrayBuffer())).toEqual(Buffer.from(original));
    });

    it("an owner cannot upload into another business's folder", async () => {
      const { error } = await ownerB.client.storage
        .from("brand-assets")
        .upload(`${ownerA.business.id}/intruso-${randomUUID()}.png`, png(8, 8), {
          contentType: "image/png",
        });
      expect(error).not.toBeNull();
    });

    it("the bucket refuses anything but PNG", async () => {
      const { error } = await ownerA.client.storage
        .from("brand-assets")
        .upload(`${ownerA.business.id}/x-${randomUUID()}.svg`, new TextEncoder().encode("<svg/>"), {
          contentType: "image/svg+xml",
        });
      expect(error).not.toBeNull();
    });
  });
});
