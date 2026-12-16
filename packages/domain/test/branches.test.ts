import { beforeEach, describe, expect, it } from "vitest";
import {
  archiveBranch,
  locateBranchPin,
  createBranch,
  dayHoursSchema,
  err,
  ok,
  suggestBranchLocation,
  updateBranch,
  weeklyHoursSchema,
  type Business,
  type Geocoder,
} from "../src";
import { aBranch, aBusiness, aProgram, branchInput, confirmedLocation } from "./support/fixtures";
import {
  fixedClock,
  InMemoryBranchRepository,
  InMemoryProgramRepository,
  sequentialIds,
} from "./support/in-memory-repositories";

describe("opening hours", () => {
  it("accepts closed days and split schedules, sorted by opening time", () => {
    const day = dayHoursSchema.parse([
      { opens: "16:00", closes: "20:00" },
      { opens: "08:00", closes: "13:00" },
    ]);
    expect(day.map((range) => range.opens)).toEqual(["08:00", "16:00"]);
    expect(dayHoursSchema.parse([])).toEqual([]);
  });

  it("accepts a range that closes at midnight", () => {
    expect(dayHoursSchema.safeParse([{ opens: "20:00", closes: "24:00" }]).success).toBe(true);
  });

  it.each([
    [
      "overlapping ranges",
      [
        { opens: "08:00", closes: "13:00" },
        { opens: "12:00", closes: "18:00" },
      ],
      "overlapping_ranges",
    ],
    ["a range that closes before it opens", [{ opens: "20:00", closes: "02:00" }], "invalid_range"],
    ["an empty range", [{ opens: "10:00", closes: "10:00" }], "invalid_range"],
  ])("rejects %s", (_case, ranges, message) => {
    const result = dayHoursSchema.safeParse(ranges);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(message);
  });

  it("rejects bad times, more than 4 ranges and weeks that are not 7 days", () => {
    expect(dayHoursSchema.safeParse([{ opens: "8:00", closes: "12:00" }]).success).toBe(false);
    expect(dayHoursSchema.safeParse([{ opens: "24:00", closes: "24:00" }]).success).toBe(false);
    const five = ["08", "10", "12", "14", "16"].map((h) => ({
      opens: `${h}:00`,
      closes: `${h}:30`,
    }));
    expect(dayHoursSchema.safeParse(five).success).toBe(false);
    expect(weeklyHoursSchema.safeParse([[], []]).success).toBe(false);
  });

  it("touching ranges do not overlap", () => {
    const touching = [
      { opens: "08:00", closes: "12:00" },
      { opens: "12:00", closes: "16:00" },
    ];
    expect(dayHoursSchema.safeParse(touching).success).toBe(true);
  });
});

