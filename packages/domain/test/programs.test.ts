import { beforeEach, describe, expect, it } from "vitest";
import {
  activateProgram,
  archiveProgram,
  changeProgramImage,
  createProgram,
  milestoneAt,
  nextRewardOf,
  duplicateProgram,
  updateProgram,
  type Branch,
  type Business,
} from "../src";
import {
  aBranch,
  aBusiness,
  aProgram,
  confirmedLocation,
  pngOf,
  programInput,
} from "./support/fixtures";
import {
  fixedClock,
  FixedProgramUsage,
  InMemoryAssetStorage,
  InMemoryBranchRepository,
  InMemoryProgramRepository,
  sequentialIds,
} from "./support/in-memory-repositories";

describe("program use cases", () => {
  let business: Business;
  let branch: Branch;
  let branches: InMemoryBranchRepository;
  let programs: InMemoryProgramRepository;
  const clock = fixedClock();
  const deps = () => ({ programs, branches, clock, ids: sequentialIds() });

  beforeEach(() => {
    business = aBusiness();
    branch = aBranch(business.id);
    branches = new InMemoryBranchRepository();
    branches.add(branch);
    programs = new InMemoryProgramRepository();
  });

  describe("createProgram", () => {
    it("creates a draft", async () => {
      const result = await createProgram(deps(), {
        businessId: business.id,
        branchId: branch.id,
        details: programInput(),
      });
      expect(result.ok && result.value.status).toBe("draft");
      expect(programs.byId.size).toBe(1);
    });

    it("keeps partial rewards in stamp order", async () => {
      const result = await createProgram(deps(), {
        businessId: business.id,
        branchId: branch.id,
        details: programInput({
          milestones: [
            { stamp: 7, reward: "Una medialuna" },
            { stamp: 3, reward: " 10 % off " },
          ],
        }),
      });
      expect(result.ok && result.value.milestones).toEqual([
        { stamp: 3, reward: "10 % off" },
        { stamp: 7, reward: "Una medialuna" },
      ]);
    });

    it.each([
      ["1 stamp", { stampsRequired: 1 }],
      ["31 stamps", { stampsRequired: 31 }],
      [
        "a proximity text over 60 characters",
        { proximity: { enabled: true, text: "x".repeat(61) } },
      ],
      ["proximity on without text", { proximity: { enabled: true, text: "" } }],
      ["a partial reward at the final stamp", { milestones: [{ stamp: 10, reward: "10 % off" }] }],
      [
        "two partial rewards on the same stamp",
        {
          milestones: [
            { stamp: 5, reward: "10 % off" },
            { stamp: 5, reward: "Una medialuna" },
          ],
        },
      ],
      ["a partial reward without text", { milestones: [{ stamp: 5, reward: "" }] }],
      [
        "more than 5 partial rewards",
        {
          milestones: [1, 2, 3, 4, 5, 6].map((stamp) => ({ stamp, reward: "10 % off" })),
        },
      ],
      ["a bad stamp icon", { design: { ...programInput().design, stampIcon: "rocket" } }],
    ])("rejects %s", async (_case, overrides) => {
      const result = await createProgram(deps(), {
        businessId: business.id,
        branchId: branch.id,
        details: programInput(overrides),
      });
      expect(result).toEqual({ ok: false, error: { code: "invalid_program" } });
    });

    it("needs a confirmed pin to turn on the proximity notice", async () => {
      const proximity = { proximity: { enabled: true, text: "¡Estás cerca! Pasá por tu café" } };
      const unconfirmed = await createProgram(deps(), {
        businessId: business.id,
        branchId: branch.id,
        details: programInput(proximity),
      });
      expect(unconfirmed).toEqual({ ok: false, error: { code: "location_not_confirmed" } });

      branches.add({ ...branch, location: confirmedLocation });
      const confirmed = await createProgram(deps(), {
        businessId: business.id,
        branchId: branch.id,
        details: programInput(proximity),
      });
      expect(confirmed.ok).toBe(true);
    });

    it("does not create programs in a branch of another business", async () => {
      const foreign = aBranch(aBusiness().id);
      branches.add(foreign);
      const result = await createProgram(deps(), {
        businessId: business.id,
        branchId: foreign.id,
        details: programInput(),
      });
      expect(result).toEqual({ ok: false, error: { code: "branch_not_found" } });
    });
  });

  describe("activateProgram (one active program per branch)", () => {
    it("activates a draft", async () => {
      const program = aProgram(branch);
      programs.add(program);
      const result = await activateProgram(deps(), {
        businessId: business.id,
        programId: program.id,
      });
      expect(result.ok && result.value.after).toMatchObject({
        status: "active",
        activatedAt: clock.now(),
      });
    });

    it("refuses a draft with the proximity notice when the branch lost its pin", async () => {
      // Saved while the pin was confirmed; the address changed afterwards (pin cleared).
      const program = aProgram(branch, { proximity: { enabled: true, text: "Pasá" } });
      programs.add(program);
      const result = await activateProgram(deps(), {
        businessId: business.id,
        programId: program.id,
      });
      expect(result).toEqual({ ok: false, error: { code: "location_not_confirmed" } });
      expect(programs.byId.get(program.id)?.status).toBe("draft");
    });

    it("refuses a second active program in the same branch", async () => {
      programs.add(aProgram(branch, { status: "active" }));
      const second = aProgram(branch);
      programs.add(second);
      const result = await activateProgram(deps(), {
        businessId: business.id,
        programId: second.id,
      });
      expect(result).toEqual({ ok: false, error: { code: "branch_has_active_program" } });
      expect(programs.byId.get(second.id)?.status).toBe("draft");
    });

    it("allows active programs in different branches", async () => {
      const other = aBranch(business.id);
      branches.add(other);
      programs.add(aProgram(other, { status: "active" }));
      const program = aProgram(branch);
      programs.add(program);
      const result = await activateProgram(deps(), {
        businessId: business.id,
        programId: program.id,
      });
      expect(result.ok).toBe(true);
    });

    it.each(["active", "archived"] as const)("does not activate an %s program", async (status) => {
      const program = aProgram(branch, { status });
      programs.add(program);
      const result = await activateProgram(deps(), {
        businessId: business.id,
        programId: program.id,
      });
      expect(result).toEqual({ ok: false, error: { code: "invalid_transition" } });
    });

    it("reports a concurrent activation as a conflict", async () => {
      const program = aProgram(branch);
      programs.add(program);
      // Another request activated a program between the check and the write.
      const racing = aProgram(branch, { status: "active" });
      const originalFind = programs.findActiveByBranch.bind(programs);
      programs.findActiveByBranch = async (id) => {
        const found = await originalFind(id);
        programs.add(racing);
        return found;
      };
      const result = await activateProgram(deps(), {
        businessId: business.id,
        programId: program.id,
      });
      expect(result).toEqual({ ok: false, error: { code: "branch_has_active_program" } });
    });
  });

  describe("updateProgram", () => {
    it("locks the number of stamps while cards are in progress", async () => {
      const program = aProgram(branch, { status: "active" });
      programs.add(program);
      const result = await updateProgram(
        { ...deps(), usage: new FixedProgramUsage(true) },
        {
          businessId: business.id,
          programId: program.id,
          details: programInput({ stampsRequired: 8 }),
        },
      );
      expect(result).toEqual({ ok: false, error: { code: "stamps_locked" } });
    });

    it("lets other fields change while cards are in progress", async () => {
      const program = aProgram(branch, { status: "active" });
      programs.add(program);
      const result = await updateProgram(
        { ...deps(), usage: new FixedProgramUsage(true) },
        {
          businessId: business.id,
          programId: program.id,
          details: programInput({ rewardDescription: "Una medialuna" }),
        },
      );
      expect(result.ok).toBe(true);
    });

    it("emits ProgramDesignChanged when an active program's pass changes", async () => {
      const program = aProgram(branch, { status: "active" });
      programs.add(program);
      const design = { ...programInput().design, backgroundColor: "#241D32" };
      await updateProgram(
        { ...deps(), usage: new FixedProgramUsage(false) },
        { businessId: business.id, programId: program.id, details: programInput({ design }) },
      );
      expect(programs.events).toMatchObject([
        {
          type: "ProgramDesignChanged",
          businessId: business.id,
          payload: { programId: program.id },
        },
      ]);
    });

    it("emits nothing for drafts or for changes that do not reach the pass", async () => {
      const draft = aProgram(branch);
      const active = aProgram(branch, { status: "active", id: aProgram(branch).id });
      programs.add(draft);
      programs.add(active);
      const usage = new FixedProgramUsage(false);
      await updateProgram(
        { ...deps(), usage },
        {
          businessId: business.id,
          programId: draft.id,
          details: programInput({ name: "Otro nombre" }),
        },
      );
      await updateProgram(
        { ...deps(), usage },
        {
          businessId: business.id,
          programId: active.id,
          details: programInput({ minMinutesBetweenStamps: 30 }),
        },
      );
      expect(programs.events).toEqual([]);
    });

    it("does not edit archived programs", async () => {
      const program = aProgram(branch, { status: "archived" });
      programs.add(program);
      const result = await updateProgram(
        { ...deps(), usage: new FixedProgramUsage(false) },
        { businessId: business.id, programId: program.id, details: programInput() },
      );
      expect(result).toEqual({ ok: false, error: { code: "program_archived" } });
    });
  });

  describe("archive, duplicate and images", () => {
    it("archives drafts and active programs, and archived is final", async () => {
      const program = aProgram(branch, { status: "active" });
      programs.add(program);
      const first = await archiveProgram(deps(), {
        businessId: business.id,
        programId: program.id,
      });
      expect(first.ok && first.value.after.status).toBe("archived");
      const again = await archiveProgram(deps(), {
        businessId: business.id,
        programId: program.id,
      });
      expect(again).toEqual({ ok: false, error: { code: "invalid_transition" } });
    });

    it("duplicates as a draft with the given name, even from an archived program", async () => {
      const program = aProgram(branch, { status: "archived" });
      programs.add(program);
      const result = await duplicateProgram(deps(), {
        businessId: business.id,
        programId: program.id,
        name: "Café gratis (copia)",
      });
      expect(result.ok && result.value).toMatchObject({
        status: "draft",
        name: "Café gratis (copia)",
        branchId: branch.id,
        stampsRequired: program.stampsRequired,
      });
      expect(programs.byId.size).toBe(2);
    });

    it("turns the proximity notice off in a copy when the branch lost its pin", async () => {
      const program = aProgram(branch, { proximity: { enabled: true, text: "Estás cerca" } });
      programs.add(program);
      const result = await duplicateProgram(deps(), {
        businessId: business.id,
        programId: program.id,
        name: "Copia",
      });
      expect(result.ok && result.value.proximity).toEqual({ enabled: false, text: "Estás cerca" });
    });

    it("uploads a cover image and emits an event for active programs", async () => {
      const program = aProgram(branch, { status: "active" });
      programs.add(program);
      const assets = new InMemoryAssetStorage();
      const result = await changeProgramImage(
        { ...deps(), assets },
        { businessId: business.id, programId: program.id, kind: "cover", data: pngOf(750, 246) },
      );
      expect(result.ok && result.value.after.images.coverPath).toMatch(
        new RegExp(`^${business.id}/programs/${program.id}/cover-.+\\.png$`),
      );
      expect(programs.events).toHaveLength(1);
    });
  });
});

describe("milestoneAt and nextRewardOf", () => {
  const program = {
    stampsRequired: 10,
    rewardDescription: "Un café gratis",
    milestones: [
      { stamp: 3, reward: "10 % off" },
      { stamp: 6, reward: "Una medialuna" },
    ],
  };

  it("finds the partial reward of an exact stamp count", () => {
    expect(milestoneAt(program, 3)).toEqual({ stamp: 3, reward: "10 % off" });
    expect(milestoneAt(program, 4)).toBeNull();
  });

  it("points at the next partial reward, then at the final one", () => {
    expect(nextRewardOf(program, 0)).toEqual({ stamp: 3, reward: "10 % off" });
    expect(nextRewardOf(program, 3)).toEqual({ stamp: 6, reward: "Una medialuna" });
    expect(nextRewardOf(program, 6)).toEqual({ stamp: 10, reward: "Un café gratis" });
  });
});