describe("branch use cases", () => {
  let business: Business;
  let branches: InMemoryBranchRepository;
  let programs: InMemoryProgramRepository;
  const clock = fixedClock();

  beforeEach(() => {
    business = aBusiness();
    branches = new InMemoryBranchRepository();
    programs = new InMemoryProgramRepository();
  });

  it("creates a branch without a location: 'Ubicación sin confirmar'", async () => {
    const result = await createBranch(
      { branches, clock, ids: sequentialIds() },
      { businessId: business.id, details: branchInput() },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.location).toBeNull();
    expect(result.value.address.country).toBe("AR");
    expect(result.value.phone).toBeNull();
    expect(branches.byId.size).toBe(1);
  });

  it.each([
    ["a foreign time zone", { timezone: "Europe/Madrid" }],
    ["an unknown province", { address: { ...branchInput().address, province: "texas" } }],
    ["a bad postal code", { address: { ...branchInput().address, postalCode: "ABC" } }],
    [
      "overlapping hours",
      {
        hours: [
          [
            { opens: "08:00", closes: "13:00" },
            { opens: "12:00", closes: "14:00" },
          ],
          [],
          [],
          [],
          [],
          [],
          [],
        ],
      },
    ],
  ])("rejects %s", async (_case, overrides) => {
    const result = await createBranch(
      { branches, clock, ids: sequentialIds() },
      { businessId: business.id, details: branchInput(overrides) },
    );
    expect(result).toEqual({ ok: false, error: { code: "invalid_branch" } });
    expect(branches.byId.size).toBe(0);
  });

  it("keeps the confirmed pin when the address does not change", async () => {
    const branch = aBranch(business.id, { location: confirmedLocation });
    branches.add(branch);
    const result = await updateBranch(
      { branches, clock },
      { businessId: business.id, branchId: branch.id, details: branchInput({ name: "Palermo 2" }) },
    );
    expect(result.ok && result.value.after.location).toEqual(confirmedLocation);
  });

  it("drops the confirmed pin when the address changes", async () => {
    const branch = aBranch(business.id, { location: confirmedLocation });
    branches.add(branch);
    const moved = branchInput({ address: { ...branchInput().address, number: "3300" } });
    const result = await updateBranch(
      { branches, clock },
      { businessId: business.id, branchId: branch.id, details: moved },
    );
    expect(result.ok && result.value.after.location).toBeNull();
  });

  it("does not edit branches of another business", async () => {
    const foreign = aBranch(aBusiness().id);
    branches.add(foreign);
    const result = await updateBranch(
      { branches, clock },
      { businessId: business.id, branchId: foreign.id, details: branchInput() },
    );
    expect(result).toEqual({ ok: false, error: { code: "branch_not_found" } });
  });

  it("creates a branch with the pin confirmed on the form", async () => {
    const pin = { latitude: -32.8895, longitude: -68.8458 };
    const result = await createBranch(
      { branches, clock, ids: sequentialIds() },
      { businessId: business.id, details: branchInput(), location: pin },
    );
    expect(result.ok && result.value.location).toEqual({ ...pin, confirmedAt: clock.now() });
  });

  it("refuses a pin outside Argentina", async () => {
    const outside = { latitude: 40.4168, longitude: -3.7038 };
    const created = await createBranch(
      { branches, clock, ids: sequentialIds() },
      { businessId: business.id, details: branchInput(), location: outside },
    );
    expect(created).toEqual({ ok: false, error: { code: "invalid_coordinates" } });
    const branch = aBranch(business.id);
    branches.add(branch);
    const updated = await updateBranch(
      { branches, clock },
      { businessId: business.id, branchId: branch.id, details: branchInput(), location: outside },
    );
    expect(updated).toEqual({ ok: false, error: { code: "invalid_coordinates" } });
  });

  it("saves the pin sent with an edit; the same point keeps its confirmation date", async () => {
    const branch = aBranch(business.id, { location: confirmedLocation });
    branches.add(branch);
    const deps = { branches, clock };
    const same = await updateBranch(deps, {
      businessId: business.id,
      branchId: branch.id,
      details: branchInput(),
      location: { latitude: confirmedLocation.latitude, longitude: confirmedLocation.longitude },
    });
    expect(same.ok && same.value.after.location).toEqual(confirmedLocation);

    const moved = { latitude: -32.89, longitude: -68.85 };
    const other = await updateBranch(deps, {
      businessId: business.id,
      branchId: branch.id,
      details: branchInput(),
      location: moved,
    });
    expect(other.ok && other.value.after.location).toEqual({ ...moved, confirmedAt: clock.now() });

    const cleared = await updateBranch(deps, {
      businessId: business.id,
      branchId: branch.id,
      details: branchInput(),
      location: null,
    });
    expect(cleared.ok && cleared.value.after.location).toBeNull();
  });

  it("does not archive a branch with an active program", async () => {
    const branch = aBranch(business.id);
    branches.add(branch);
    programs.add(aProgram(branch, { status: "active" }));
    const result = await archiveBranch(
      { branches, programs, clock },
      { businessId: business.id, branchId: branch.id },
    );
    expect(result).toEqual({ ok: false, error: { code: "branch_has_active_program" } });
  });

  it("archives a branch without an active program", async () => {
    const branch = aBranch(business.id);
    branches.add(branch);
    programs.add(aProgram(branch, { status: "archived" }));
    const result = await archiveBranch(
      { branches, programs, clock },
      { businessId: business.id, branchId: branch.id },
    );
    expect(result.ok).toBe(true);
    expect(await branches.findById(branch.id)).toBeNull();
  });

  it("archives the drafts of the branch with it (they could never be activated)", async () => {
    const branch = aBranch(business.id);
    const other = aBranch(business.id);
    branches.add(branch);
    branches.add(other);
    const draft = aProgram(branch);
    const otherDraft = aProgram(other);
    programs.add(draft);
    programs.add(otherDraft);
    const result = await archiveBranch(
      { branches, programs, clock },
      { businessId: business.id, branchId: branch.id },
    );
    expect(result.ok && result.value.archivedDrafts.map((change) => change.after.id)).toEqual([
      draft.id,
    ]);
    expect(programs.byId.get(draft.id)).toMatchObject({
      status: "archived",
      archivedAt: clock.now(),
    });
    expect(programs.byId.get(otherDraft.id)?.status).toBe("draft");
  });

  it("suggests a location through the geocoder and passes its failures through", async () => {
    const found: Geocoder = {
      geocode: () => Promise.resolve(ok({ latitude: -34.6, longitude: -58.4 })),
      locate: () => Promise.resolve(ok("Godoy Cruz")),
    };
    const down: Geocoder = {
      geocode: () => Promise.resolve(err({ code: "geocoder_unavailable" as const })),
      locate: () => Promise.resolve(err({ code: "geocoder_unavailable" as const })),
    };
    const address = branchInput().address;
    expect(await suggestBranchLocation({ geocoder: found }, { address })).toEqual(
      ok({ latitude: -34.6, longitude: -58.4 }),
    );
    expect(await suggestBranchLocation({ geocoder: down }, { address })).toEqual(
      err({ code: "geocoder_unavailable" }),
    );
    expect(await suggestBranchLocation({ geocoder: found }, { address: { street: "" } })).toEqual(
      err({ code: "invalid_branch" }),
    );
    // While typing: no postal code yet and no number is enough to look the town up.
    const typing = { street: "San Martín", number: "", city: "Godoy Cruz", province: "mendoza" };
    expect(await suggestBranchLocation({ geocoder: found }, { address: typing })).toEqual(
      ok({ latitude: -34.6, longitude: -58.4 }),
    );
  });

  it("names the town of a pin, refusing points outside Argentina", async () => {
    const geocoder: Geocoder = {
      geocode: () => Promise.resolve(ok(null)),
      locate: () => Promise.resolve(ok("Godoy Cruz")),
    };
    const pin = { latitude: -32.92, longitude: -68.84 };
    expect(await locateBranchPin({ geocoder }, { coordinates: pin })).toEqual(ok("Godoy Cruz"));
    expect(
      await locateBranchPin({ geocoder }, { coordinates: { latitude: 40, longitude: -3 } }),
    ).toEqual(err({ code: "invalid_coordinates" }));
  });
});
